import assert from "node:assert/strict";
import { test } from "node:test";
import { computeSfAdminCents, computeSfLoan } from "../sf";

// Expected values are the displayed results of SF Calculator.xlsm
// (SEAMAN (offset) F9 / F18 / V36 / V37), which sums UNROUNDED parts and
// rounds once. Before 2026-12-21 these drifted by one centavo.
const sf = (amount: number, terms: number, pfRate: number, rate: number) =>
  computeSfLoan({
    inputMode: "NET_LESS_SECURITY",
    amount,
    terms,
    addonMonths: 2,
    pfRate,
    interestRate: rate,
    securityFeeRate: rate,
  });

test("S020: admin cost rounds the unrounded residual up (9,283.03)", () => {
  const r = sf(250_000, 12, 0.1134, 0.0225);
  assert.equal(r.principal, 278_350);
  assert.equal(r.adminCost, 9_283.03);
  assert.equal(r.docStamp, 2_087.63);
  assert.equal(r.totalDeductions, 34_612.88);
  assert.equal(r.netReleased, 243_737.12);
});

test("S002: admin with a prorated (133-day) stamp is 1,061.00", () => {
  const r = sf(25_000, 3, 0.1134, 0.0225);
  assert.equal(computeSfAdminCents(2_783_500, Math.round(r.pfTotal * 100), 133), 106_100);
});

test("S025: total deductions sum the unrounded security fee (6,644.23)", () => {
  const r = sf(50_000, 3, 0.1134, 0.0175);
  assert.equal(r.totalDeductions, 6_644.23);
});

test("S106: total loan from the unrounded principal (179,037.45)", () => {
  const r = sf(123_456.78, 9, 0.1134, 0.0275);
  assert.equal(r.totalLoan, 179_037.45);
  assert.equal(r.monthlyAmortization, 19_893.05);
});
