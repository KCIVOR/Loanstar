import assert from "node:assert/strict";
import { test } from "node:test";

import { computeSfLoan } from "../sf";
import type { OtherDeductions } from "../types";

// Expected figures come from the client's SF Calculator workbook.
const rates = {
  terms: 7,
  addonMonths: 2,
  pfRate: 0.1134,
  interestRate: 0.0175,
  securityFeeRate: 0.0175,
};

const loanDesired = { ...rates, inputMode: "NET_LESS_SECURITY" as const, amount: 106783.39 };

const deductionCases: Array<[string, OtherDeductions]> = [
  ["account opening", { accountOpening: 5800 }],
  ["other loan", { otherLoans: [{ accountNo: null, amount: 5800 }] }],
  ["offset", { offsets: [{ accountNo: null, amount: 5800, months: null }] }],
];

for (const [name, otherDeductions] of deductionCases) {
  test(`net less security: ${name} does not raise the principal`, () => {
    const r = computeSfLoan({ ...loanDesired, otherDeductions });
    assert.equal(r.principal, 118892.63);
    assert.equal(r.totalDeductions, 19989.86);
    assert.equal(r.netReleased, 98902.77);
    assert.equal(r.monthlyAmortization, 19659.75);
  });
}

test("net less security without deductions is unchanged", () => {
  const r = computeSfLoan(loanDesired);
  assert.equal(r.principal, 118892.63);
  assert.equal(r.netReleased, 104702.77);
});

test("net desired still grosses the deduction up", () => {
  const r = computeSfLoan({
    ...rates,
    inputMode: "NET_SARADO",
    amount: 98902.77,
    otherDeductions: { accountOpening: 5800 },
  });
  assert.equal(r.principal, 118892.63);
  assert.equal(r.netReleased, 98902.77);
});

test("principal mode takes the deduction from net", () => {
  const r = computeSfLoan({
    ...rates,
    inputMode: "PRINCIPAL",
    amount: 120000,
    otherDeductions: { accountOpening: 5800 },
  });
  assert.equal(r.principal, 120000);
  assert.equal(r.netReleased, 99877.98);
});

// Client's screenshot (Report 5): FRESH NNO BRONZE, Loan Desired 66,670.19, 6 months, add-on 2.
const advanceCase = {
  terms: 6,
  addonMonths: 2,
  pfRate: 0.1134,
  interestRate: 0.0225,
  securityFeeRate: 0.0225,
  inputMode: "NET_LESS_SECURITY" as const,
  amount: 66670.19,
};

test("advance payment: the client's example (principal 74,230.59, net 50,401.32)", () => {
  const r = computeSfLoan({ ...advanceCase, otherDeductions: { advancePayment: 14598.68 } });
  assert.equal(r.principal, 74230.59);
  assert.equal(r.totalDeductions, 23829.27);
  assert.equal(r.netReleased, 50401.32);
  assert.equal(r.monthlyAmortization, 14598.68);
});

test("advance payment never changes the principal or the monthly amount", () => {
  const without = computeSfLoan(advanceCase);
  const withAdvance = computeSfLoan({ ...advanceCase, otherDeductions: { advancePayment: 14598.68 } });
  assert.equal(withAdvance.principal, without.principal);
  assert.equal(withAdvance.monthlyAmortization, without.monthlyAmortization);
  assert.equal(Math.round((without.netReleased - withAdvance.netReleased) * 100), 1459868);
});
