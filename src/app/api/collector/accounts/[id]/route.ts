import { handleApiError, jsonOk } from "@/lib/api/handler";
import { summarizeUnpostedForAccount } from "@/lib/ar/duplicate-dcr";
import { getAccountEffectiveBalance } from "@/lib/ar/effective-balance";
import {
  fetchAccountBouncedItems,
  fetchAccountPostings,
} from "@/lib/collection/account-postings";
import { COLLECTOR_QUEUE_ACCOUNT_STATUS } from "@/lib/collector/queue";
import { AMORTIZATION_SCHEDULE_LEDGER_COLUMNS } from "@/lib/ledger/build-account-ledger-rows";
import { listMoveOfPaymentCandidates } from "@/lib/ar/move-of-payment";
import {
  ForbiddenError,
  requireModulePermission,
} from "@/lib/permissions/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

type RouteParams = { params: Promise<{ id: string }> };

async function fetchPdcChecks(scope: {
  releaseFileId: string | null;
  loanApplicationId: string | null;
}) {
  const admin = createServiceClient();
  let releaseFileId = scope.releaseFileId;
  if (!releaseFileId && scope.loanApplicationId) {
    const { data: releaseFile } = await admin
      .from("release_files")
      .select("id")
      .eq("loan_application_id", scope.loanApplicationId)
      .maybeSingle();
    releaseFileId = (releaseFile?.id as string | null) ?? null;
  }
  if (!releaseFileId) return [];

  const { data } = await admin
    .from("pdc_checks")
    .select("sort_order, check_number, status")
    .eq("release_file_id", releaseFileId)
    .order("sort_order", { ascending: true });
  return data ?? [];
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const user = await requireModulePermission("collection", "view");
    const { id } = await params;
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("masterlist")
      .select(
        `
        id,
        borrower_id,
        borrower_name,
        borrower_no,
        loan_account_no,
        loan_application_id,
        release_file_id,
        release_date,
        first_payment_date,
        segment,
        outstanding_balance,
        account_status,
        total_loan,
        remedial_flag,
        move_of_payment_used_at,
        assignments!inner (
          collector_user_id,
          remedial_user_id
        ),
        amortization_schedules (
          ${AMORTIZATION_SCHEDULE_LEDGER_COLUMNS}
        )
      `,
      )
      .eq("id", id)
      .eq("assignments.collector_user_id", user.id)
      .is("assignments.remedial_user_id", null)
      .eq("remedial_flag", false)
      .eq("account_status", COLLECTOR_QUEUE_ACCOUNT_STATUS)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) throw new ForbiddenError("Account not found");

    const { data: payments, error: paymentError } = await supabase
      .from("payments")
      .select(
        "id, reference_no, payment_date, amount, status, channel, notes, created_at, move_of_payment_batch_id",
      )
      .eq("masterlist_id", id)
      .order("payment_date", { ascending: true });
    if (paymentError) throw new Error(paymentError.message);

    const pdcChecks = await fetchPdcChecks({
      releaseFileId: (data.release_file_id as string | null) ?? null,
      loanApplicationId: (data.loan_application_id as string | null) ?? null,
    });
    const postings = await fetchAccountPostings(id);
    const bouncedItems = await fetchAccountBouncedItems(id);
    // Move of Payment (Phase 5, see
    // docs/revision-plans/feature-move-of-payment-implementation-plan.md,
    // extended with manual installment selection) — read-only eligibility +
    // per-installment surcharge list, same source of truth applyMoveOfPayment
    // itself uses, so the picker/preview can never disagree with what
    // actually happens on submit. Uses the service client, same as
    // fetchPdcChecks above — Collector's own RLS session has no read access
    // to `computations` at all (confirmed via pg_policy), so
    // listMoveOfPaymentCandidates would otherwise fail to find it.
    const admin = createServiceClient();
    const moveOfPayment = await listMoveOfPaymentCandidates(admin, id);
    // Task 4b — the "effective" balance (posted minus everything already
    // recorded but not yet posted). Additive only; `outstandingBalance`
    // below is untouched and stays the authoritative posted figure. See
    // docs/revision-plans/task-04b-effective-balance-plan.md.
    const effectiveBalance = await getAccountEffectiveBalance(admin, id);
    const scheduleRows = (
      Array.isArray(data.amortization_schedules)
        ? data.amortization_schedules
        : data.amortization_schedules
          ? [data.amortization_schedules]
          : []
    ) as Array<Record<string, unknown>>;

    return jsonOk({
      account: {
        id: data.id as string,
        borrowerName: data.borrower_name as string,
        borrowerNo: (data.borrower_no as string | null) ?? null,
        borrowerId: (data.borrower_id as string | null) ?? null,
        loanAccountNo: (data.loan_account_no as string | null) ?? null,
        releaseDate: (data.release_date as string | null) ?? null,
        firstPaymentDate: (data.first_payment_date as string | null) ?? null,
        segment:
          data.segment === "sme" || data.segment === "individual"
            ? data.segment
            : "seafarer",
        outstandingBalance: Number(data.outstanding_balance ?? 0),
        accountStatus: String(data.account_status ?? "active"),
        totalLoan: Number(data.total_loan ?? 0),
        // Move of Payment (Phase 7, see
        // docs/revision-plans/feature-move-of-payment-implementation-plan.md)
        // — read-only surfacing of the already-written column, no new logic.
        moveOfPaymentUsedAt: (data.move_of_payment_used_at as string | null) ?? null,
      },
      schedules: scheduleRows
        .map((row) => ({
          id: row.id as string,
          installmentNo: Number(row.installment_no ?? 0),
          dueDate: String(row.due_date ?? ""),
          amountDue: Number(row.amount_due ?? 0),
          amountPaid: Number(row.amount_paid ?? 0),
          advancePaidAmount: Number(row.advance_paid_amount ?? 0),
          penaltyAmount: Number(row.penalty_amount ?? 0),
          discountAmount: Number(row.discount_amount ?? 0),
          status: String(row.status ?? "pending"),
          paidAt: (row.paid_at as string | null) ?? null,
          movedAt: (row.moved_at as string | null) ?? null,
          moveSurchargeAmount:
            row.move_surcharge_amount != null
              ? Number(row.move_surcharge_amount)
              : null,
          moveOfPaymentBatchId:
            (row.move_of_payment_batch_id as string | null) ?? null,
          deferredFromMoveOfPaymentBatchId:
            (row.deferred_from_move_of_payment_batch_id as string | null) ?? null,
        }))
        .sort((a, b) => a.installmentNo - b.installmentNo),
      payments: payments ?? [],
      // Task 4 — recorded-but-unposted payments on this account, so the
      // record-payment screen can warn before a second payment is entered.
      // Informational only (no block). `payments.status` alone is
      // authoritative for "posted" (set by the post_single_dcr_item RPC).
      unpostedOnAccount: summarizeUnpostedForAccount(
        (payments ?? []) as Array<{
          amount: number | string | null;
          status: string;
          reference_no?: string | null;
        }>,
      ),
      postings,
      pdcChecks,
      bouncedItems,
      moveOfPayment,
      effectiveBalance: {
        postedTotal: effectiveBalance.postedTotal,
        effectiveTotal: effectiveBalance.effectiveTotal,
        pendingAllocatedTotal: effectiveBalance.pendingAllocatedTotal,
        pendingUnallocatedTotal: effectiveBalance.pendingUnallocatedTotal,
        perInstallment: effectiveBalance.perInstallment,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
