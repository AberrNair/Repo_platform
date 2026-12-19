/**
 * repoEngine.ts — Repo Tokenization Repo Mathematical System Core
 * ------------------------------------------------------
 * Pure, side-effect-free financial functions for the corporate bond
 * tri-party repo platform. These are the single source of truth for every
 * monetary calculation on the platform; the backend, the chaincode test
 * harness, and the frontend haircut preview all call into the same logic.
 *
 * Conventions
 *   - All money is INR. Inputs may be rupees as numbers; outputs are rounded
 *     to whole paise (2 dp) to stay consistent with clearing-bank instructions.
 *   - Rates and haircuts are decimals: 8% p.a. => 0.08, a 10% haircut => 0.10.
 *   - Day count is ACT/365 (matches the clearing corporation's published ready-leg formula).
 *   - Functions throw on invalid input rather than returning silent garbage,
 *     because a wrong settlement number is a critical (money-moving) defect.
 */

/** Round to 2 decimal places (paise) using round-half-up, avoiding fp drift. */
function toPaise(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function assertFinite(label: string, value: number): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`repoEngine: ${label} must be a finite number, got ${value}`);
  }
}

function assertNonNegative(label: string, value: number): void {
  assertFinite(label, value);
  if (value < 0) {
    throw new Error(`repoEngine: ${label} must be >= 0, got ${value}`);
  }
}

// ---------------------------------------------------------------------------
// 1. the clearing corporation Haircut Engine
// ---------------------------------------------------------------------------

export interface EligibleBorrowInput {
  /** Quoted clean price as a percentage of face, e.g. 101 for 101%. */
  marketPrice: number;
  /** Face-value units pledged (INR face). */
  faceUnits: number;
  /** Accrued interest in INR (dirty-price component). */
  accruedInterest: number;
  /** Applicable haircut as a decimal, e.g. 0.10 for 10%. Range [0, 1). */
  haircutRate: number;
}

export interface EligibleBorrowResult {
  marketValue: number;     // (price/100 * faceUnits) + accruedInterest
  haircutValue: number;    // marketValue * haircutRate
  eligibleBorrowValue: number; // marketValue - haircutValue
}

/**
 * Computes how much a borrower may raise against a bond after the risk buffer.
 *
 * Market Value        = (marketPrice/100 * faceUnits) + accruedInterest
 * Haircut Value       = Market Value * haircutRate
 * Eligible Borrow     = Market Value - Haircut Value
 *
 * Worked example (from the the clearing corporation FAQ):
 *   face 1,00,000 @ price 101, accrued 1,000, haircut 10%
 *   marketValue   = 1,01,000 + 1,000 = 1,02,000
 *   eligibleValue = 1,02,000 * 0.90  = 91,800
 */
export function calculateEligibleBorrowValue(
  input: EligibleBorrowInput
): EligibleBorrowResult {
  const { marketPrice, faceUnits, accruedInterest, haircutRate } = input;

  assertNonNegative("marketPrice", marketPrice);
  assertNonNegative("faceUnits", faceUnits);
  assertNonNegative("accruedInterest", accruedInterest);
  assertFinite("haircutRate", haircutRate);
  if (haircutRate < 0 || haircutRate >= 1) {
    throw new Error(`repoEngine: haircutRate must be in [0,1), got ${haircutRate}`);
  }

  const marketValue = toPaise((marketPrice / 100) * faceUnits + accruedInterest);
  const haircutValue = toPaise(marketValue * haircutRate);
  const eligibleBorrowValue = toPaise(marketValue - haircutValue);

  return { marketValue, haircutValue, eligibleBorrowValue };
}

// ---------------------------------------------------------------------------
// 2. Repo Ready Leg Formula (time-weighted money-market discount)
// ---------------------------------------------------------------------------

export interface ReadyLegInput {
  /** Forward-leg / repayment amount in INR (full face value). */
  faceValue: number;
  /** Agreed repo rate as a decimal, e.g. 0.08 for 8% p.a. */
  repoRate: number;
  /** Tenor in days. */
  tenorDays: number;
  /** Day-count basis. Defaults to 365 (ACT/365), matching the clearing corporation. */
  dayCount?: number;
}

export interface ReadyLegResult {
  readyLeg: number;       // Leg-1 consideration paid to borrower
  forwardLeg: number;     // Leg-2 repayment (== faceValue)
  interestEarned: number; // forwardLeg - readyLeg (lender's return)
}

/**
 * Ready Leg Consideration = FaceValue / [1 + (repoRate * tenor / dayCount)]
 *
 * Worked example (from the clearing corporation FAQ):
 *   Borrow Rs.100 crore for 1 day @ 8% p.a.
 *   readyLeg = 100 / (1 + 0.08 * 1/365) = Rs.99.9781 crore
 *   forwardLeg = Rs.100 crore
 *   interest  = Rs.0.0219 crore
 */
export function calculateReadyLegConsideration(
  input: ReadyLegInput
): ReadyLegResult {
  const { faceValue, repoRate, tenorDays, dayCount = 365 } = input;

  assertNonNegative("faceValue", faceValue);
  assertNonNegative("repoRate", repoRate);
  assertFinite("tenorDays", tenorDays);
  if (tenorDays <= 0) {
    throw new Error(`repoEngine: tenorDays must be > 0, got ${tenorDays}`);
  }
  if (dayCount <= 0) {
    throw new Error(`repoEngine: dayCount must be > 0, got ${dayCount}`);
  }

  const discountFactor = 1 + (repoRate * tenorDays) / dayCount;
  const readyLeg = toPaise(faceValue / discountFactor);
  const forwardLeg = toPaise(faceValue);
  const interestEarned = toPaise(forwardLeg - readyLeg);

  return { readyLeg, forwardLeg, interestEarned };
}

// ---------------------------------------------------------------------------
// 3. Rollover Net Netting Calculation
// ---------------------------------------------------------------------------

export interface RolloverInput {
  /** Forward-leg amount payable on the maturing (old) trade — full face. */
  oldForwardLegPayable: number;
  /** Parameters of the new (rolled) position. */
  faceValue: number;
  newRepoRate: number;
  newTenorDays: number;
  dayCount?: number;
}

export interface RolloverResult {
  oldForwardLegPayable: number;
  newReadyLegReceivable: number;
  /** Positive => borrower pays this net amount; negative => borrower receives. */
  netSettlement: number;
  direction: "PAYABLE" | "RECEIVABLE" | "ZERO";
}

/**
 * On rollover, only the net of the maturing forward leg and the new ready leg
 * actually moves through the clearing banks, minimising wire strain.
 *
 *   Net = OldForwardLegPayable - NewReadyLegReceivable
 *
 * Worked example (from the clearing corporation FAQ):
 *   Day 1: borrow 100cr @ 8%/1d  -> forward payable  = 100.0000 cr
 *   Day 2: rollover  @ 12%/1d    -> new ready recv   =  99.9671 cr
 *   Net payable = 0.0329 cr (only this amount is wired)
 */
export function calculateRolloverObligation(
  input: RolloverInput
): RolloverResult {
  const {
    oldForwardLegPayable,
    faceValue,
    newRepoRate,
    newTenorDays,
    dayCount = 365,
  } = input;

  assertNonNegative("oldForwardLegPayable", oldForwardLegPayable);

  const newLeg = calculateReadyLegConsideration({
    faceValue,
    repoRate: newRepoRate,
    tenorDays: newTenorDays,
    dayCount,
  });

  const newReadyLegReceivable = newLeg.readyLeg;
  const netSettlement = toPaise(oldForwardLegPayable - newReadyLegReceivable);

  let direction: RolloverResult["direction"] = "ZERO";
  if (netSettlement > 0) direction = "PAYABLE";
  else if (netSettlement < 0) direction = "RECEIVABLE";

  return {
    oldForwardLegPayable: toPaise(oldForwardLegPayable),
    newReadyLegReceivable,
    netSettlement,
    direction,
  };
}

