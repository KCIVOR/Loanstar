// This module is also used by the CSA client page; keep imports server-free.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ValidationError } from "@/lib/api/errors";

const COUNTERABLE_STATUSES = ["approved", "awaiting_confirmation", "negotiating_terms"];
const COUNTERABLE_NEGOTIATIONS = ["pending_disclosure", "awaiting_signature", "negotiating"];

export function canCsaCounterOffer(applicationStatus: string, negotiationStatus: string | null | undefined): boolean {
  return COUNTERABLE_STATUSES.includes(applicationStatus) &&
    COUNTERABLE_NEGOTIATIONS.includes(negotiationStatus ?? "");
}

/** Commit the validated computation and workflow changes together.
 * Only a server service-role client can execute this database function. */
export async function submitCsaCounteroffer(
  admin: SupabaseClient,
  applicationId: string,
  actorId: string,
  fromStatus: string,
  computation: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data, error } = await admin.rpc("submit_csa_counteroffer", {
    p_application_id: applicationId,
    p_actor_id: actorId,
    p_from_status: fromStatus,
    p_computation: computation,
  }).single();
  if (error) {
    if (error.code === "P0001") throw new ValidationError(error.message);
    throw new Error(`Failed to save counteroffer: ${error.message}`);
  }
  if (!data) throw new Error("Counteroffer returned no computation");
  return data as Record<string, unknown>;
}
