/**
 * repoEngine.test.ts — assertions pinning the engine to the the clearing corporation FAQ examples.
 * Run with: npm test  (uses tsx; no test framework needed).
 */

import assert from "node:assert/strict";
import {
  calculateEligibleBorrowValue,
  calculateReadyLegConsideration,
  calculateRolloverObligation,
} from "./repoEngine.js";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

// 1. Haircut — the clearing corporation example: face 100000 @101, accrued 1000, hc 10% => 91800
check("haircut: eligible borrow value matches the clearing corporation example", () => {
  const r = calculateEligibleBorrowValue({
    marketPrice: 101,
    faceUnits: 100000,
    accruedInterest: 1000,
    haircutRate: 0.1,
  });
  assert.equal(r.marketValue, 102000);
  assert.equal(r.haircutValue, 10200);
  assert.equal(r.eligibleBorrowValue, 91800);
});

// 2. Ready leg — the clearing corporation example: 100cr @8% 1d => 99.9781cr
check("ready leg: 100cr @8% overnight matches the clearing corporation example", () => {
  const r = calculateReadyLegConsideration({
    faceValue: 1_000_000_000,
    repoRate: 0.08,
    tenorDays: 1,
  });
  assert.equal((r.readyLeg / 1e7).toFixed(4), "99.9781");
  assert.equal(r.forwardLeg, 1_000_000_000);
});

// 3. Rollover — the clearing corporation example: old fwd 100cr, new 12% 1d => net 0.0329cr payable
check("rollover: net obligation matches the clearing corporation example", () => {
  const r = calculateRolloverObligation({
    oldForwardLegPayable: 1_000_000_000,
    faceValue: 1_000_000_000,
    newRepoRate: 0.12,
    newTenorDays: 1,
  });
  assert.equal((r.newReadyLegReceivable / 1e7).toFixed(4), "99.9671");
  assert.equal((r.netSettlement / 1e7).toFixed(4), "0.0329");
  assert.equal(r.direction, "PAYABLE");
});

// 4. Validation guards
check("validation: rejects haircut >= 1", () => {
  assert.throws(() =>
    calculateEligibleBorrowValue({
      marketPrice: 100,
      faceUnits: 1000,
      accruedInterest: 0,
      haircutRate: 1,
    })
  );
});

check("validation: rejects non-positive tenor", () => {
  assert.throws(() =>
    calculateReadyLegConsideration({ faceValue: 100, repoRate: 0.08, tenorDays: 0 })
  );
});

console.log(`\n${passed} checks passed.`);

