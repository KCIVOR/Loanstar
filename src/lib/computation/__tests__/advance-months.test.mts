import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { advancePaidAmounts, validateAdvanceMonths, validateAdvancePayment, monthlyAdvancePayment } from "../advance-months";

describe("validateAdvanceMonths", () => {
  it("accepts none, and months fewer than the terms on a monthly schedule", () => {
    assert.equal(validateAdvanceMonths(undefined, 6, "monthly"), null);
    assert.equal(validateAdvanceMonths(0, 6, "semi_monthly"), null);
    assert.equal(validateAdvanceMonths(1, 6, "monthly"), null);
    assert.equal(validateAdvanceMonths(5, 6, "monthly"), null);
  });
  it("rejects months equal to or above the terms", () => {
    assert.match(validateAdvanceMonths(6, 6, "monthly") ?? "", /fewer than the 6 loan terms/);
    assert.match(validateAdvanceMonths(9, 6, "monthly") ?? "", /fewer than/);
  });
  it("rejects a non-monthly schedule and fractions", () => {
    assert.match(validateAdvanceMonths(1, 6, "semi_monthly") ?? "", /monthly payment schedule/);
    assert.match(validateAdvanceMonths(1.5, 6, "monthly") ?? "", /whole number/);
  });
});

describe("advance deduction must fund the installments marked paid", () => {
  const rows = [1, 2, 3].map((installmentNo) => ({ installmentNo, netDue: 100 }));
  it("rejects zero, too little and too much for selected months", () => {
    for (const amount of [0, 199.99, 200.01]) {
      assert.match(validateAdvancePayment(rows, 2, amount) ?? "", /200\.00/);
    }
    assert.equal(validateAdvancePayment(rows, 2, 200), null);
  });
  it("keeps amount-only advances compatible and credits no installments", () => {
    assert.equal(validateAdvancePayment(rows, 0, 123.45), null);
    assert.equal(advancePaidAmounts(rows, 0).size, 0);
  });
  it("uses the first months' actual discounts rather than a blended average", () => {
    const amount = monthlyAdvancePayment({
      terms: 6, advanceMonths: 2, principal: 1000, grossTotalInterest: 200,
      originationDiscounts: [{ installmentNo: 1, percent: 50 }],
    });
    assert.equal(amount, 383.33);
    assert.equal(validateAdvancePayment([
      { installmentNo: 1, netDue: 183.33 },
      { installmentNo: 2, netDue: 200 },
      { installmentNo: 3, netDue: 200 },
    ], 2, amount), null);
  });
  it("excludes the final rounding installment and rounds in centavos", () => {
    assert.equal(monthlyAdvancePayment({ terms: 3, advanceMonths: 2, principal: 100, grossTotalInterest: 0 }), 66.66);
  });
});

describe("advancePaidAmounts", () => {
  const rows = [3, 1, 2, 4].map((n) => ({ installmentNo: n, netDue: 100 * n }));
  it("takes the first N installments by number", () => {
    const out = advancePaidAmounts(rows, 2);
    assert.deepEqual([...out.entries()], [[1, 100], [2, 200]]);
  });
  it("returns nothing for 0 / unset and never settles the last installment", () => {
    assert.equal(advancePaidAmounts(rows, 0).size, 0);
    assert.equal(advancePaidAmounts(rows, undefined).size, 0);
    assert.deepEqual([...advancePaidAmounts(rows, 9).keys()], [1, 2, 3]);
  });
  it("skips an installment with nothing left to pay", () => {
    const out = advancePaidAmounts([{ installmentNo: 1, netDue: 0 }, { installmentNo: 2, netDue: 50 }, { installmentNo: 3, netDue: 50 }], 2);
    assert.deepEqual([...out.keys()], [2]);
  });
});
