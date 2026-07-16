package repo

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// RepoContract implements the FSV Lab repo lifecycle chaincode.
type RepoContract struct {
	contractapi.Contract
}

// compositeKey prefixes used so RepoTrade, CollateralToken and Member records
// share one CouchDB namespace without colliding.
const (
	tradeKeyPrefix  = "trade"
	tokenKeyPrefix  = "token"
	memberKeyPrefix = "member"
)

// ---------------------------------------------------------------------------
// CreateRepoTrade — invoked after the off-chain matching engine confirms a fill.
// Requires endorsement from BOTH counterparties' orgs (enforced by the channel
// endorsement policy); here we validate state-level preconditions and write the
// signed bilateral contract plus lock the borrower's collateral token.
// ---------------------------------------------------------------------------
func (c *RepoContract) CreateRepoTrade(
	ctx contractapi.TransactionContextInterface,
	tradeID string,
	borrowerDID string,
	lenderDID string,
	collateralTokenID string,
	faceValue int64,
	readyLegValue int64,
	repoRate float64,
	tenor int,
	maturityDate string, // RFC3339
	settlementCycle string,
) (*RepoTrade, error) {

	// --- 1. Input validation -------------------------------------------------
	if borrowerDID == "" || lenderDID == "" {
		return nil, fmt.Errorf("borrower and lender DIDs are required")
	}
	if borrowerDID == lenderDID {
		return nil, fmt.Errorf("borrower and lender must be different parties")
	}
	if faceValue <= 0 || readyLegValue <= 0 {
		return nil, fmt.Errorf("faceValue and readyLegValue must be positive")
	}
	if readyLegValue >= faceValue {
		return nil, fmt.Errorf("readyLeg (%d) must be less than faceValue (%d): interest cannot be negative", readyLegValue, faceValue)
	}
	if tenor <= 0 {
		return nil, fmt.Errorf("tenor must be a positive number of days")
	}
	cycle := SettlementCycle(settlementCycle)
	if cycle != CycleT0 && cycle != CycleT1 {
		return nil, fmt.Errorf("settlementCycle must be T+0 or T+1, got %q", settlementCycle)
	}
	maturity, err := time.Parse(time.RFC3339, maturityDate)
	if err != nil {
		return nil, fmt.Errorf("invalid maturityDate: %w", err)
	}

	// --- 2. Idempotency: a trade with this ID must not already exist ----------
	tradeKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{tradeID})
	if existing, _ := ctx.GetStub().GetState(tradeKey); existing != nil {
		return nil, fmt.Errorf("trade %s already exists", tradeID)
	}

	// --- 3. Verify both members are active and within limits -----------------
	borrower, err := c.getMember(ctx, borrowerDID)
	if err != nil {
		return nil, err
	}
	lender, err := c.getMember(ctx, lenderDID)
	if err != nil {
		return nil, err
	}
	if !borrower.Active {
		return nil, fmt.Errorf("borrower %s is not an active member", borrowerDID)
	}
	if !lender.Active {
		return nil, fmt.Errorf("lender %s is not an active member", lenderDID)
	}
	if borrower.BorrowingLimit < readyLegValue {
		return nil, fmt.Errorf("borrower limit %d insufficient for ready leg %d", borrower.BorrowingLimit, readyLegValue)
	}
	if lender.LendingCapacity < readyLegValue {
		return nil, fmt.Errorf("lender capacity %d insufficient for ready leg %d", lender.LendingCapacity, readyLegValue)
	}

	// --- 4. Verify the pledged collateral token is AVAILABLE and owned -------
	token, err := c.getToken(ctx, collateralTokenID)
	if err != nil {
		return nil, err
	}
	if token.OwnerDID != borrowerDID {
		return nil, fmt.Errorf("collateral token %s is not owned by borrower %s", collateralTokenID, borrowerDID)
	}
	if token.Status != TokenAvailable {
		return nil, fmt.Errorf("collateral token %s is not AVAILABLE (status=%s)", collateralTokenID, token.Status)
	}
	if token.EligibleValue < readyLegValue {
		return nil, fmt.Errorf("collateral eligible value %d cannot cover ready leg %d", token.EligibleValue, readyLegValue)
	}

	// --- 5. Build and persist the RepoTrade record ---------------------------
	now := txTimestamp(ctx)
	trade := RepoTrade{
		DocType:         "repoTrade",
		TradeID:         tradeID,
		TradeHash:       ctx.GetStub().GetTxID(), // Fabric tx id == immutable hash
		BorrowerDID:     borrowerDID,
		LenderDID:       lenderDID,
		CollateralISIN:  token.ISIN,
		CollateralToken: collateralTokenID,
		FaceValue:       faceValue,
		ReadyLegValue:   readyLegValue,
		RepoRate:        repoRate,
		Tenor:           tenor,
		TradeDate:       now,
		MaturityDate:    maturity,
		SettlementCycle: cycle,
		Status:          TradePending,
		CreatedAt:       now,
	}
	if err := c.putTrade(ctx, tradeKey, &trade); err != nil {
		return nil, err
	}

	// --- 6. Emit a TradeCreated event for off-chain listeners ----------------
	if payload, mErr := json.Marshal(struct {
		TradeHash string `json:"tradeHash"`
		Borrower  string `json:"borrowerDID"`
		Lender    string `json:"lenderDID"`
		FaceValue int64  `json:"faceValue"`
	}{trade.TradeHash, borrowerDID, lenderDID, faceValue}); mErr == nil {
		_ = ctx.GetStub().SetEvent("TradeCreated", payload)
	}

	return &trade, nil
}

// ---------------------------------------------------------------------------
// ExecuteReadyLeg — invoked once the clearing bank confirms the Leg-1 cash
// transfer. Atomically flips the trade to ACTIVE and LOCKS the collateral token.
// Either both writes commit or the transaction fails — Fabric gives us that
// all-or-nothing guarantee within a single chaincode invocation.
// ---------------------------------------------------------------------------
func (c *RepoContract) ExecuteReadyLeg(
	ctx contractapi.TransactionContextInterface,
	tradeID string,
	clearingBankRef string,
) (*RepoTrade, error) {

	if clearingBankRef == "" {
		return nil, fmt.Errorf("clearingBankRef is required to confirm ready-leg settlement")
	}

	tradeKey, _ := ctx.GetStub().CreateCompositeKey(tradeKeyPrefix, []string{tradeID})
	trade, err := c.readTrade(ctx, tradeKey)
	if err != nil {
		return nil, err
	}

	// State-machine guard: only a PENDING trade can settle its ready leg.
	if trade.Status != TradePending {
		return nil, fmt.Errorf("ready leg cannot be settled: trade %s is %s, expected PENDING", tradeID, trade.Status)
	}

	// Lock the collateral token.
	token, err := c.getToken(ctx, trade.CollateralToken)
	if err != nil {
		return nil, err
	}
	if token.Status != TokenAvailable {
		return nil, fmt.Errorf("collateral token %s no longer AVAILABLE (status=%s)", token.TokenID, token.Status)
	}
	now := txTimestamp(ctx)
	token.Status = TokenLocked
	token.LockedToTrade = trade.TradeHash
	token.LastUpdated = now
	if err := c.putToken(ctx, token); err != nil {
		return nil, err
	}

	// Advance the trade to ACTIVE and record the bank reference.
	trade.Status = TradeActive
	trade.ReadyLegBankRef = clearingBankRef
	if err := c.putTrade(ctx, tradeKey, trade); err != nil {
		return nil, err
	}

	if payload, mErr := json.Marshal(struct {
		TradeHash    string `json:"tradeHash"`
		ReadyLegValue int64 `json:"readyLegValue"`
		BankRef      string `json:"bankRef"`
	}{trade.TradeHash, trade.ReadyLegValue, clearingBankRef}); mErr == nil {
		_ = ctx.GetStub().SetEvent("ReadyLegSettled", payload)
	}

	return trade, nil
}

// ---------------------------------------------------------------------------
// Internal world-state helpers.
// ---------------------------------------------------------------------------

func (c *RepoContract) getMember(ctx contractapi.TransactionContextInterface, did string) (*Member, error) {
	key, _ := ctx.GetStub().CreateCompositeKey(memberKeyPrefix, []string{did})
	data, err := ctx.GetStub().GetState(key)
	if err != nil {
		return nil, fmt.Errorf("failed to read member %s: %w", did, err)
	}
	if data == nil {
		return nil, fmt.Errorf("member %s not found", did)
	}
	var m Member
	if err := json.Unmarshal(data, &m); err != nil {
		return nil, fmt.Errorf("failed to decode member %s: %w", did, err)
	}
	return &m, nil
}

func (c *RepoContract) getToken(ctx contractapi.TransactionContextInterface, tokenID string) (*CollateralToken, error) {
	key, _ := ctx.GetStub().CreateCompositeKey(tokenKeyPrefix, []string{tokenID})
	data, err := ctx.GetStub().GetState(key)
	if err != nil {
		return nil, fmt.Errorf("failed to read token %s: %w", tokenID, err)
	}
	if data == nil {
		return nil, fmt.Errorf("collateral token %s not found", tokenID)
	}
	var t CollateralToken
	if err := json.Unmarshal(data, &t); err != nil {
		return nil, fmt.Errorf("failed to decode token %s: %w", tokenID, err)
	}
	return &t, nil
}

func (c *RepoContract) putToken(ctx contractapi.TransactionContextInterface, t *CollateralToken) error {
	key, _ := ctx.GetStub().CreateCompositeKey(tokenKeyPrefix, []string{t.TokenID})
	data, err := json.Marshal(t)
	if err != nil {
		return fmt.Errorf("failed to encode token: %w", err)
	}
	return ctx.GetStub().PutState(key, data)
}

func (c *RepoContract) readTrade(ctx contractapi.TransactionContextInterface, tradeKey string) (*RepoTrade, error) {
	data, err := ctx.GetStub().GetState(tradeKey)
	if err != nil {
		return nil, fmt.Errorf("failed to read trade: %w", err)
	}
	if data == nil {
		return nil, fmt.Errorf("trade not found")
	}
	var t RepoTrade
	if err := json.Unmarshal(data, &t); err != nil {
		return nil, fmt.Errorf("failed to decode trade: %w", err)
	}
	return &t, nil
}

func (c *RepoContract) putTrade(ctx contractapi.TransactionContextInterface, tradeKey string, t *RepoTrade) error {
	data, err := json.Marshal(t)
	if err != nil {
		return fmt.Errorf("failed to encode trade: %w", err)
	}
	return ctx.GetStub().PutState(tradeKey, data)
}

// txTimestamp returns the deterministic transaction timestamp. Using the tx
// timestamp (not time.Now()) keeps chaincode execution deterministic across
// endorsing peers — a hard requirement for Fabric.
func txTimestamp(ctx contractapi.TransactionContextInterface) time.Time {
	ts, err := ctx.GetStub().GetTxTimestamp()
	if err != nil {
		return time.Time{}
	}
	return ts.AsTime()
}
