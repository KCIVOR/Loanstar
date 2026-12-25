import test from "node:test";
import assert from "node:assert/strict";
import { canCsaCounterOffer, submitCsaCounteroffer } from "../csa-counteroffer";

test("CSA may counter only approved terms the borrower has not signed", () => {
  for (const status of ["approved", "awaiting_confirmation", "negotiating_terms"]) {
    for (const negotiation of ["pending_disclosure", "awaiting_signature", "negotiating"]) {
      assert.equal(canCsaCounterOffer(status, negotiation), true);
    }
    for (const negotiation of ["signed", "unexpected", null]) {
      assert.equal(canCsaCounterOffer(status, negotiation), false);
    }
  }
  for (const status of ["submitted", "for_approval", "for_revision", "denied", "lra_pending", "released"]) {
    assert.equal(canCsaCounterOffer(status, "awaiting_signature"), false);
  }
});

test("counteroffer uses one transaction instead of separate workflow writes", async () => {
  const computation = { principal: 1000, terms: 6 };
  const client = { rpc(name: string, args: Record<string, unknown>) {
    assert.equal(name, "submit_csa_counteroffer");
    assert.deepEqual(args, { p_application_id: "app", p_actor_id: "actor", p_from_status: "approved", p_computation: computation });
    return { single: async () => ({ data: { ...computation, id: "new" }, error: null }) };
  } };
  const saved = await submitCsaCounteroffer(client as never, "app", "actor", "approved", computation);
  assert.equal(saved.id, "new");
});

test("database failure is reported without a separate fallback write", async () => {
  for (const code of ["P0001", "23514"]) {
    const client = { rpc: () => ({ single: async () => ({ data: null, error: { code, message: "save rejected" } }) }) };
    await assert.rejects(submitCsaCounteroffer(client as never, "app", "actor", "approved", {}), /save rejected/);
  }
});
