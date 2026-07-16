package repo

import (
	"encoding/json"
	"fmt"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// This file completes the 12-function chaincode library. CreateRepoTrade and
// ExecuteReadyLeg live in repo_contract.go; the remaining lifecycle operations
// are implemented here against the same world-state helpers.

// ---------------------------------------------------------------------------
// RegisterMember — invoked when an admin approves a KYC application.
// ---------------------------------------------------------------------------
func (c *RepoContract) RegisterMember(
	ctx contractapi.TransactionContextInterface,
	entityDID string,
	memberType string,
	creditLimit int64,
) (*Member, error) {
	if entityDID == "" {
		return nil, fmt.Errorf("entityDID is required")
	}
	if creditLimit < 0 {
		return nil, fmt.Errorf("creditLimit cannot be negative")
	}
	key, _ := ctx.GetStub().CreateCompositeKey(memberKeyPrefix, []string{entityDID})
	if existing, _ := ctx.GetStub().GetState(key); existing != nil {
		return nil, fmt.Errorf("member %s already registered", entityDID)
	}

	m := Member{
		DocType:     "member",
		EntityDID:   entityDID,
		MemberType:  MemberType(memberType),
		CreditLimit: creditLimit,
		Active:      true,
		EnrolledAt:  txTimestamp(ctx),
	}
	data, _ := json.Marshal(m)
	if err := ctx.GetStub().PutState(key, data); err != nil {
		return nil, fmt.Errorf("failed to write member: %w", err)
	}
	return &m, nil
}

// ---------------------------------------------------------------------------
// TokenizeCollateral — mint a CollateralToken when a borrower deposits bonds.
// Off-chain the backend has already verified the demat holding and computed
// market/eligible value; here we persist the token and lift borrowing limit.
// ---------------------------------------------------------------------------
func (c *RepoContract) TokenizeCollateral(
	ctx contractapi.TransactionContextInterface,
	borrowerDID string,
	isin string,
	quantity int64,
	marketValue int64,
	haircutRate float64,
	basketCode string,
	rating string,
) (*CollateralToken, error) {
	if borrowerDID == "" || isin == "" {
		return nil, fmt.Errorf("borrowerDID and isin are required")
	}
	if quantity <= 0 || marketValue <= 0 {
		return nil, fmt.Errorf("quantity and marketValue must be positive")
	}
	if haircutRate < 0 || haircutRate >= 1 {
		return nil, fmt.Errorf("haircutRate must be in [0,1), got %v", haircutRate)
	}

	member, err := c.getMember(ctx, borrowerDID)
	if err != nil {
		return nil, err
	}
	if !member.Active {
		return nil, fmt.Errorf("member %s is not active", borrowerDID)
	}

	now := txTimestamp(ctx)
	eligible := int64(float64(marketValue) * (1.0 - haircutRate))
	tokenID := fmt.Sprintf("%s|%s|%s", borrowerDID, isin, ctx.GetStub().GetTxID())

	token := CollateralToken{
		DocType:       "collateralToken",
		TokenID:       tokenID,
		OwnerDID:      borrowerDID,
		ISIN:          isin,
		Quantity:      quantity,
		MarketValue:   marketValue,
		HaircutRate:   haircutRate,
		EligibleValue: eligible,
		BasketCode:    basketCode,
		Rating:        rating,
		Status:        TokenAvailable,
		CreatedAt:     now,
		LastUpdated:   now,
	}
	if err := c.putToken(ctx, &token); err != nil {
		return nil, err
	}

	// Lift the borrower's borrowing limit by the eligible value.
	member.BorrowingLimit += eligible
	if err := c.putMember(ctx, member); err != nil {
		return nil, err
	}

	if payload, mErr := json.Marshal(struct {
		TokenID  string `json:"tokenId"`
		Borrower string `json:"borrowerDID"`
		Eligible int64  `json:"eligibleValue"`
	}{tokenID, borrowerDID, eligible}); mErr == nil {
		_ = ctx.GetStub().SetEvent("CollateralTokenized", payload)
	}
	return &token, nil
}

// ---------------------------------------------------------------------------
// DepositMargin — record a lender's cash margin and unlock lending capacity.
// ---------------------------------------------------------------------------
func (c *RepoContract) DepositMargin(
	ctx contractapi.TransactionContextInterface,
	lenderDID string,
	amountINR int64,
	bankRef string,
) (*Member, error) {
	if amountINR <= 0 {
		return nil, fmt.Errorf("margin amount must be positive")
	}
	if bankRef == "" {
		return nil, fmt.Errorf("bankRef (clearing bank confirmation) is required")
	}
	member, err := c.getMember(ctx, lenderDID)
	if err != nil {
		return nil, err
	}
	if !member.Active {
		return nil, fmt.Errorf("member %s is not active", lenderDID)
	}
	// Initial margin is 0.50% of lend value, so capacity = margin / 0.005.
	member.LendingCapacity += amountINR * 200
	if err := c.putMember(ctx, member); err != nil {
		return nil, err
	}
	return member, nil
}

// ---------------------------------------------------------------------------
// MarkToMarket — nightly revaluation. If collateral coverage drops below the
// face value, a margin call is raised on-chain.
// ---------------------------------------------------------------------------
func (c *RepoContract) MarkToMarket(
	ctx contractapi.TransactionContextInterface,
	tradeID string,
	newMarketValue int64,
	newHaircutRate float64,
) (*CollateralToken, error) {
	tradeKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{tradeID})
	trade, err := c.readTrade(ctx, tradeKey)
	if err != nil {
		return nil, err
	}
	if trade.Status != TradeActive {
		return nil, fmt.Errorf("MTM only applies to ACTIVE trades; %s is %s", tradeID, trade.Status)
	}
	token, err := c.getToken(ctx, trade.CollateralToken)
	if err != nil {
		return nil, err
	}
	now := txTimestamp(ctx)
	token.MarketValue = newMarketValue
	token.HaircutRate = newHaircutRate
	token.EligibleValue = int64(float64(newMarketValue) * (1.0 - newHaircutRate))
	token.LastUpdated = now
	if err := c.putToken(ctx, token); err != nil {
		return nil, err
	}

	if token.EligibleValue < trade.FaceValue {
		shortfall := trade.FaceValue - token.EligibleValue
		if _, err := c.TriggerMarginCall(ctx, tradeID, shortfall); err != nil {
			return nil, err
		}
	}
	return token, nil
}

// ---------------------------------------------------------------------------
// TriggerMarginCall — create a MarginCall record and emit an alert event.
// ---------------------------------------------------------------------------
func (c *RepoContract) TriggerMarginCall(
	ctx contractapi.TransactionContextInterface,
	tradeID string,
	shortfallAmount int64,
) (*MarginCall, error) {
	tradeKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{tradeID})
	trade, err := c.readTrade(ctx, tradeKey)
	if err != nil {
		return nil, err
	}
	mc := MarginCall{
		DocType:      "marginCall",
		TradeHash:    trade.TradeHash,
		ShortfallINR: shortfallAmount,
		Resolved:     false,
		RaisedAt:     txTimestamp(ctx),
	}
	key, _ := ctx.GetStub().CreateCompositeKey("marginCall", []string{trade.TradeHash})
	data, _ := json.Marshal(mc)
	if err := ctx.GetStub().PutState(key, data); err != nil {
		return nil, err
	}
	if payload, mErr := json.Marshal(mc); mErr == nil {
		_ = ctx.GetStub().SetEvent("MarginCallRequired", payload)
	}
	return &mc, nil
}

// ---------------------------------------------------------------------------
// ExecuteForwardLeg — settle Leg 2 at maturity: release collateral, close trade.
// ---------------------------------------------------------------------------
func (c *RepoContract) ExecuteForwardLeg(
	ctx contractapi.TransactionContextInterface,
	tradeID string,
	clearingBankRef string,
) (*RepoTrade, error) {
	if clearingBankRef == "" {
		return nil, fmt.Errorf("clearingBankRef is required to confirm forward-leg settlement")
	}
	tradeKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{tradeID})
	trade, err := c.readTrade(ctx, tradeKey)
	if err != nil {
		return nil, err
	}
	if trade.Status != TradeActive {
		return nil, fmt.Errorf("forward leg requires an ACTIVE trade; %s is %s", tradeID, trade.Status)
	}

	now := txTimestamp(ctx)

	// Release the collateral token back to the borrower.
	token, err := c.getToken(ctx, trade.CollateralToken)
	if err != nil {
		return nil, err
	}
	token.Status = TokenAvailable
	token.LockedToTrade = ""
	token.LastUpdated = now
	if err := c.putToken(ctx, token); err != nil {
		return nil, err
	}

	// Restore the borrower's borrowing limit.
	if borrower, mErr := c.getMember(ctx, trade.BorrowerDID); mErr == nil {
		borrower.BorrowingLimit += token.EligibleValue
		_ = c.putMember(ctx, borrower)
	}

	trade.Status = TradeSettled
	trade.ForwardLegBankRef = clearingBankRef
	trade.SettledAt = now
	if err := c.putTrade(ctx, tradeKey, trade); err != nil {
		return nil, err
	}
	if payload, mErr := json.Marshal(struct {
		TradeHash string `json:"tradeHash"`
	}{trade.TradeHash}); mErr == nil {
		_ = ctx.GetStub().SetEvent("TradeSettled", payload)
	}
	return trade, nil
}

// ---------------------------------------------------------------------------
// RolloverTrade — archive the maturing trade and open a new one with new terms.
// ---------------------------------------------------------------------------
func (c *RepoContract) RolloverTrade(
	ctx contractapi.TransactionContextInterface,
	tradeID string,
	newTradeID string,
	newRate float64,
	newTenor int,
	newReadyLeg int64,
	newMaturityDate string,
	netCashRef string,
) (*RepoTrade, error) {
	oldKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{tradeID})
	oldTrade, err := c.readTrade(ctx, oldKey)
	if err != nil {
		return nil, err
	}
	if oldTrade.Status != TradeActive {
		return nil, fmt.Errorf("only ACTIVE trades can be rolled over; %s is %s", tradeID, oldTrade.Status)
	}

	// Create the new trade reusing the same collateral and counterparties.
	newTrade, err := c.CreateRepoTrade(
		ctx,
		newTradeID,
		oldTrade.BorrowerDID,
		oldTrade.LenderDID,
		oldTrade.CollateralToken,
		oldTrade.FaceValue,
		newReadyLeg,
		newRate,
		newTenor,
		newMaturityDate,
		string(oldTrade.SettlementCycle),
	)
	if err != nil {
		return nil, fmt.Errorf("rollover failed creating new trade: %w", err)
	}

	// Archive the old trade.
	oldTrade.Status = TradeRolled
	oldTrade.RolledToHash = newTrade.TradeHash
	newTrade.RolledFromHash = oldTrade.TradeHash
	if err := c.putTrade(ctx, oldKey, oldTrade); err != nil {
		return nil, err
	}
	newKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{newTradeID})
	if err := c.putTrade(ctx, newKey, newTrade); err != nil {
		return nil, err
	}
	return newTrade, nil
}

// ---------------------------------------------------------------------------
// FlagISINIneligible — mark all tokens of an ISIN ineligible (corp action etc).
// ---------------------------------------------------------------------------
func (c *RepoContract) FlagISINIneligible(
	ctx contractapi.TransactionContextInterface,
	isin string,
	reason string,
) error {
	query := fmt.Sprintf(`{"selector":{"docType":"collateralToken","isin":"%s"}}`, isin)
	iter, err := ctx.GetStub().GetQueryResult(query)
	if err != nil {
		return fmt.Errorf("failed to query tokens for ISIN %s: %w", isin, err)
	}
	defer iter.Close()

	now := txTimestamp(ctx)
	for iter.HasNext() {
		kv, iErr := iter.Next()
		if iErr != nil {
			return iErr
		}
		var token CollateralToken
		if json.Unmarshal(kv.Value, &token) != nil {
			continue
		}
		// Don't disturb collateral that is actively locked to a live trade.
		if token.Status == TokenLocked {
			continue
		}
		token.Status = TokenIneligible
		token.LastUpdated = now
		if err := c.putToken(ctx, &token); err != nil {
			return err
		}
	}
	if payload, mErr := json.Marshal(struct {
		ISIN   string `json:"isin"`
		Reason string `json:"reason"`
	}{isin, reason}); mErr == nil {
		_ = ctx.GetStub().SetEvent("ISINFlaggedIneligible", payload)
	}
	return nil
}

// ---------------------------------------------------------------------------
// RevokeMembership — freeze a member on default or breach.
// ---------------------------------------------------------------------------
func (c *RepoContract) RevokeMembership(
	ctx contractapi.TransactionContextInterface,
	entityDID string,
	reason string,
) (*Member, error) {
	member, err := c.getMember(ctx, entityDID)
	if err != nil {
		return nil, err
	}
	member.Active = false
	if err := c.putMember(ctx, member); err != nil {
		return nil, err
	}
	if payload, mErr := json.Marshal(struct {
		EntityDID string `json:"entityDID"`
		Reason    string `json:"reason"`
	}{entityDID, reason}); mErr == nil {
		_ = ctx.GetStub().SetEvent("MembershipRevoked", payload)
	}
	return member, nil
}

// ---------------------------------------------------------------------------
// QueryTradeHistory — return the full immutable lifecycle log of a trade.
// ---------------------------------------------------------------------------
func (c *RepoContract) QueryTradeHistory(
	ctx contractapi.TransactionContextInterface,
	tradeID string,
) ([]map[string]interface{}, error) {
	tradeKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{tradeID})
	iter, err := ctx.GetStub().GetHistoryForKey(tradeKey)
	if err != nil {
		return nil, fmt.Errorf("failed to read history for trade %s: %w", tradeID, err)
	}
	defer iter.Close()

	var history []map[string]interface{}
	for iter.HasNext() {
		mod, iErr := iter.Next()
		if iErr != nil {
			return nil, iErr
		}
		var trade RepoTrade
		_ = json.Unmarshal(mod.Value, &trade)
		history = append(history, map[string]interface{}{
			"txId":      mod.TxId,
			"timestamp": mod.Timestamp.AsTime(),
			"isDelete":  mod.IsDelete,
			"value":     trade,
		})
	}
	return history, nil
}

// putMember persists a member record.
func (c *RepoContract) putMember(ctx contractapi.TransactionContextInterface, m *Member) error {
	key, _ := ctx.GetStub().CreateCompositeKey(memberKeyPrefix, []string{m.EntityDID})
	data, err := json.Marshal(m)
	if err != nil {
		return fmt.Errorf("failed to encode member: %w", err)
	}
	return ctx.GetStub().PutState(key, data)
}
