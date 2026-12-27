import assert from "node:assert/strict";
import { test } from "node:test";

import { buildOtherDeductionsPayload } from "../other-deductions-payload";

const none = { otherLoans: [], offsets: [], advancePayment: "" };

test("nothing entered or saved: omitted", () => {
  assert.equal(buildOtherDeductionsPayload({ ...none, accountOpening: "", saved: null }), undefined);
});

test("sends the fee on its own", () => {
  assert.deepEqual(buildOtherDeductionsPayload({ ...none, accountOpening: "5800", saved: null }), {
    otherLoans: [],
    offsets: [],
    accountOpening: 5800,
    advanceMonths: 0,
    advancePayment: 0,
  });
});

test("clearing a saved fee sends 0", () => {
  const payload = buildOtherDeductionsPayload({
    ...none,
    accountOpening: "",
    saved: { accountOpening: 5800 },
  });
  assert.equal(payload?.accountOpening, 0);
});

test("keeps the saved previous loan balance", () => {
  const payload = buildOtherDeductionsPayload({
    ...none,
    accountOpening: "5800",
    saved: { previousLoanBalance: 200 },
  });
  assert.equal(payload?.previousLoanBalance, 200);
});

test("sends the advance payment on its own", () => {
  assert.deepEqual(
    buildOtherDeductionsPayload({ ...none, accountOpening: "", advancePayment: "14598.68", saved: null }),
    { otherLoans: [], offsets: [], accountOpening: 0, advancePayment: 14598.68, advanceMonths: 0 },
  );
});

test("clearing a saved advance payment sends 0", () => {
  const payload = buildOtherDeductionsPayload({
    ...none,
    accountOpening: "",
    saved: { advancePayment: 14598.68 },
  });
  assert.equal(payload?.advancePayment, 0);
});

test("a typed advance wins over the saved one and keeps the fee", () => {
  const payload = buildOtherDeductionsPayload({
    ...none,
    accountOpening: "5800",
    advancePayment: "1000",
    saved: { advancePayment: 100 },
  });
  assert.equal(payload?.advancePayment, 1000);
  assert.equal(payload?.accountOpening, 5800);
});

test("advance months are sent as a whole number and a months-only entry still builds a payload", () => {
  assert.equal(
    buildOtherDeductionsPayload({ ...none, accountOpening: "", advancePayment: "", advanceMonths: "2", saved: null })?.advanceMonths,
    2,
  );
  assert.equal(
    buildOtherDeductionsPayload({ ...none, accountOpening: "", advancePayment: "100", advanceMonths: "2.7", saved: null })?.advanceMonths,
    2,
  );
});

test("clearing saved advance months sends 0", () => {
  const payload = buildOtherDeductionsPayload({ ...none, accountOpening: "", advanceMonths: "", saved: { advanceMonths: 3 } });
  assert.equal(payload?.advanceMonths, 0);
});

test("clearing a saved custom offset or other loan sends empty lists, not 'leave as saved'", () => {
  const offsetCleared = buildOtherDeductionsPayload({
    ...none,
    accountOpening: "",
    saved: { offsets: [{ accountNo: null, amount: 8000, months: null }] },
  });
  assert.deepEqual(offsetCleared?.offsets, []);
  const loanCleared = buildOtherDeductionsPayload({
    ...none,
    accountOpening: "",
    saved: { otherLoans: [{ accountNo: null, amount: 5000 }] } as never,
  });
  assert.deepEqual(loanCleared?.otherLoans, []);
});
