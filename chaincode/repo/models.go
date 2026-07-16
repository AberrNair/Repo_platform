// Package repo defines the Hyperledger Fabric world-state data models for the
// FSV Lab corporate bond tri-party repo platform.
//
// Design notes:
//   - No cash is ever stored on-chain. Cash legs settle through clearing-bank
//     REST/webhook integrations (HDFC / ICICI / Axis); only references are kept.
//   - Bonds are immobilised in NSDL/CDSL; the chain holds tokenized OWNERSHIP,
//     not the security itself (the "collateral immobilisation" model from DLR).
//   - All monetary fields are INR, expressed in paise-free rupee units as
//     integers where possible to avoid float drift; rates/haircuts are decimals.
package repo

import "time"

// ---------------------------------------------------------------------------
// Enumerated string constants (kept as typed strings for CouchDB rich queries)
// ---------------------------------------------------------------------------

// TokenStatus is the lifecycle status of a tokenized collateral position.
type TokenStatus string

const (
	TokenAvailable  TokenStatus = "AVAILABLE"  // free to pledge against new trades
	TokenLocked     TokenStatus = "LOCKED"     // pledged to an active RepoTrade escrow
	TokenIneligible TokenStatus = "INELIGIBLE" // removed from baskets (corp action / downgrade)
)

// TradeStatus is the lifecycle status of a repo trade.
type TradeStatus string

const (
	TradePending TradeStatus = "PENDING" // created, ready leg not yet settled
	TradeActive  TradeStatus = "ACTIVE"  // ready leg settled, collateral locked
	TradeRolled  TradeStatus = "ROLLED"  // superseded by a rollover contract
	TradeSettled TradeStatus = "SETTLED" // forward leg complete, collateral released
	TradeFailed  TradeStatus = "FAILED"  // settlement failure / default
)

// SettlementCycle expresses the funds-settlement timing of a trade.
type SettlementCycle string

const (
	CycleT0 SettlementCycle = "T+0"
	CycleT1 SettlementCycle = "T+1"
)

// MemberType classifies an onboarded participant.
type MemberType string

const (
	MemberBank     MemberType = "BANK"
	MemberNBFC     MemberType = "NBFC"
	MemberMF       MemberType = "MUTUAL_FUND"
	MemberInsurer  MemberType = "INSURANCE"
	MemberCorp     MemberType = "CORPORATE"
	MemberClearing MemberType = "CLEARING_MEMBER"
)

// ---------------------------------------------------------------------------
// CollateralToken — a tokenized bond ownership record in CouchDB world state.
// ---------------------------------------------------------------------------

// CollateralToken represents on-chain ownership of a pledged bond position.
// The underlying security remains immobilised in NSDL/CDSL; this record is the
// transferable claim that smart contracts move between owner and escrow.
type CollateralToken struct {
	DocType string `json:"docType"` // "collateralToken" — enables CouchDB selectors

	TokenID  string `json:"tokenId"`  // deterministic: ownerDID|ISIN|txTimestamp
	OwnerDID string `json:"ownerDID"` // current holder: borrower DID, or escrow contract ID
	ISIN     string `json:"isin"`     // 12-char bond identifier (e.g. INE001A01036)

	Quantity    int64   `json:"quantity"`    // face-value units pledged (INR)
	MarketValue int64   `json:"marketValue"` // latest FIMMDA mark-to-market value (INR)
	HaircutRate float64 `json:"haircutRate"` // applicable haircut, e.g. 0.10 = 10%

	// EligibleValue = round(MarketValue * (1 - HaircutRate)). Cached so the
	// borrowing-limit math is reproducible from a single field at query time.
	EligibleValue int64 `json:"eligibleValue"`

	BasketCode string      `json:"basketCode"` // e.g. CORPAAA, PSBFIAAA, CPA1+
	Rating     string      `json:"rating"`     // AAA, AA+, AA, A1+
	Maturity   time.Time   `json:"maturityDate"`
	Status     TokenStatus `json:"status"`

	// LockedToTrade is the TradeHash this token is pledged to when Status==LOCKED.
	LockedToTrade string    `json:"lockedToTrade,omitempty"`
	CreatedAt     time.Time `json:"createdAt"`
	LastUpdated   time.Time `json:"lastUpdated"` // timestamp of last MTM / status change
}

// ---------------------------------------------------------------------------
// RepoTrade — a bilateral repo contract record in CouchDB world state.
// ---------------------------------------------------------------------------

// RepoTrade is the canonical on-chain record of a single repo agreement.
// Both party endorsements are required to create or mutate it; the contract
// governs the two-leg atomic lifecycle and any rollover.
type RepoTrade struct {
	DocType string `json:"docType"` // "repoTrade"

	TradeID   string `json:"tradeId"`   // NSE / matching-engine trade reference
	TradeHash string `json:"tradeHash"` // Fabric tx hash — immutable primary identifier

	BorrowerDID string `json:"borrowerDID"`
	LenderDID   string `json:"lenderDID"`

	CollateralISIN  string `json:"collateralIsin"`  // bond pledged
	CollateralToken string `json:"collateralToken"` // TokenID locked in escrow

	FaceValue    int64   `json:"faceValue"`    // forward-leg repayment amount (INR)
	ReadyLegValue int64  `json:"readyLegValue"` // discounted Leg-1 consideration (INR)
	RepoRate     float64 `json:"repoRate"`     // agreed annualised rate, e.g. 0.075
	Tenor        int     `json:"tenor"`        // days

	TradeDate       time.Time       `json:"tradeDate"`
	MaturityDate    time.Time       `json:"maturityDate"`
	SettlementCycle SettlementCycle `json:"settlementCycle"`

	Status TradeStatus `json:"status"`

	// Clearing-bank payment references (cash settles off-chain).
	ReadyLegBankRef   string `json:"readyLegBankRef,omitempty"`   // Leg 1
	ForwardLegBankRef string `json:"forwardLegBankRef,omitempty"` // Leg 2

	// Rollover linkage: when a trade is superseded, these tie old↔new together.
	RolledFromHash string `json:"rolledFromHash,omitempty"`
	RolledToHash   string `json:"rolledToHash,omitempty"`

	CreatedAt time.Time `json:"createdAt"`
	SettledAt time.Time `json:"settledAt,omitempty"`
}

// ---------------------------------------------------------------------------
// Supporting state records referenced by the chaincode function library.
// ---------------------------------------------------------------------------

// Member is the on-chain participant registry entry, minted on KYC approval.
type Member struct {
	DocType     string     `json:"docType"` // "member"
	EntityDID   string     `json:"entityDID"`
	MemberType  MemberType `json:"memberType"`
	CreditLimit int64      `json:"creditLimit"` // max outstanding exposure (INR)

	BorrowingLimit  int64 `json:"borrowingLimit"`  // unlocked by tokenized collateral
	LendingCapacity int64 `json:"lendingCapacity"` // unlocked by deposited margin

	Active     bool      `json:"active"` // false after revokeMembership
	EnrolledAt time.Time `json:"enrolledAt"`
}

// MarginCall is created on-chain when daily MTM detects collateral shortfall.
type MarginCall struct {
	DocType       string    `json:"docType"` // "marginCall"
	TradeHash     string    `json:"tradeHash"`
	ShortfallINR  int64     `json:"shortfallInr"`
	Resolved      bool      `json:"resolved"`
	RaisedAt      time.Time `json:"raisedAt"`
}
