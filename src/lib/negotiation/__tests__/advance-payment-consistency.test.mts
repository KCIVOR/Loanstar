import assert from "node:assert/strict";
import { test } from "node:test";
import { persistComputation } from "@/lib/csa/computation";
import { database } from "./fixtures/recomputation-database";
import { committeeAdjustPreDecision, lraRecomputeComputation } from "../service";
import { monthlyAdvancePayment } from "@/lib/computation/advance-months";

const input = {
  loanApplicationId: "app", segment: "sme" as const, inputMode: "PRINCIPAL" as const,
  amount: 1000, terms: 6, addonMonths: 0, pfRate: 0.08, interestRate: 0.02,
  securityFeeRate: 0, computedBy: "actor", releaseDate: "2026-12-01",
};

test("a mismatched advance is rejected before any active computation is deactivated", async () => {
  const db = database("sme", 0.02, 0.02);
  const fetchMock = globalThis.fetch as typeof fetch & { mock: { callCount(): number } };
  const before = fetchMock.mock.callCount();
  await assert.rejects(persistComputation(db.client, {
    ...input, otherDeductions: { advanceMonths: 2, advancePayment: 0 },
  }), /Advance payment must equal/);
  assert.equal(fetchMock.mock.callCount(), before);
  assert.equal(db.row(), null);
});

test("a matching advance survives persistence and reduces net by exactly the credit", async () => {
  const baseline = await persistComputation(database("sme", 0.02, 0.02).client, input);
  const advance = Math.round(baseline.computation.monthlyAmortization * 2 * 100) / 100;
  const saved = await persistComputation(database("sme", 0.02, 0.02).client, {
    ...input, otherDeductions: { advanceMonths: 2, advancePayment: advance },
  });
  assert.equal(saved.computation.otherDeductions.advancePayment, advance);
  assert.equal(Math.round((baseline.computation.netReleased - saved.computation.netReleased) * 100), Math.round(advance * 100));
});

for (const [role, compute] of [["Committee", committeeAdjustPreDecision], ["LRA", lraRecomputeComputation]] as const) {
  test(`${role} rejects an underfunded advance before writing a computation`, async () => {
    const db = database("seafarer", 0.02, 0.02);
    await assert.rejects(compute(db.client, "app", "actor", {
      loanTypeId: "new-type", inputMode: "PRINCIPAL", amount: 1000,
      terms: 6, addonMonths: 0, dueDay: 15, releaseDate: "2026-12-01",
      otherDeductions: { advanceMonths: 2, advancePayment: 0 },
    }), /Advance payment must equal/);
    assert.equal(db.row(), null);
  });
}

test("discounted advances match the actual first months for SF, SME and Individual", async () => {
  for (const segment of ["seafarer", "sme", "individual"] as const) {
    const values = { ...input, segment, dueDay: 15, originationDiscounts: [{ installmentNo: 1, percent: 50 }] };
    const baseline = await persistComputation(database(segment, 0.02, 0.02).client, values);
    const advance = monthlyAdvancePayment({
      terms: baseline.computation.terms, advanceMonths: 2,
      principal: baseline.computation.principal,
      grossTotalInterest: baseline.computation.grossTotalInterest,
      originationDiscounts: values.originationDiscounts,
    });
    const saved = await persistComputation(database(segment, 0.02, 0.02).client, {
      ...values, otherDeductions: { advanceMonths: 2, advancePayment: advance },
    });
    assert.equal(saved.computation.otherDeductions.advancePayment, advance);
  }
});

test("validated counteroffer persistence uses the RPC without deactivating or inserting separately", async () => {
  const db = database("sme", 0.02, 0.02);
  let rpcCalls = 0;
  const client = Object.assign(db.client, {
    rpc(name: string, args: { p_computation: Record<string, unknown> }) {
      rpcCalls++;
      assert.equal(name, "submit_csa_counteroffer");
      return { single: async () => ({ data: { ...args.p_computation, id: "counteroffer" }, error: null }) };
    },
  });
  const fetchMock = globalThis.fetch as typeof fetch & { mock: { callCount(): number } };
  const before = fetchMock.mock.callCount();
  const saved = await persistComputation(client, { ...input, counterofferFromStatus: "approved" });
  assert.equal(saved.computation.id, "counteroffer");
  assert.equal(rpcCalls, 1);
  assert.equal(db.row(), null);
  assert.equal(fetchMock.mock.callCount(), before);
});
