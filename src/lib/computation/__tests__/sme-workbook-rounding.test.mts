import assert from "node:assert/strict";
import { test } from "node:test";
import { computeSmeLoan } from "../sme";

// Displayed results of Calculator SME.xlsm, which keeps the principal and the
// fee parts UNROUNDED and rounds once. Before 2026-12-21 these were a centavo off.
test("M03: interest and total loan from the unrounded principal", () => {
  const r = computeSmeLoan({
    loanDesired: 2_040_816.33,
    terms: 12,
    addonMonths: 0,
    interestRate: 0.025,
    pfRate: 0.05,
    adminRate: 0.01,
    withDsAndNotary: true,
  });
  assert.equal(r.totalInterest, 642_857.14);
  assert.equal(r.totalLoan, 2_785_714.29);
});

test("M04: processing fee, interest, total and total deductions", () => {
  const r = computeSmeLoan({
    loanDesired: 12_345.67,
    terms: 24,
    addonMonths: 1,
    interestRate: 0.035,
    pfRate: 0.07,
    adminRate: 0.015,
    withDsAndNotary: true,
  });
  assert.equal(r.processingFee, 753.23);
  assert.equal(r.totalInterest, 11_558.63);
  assert.equal(r.totalLoan, 24_768.5);
  assert.equal(r.totalDeductions, 1_049.39);
  assert.equal(r.netReleased, 12_160.48);
});
