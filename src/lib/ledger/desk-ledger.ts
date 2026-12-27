import {
  buildAccountLedgerRows,
  checkNumbersByInstallmentNo,
  ledgerEntriesFromPostings,
  type AccountLedgerRow,
  type LedgerBouncedItem,
  type LedgerPdcCheck,
} from "./build-account-ledger-rows";

export type DeskLedgerSchedule = {
  id: string;
  installmentNo: number;
  dueDate: string;
  amountDue: number;
  amountPaid?: number;
  /** Part settled by an advance payment at release (Report 4). */
  advancePaidAmount?: number;
  paidAt?: string | null;
  penaltyAmount: number;
  /** Origination or early-settlement discount on this installment, if any. */
  discountAmount?: number;
  status: string;
  /** Move of Payment (see
   * docs/revision-plans/feature-move-of-payment-implementation-plan.md) —
   * without these, a moved installment renders as a plain pending row
   * instead of collapsing into the one-line "moved" summary row. */
  movedAt?: string | null;
  moveSurchargeAmount?: number | null;
  moveOfPaymentBatchId?: string | null;
  /** Fixes Plan Phase 4b — set on a Move of Payment extension row; used to
   * flag "replacement check needed" until one is recorded. */
  deferredFromMoveOfPaymentBatchId?: string | null;
};

export type DeskLedgerPosting = Parameters<
  typeof ledgerEntriesFromPostings
>[0][number];

export type BuildDeskLedgerInput = {
  totalLoan: number;
  schedules: DeskLedgerSchedule[];
  postings: DeskLedgerPosting[];
  pdcChecks: LedgerPdcCheck[];
  bouncedItems?: LedgerBouncedItem[];
};

/**
 * Collector and Remedial share the AR/borrower ledger shape: credits come from
 * `postings`, not raw payment rows, so each posted split lands on the
 * installment it settled instead of trailing the table as an unapplied credit.
 */
export function buildDeskLedgerRows({
  totalLoan,
  schedules,
  postings,
  pdcChecks,
  bouncedItems,
}: BuildDeskLedgerInput): AccountLedgerRow[] {
  const checkNoByInstallment = checkNumbersByInstallmentNo(
    pdcChecks,
    schedules.map((row) => ({
      installment_no: row.installmentNo,
      amount_due: Number(row.amountDue ?? 0),
    })),
  );
  const scheduleTotal = schedules.reduce(
    (sum, row) => sum + Number(row.amountDue ?? 0),
    0,
  );

  return buildAccountLedgerRows({
    openingDebit: totalLoan > 0 ? totalLoan : scheduleTotal,
    schedules: schedules.map((row) => ({
      id: row.id,
      dueDate: row.dueDate,
      target: Number(row.amountDue ?? 0),
      amountPaid: Number(row.amountPaid ?? 0),
      advancePaid: Number(row.advancePaidAmount ?? 0),
      advancePaidAt: row.paidAt ?? null,
      penalty: Number(row.penaltyAmount ?? 0),
      discount: Number(row.discountAmount ?? 0),
      installmentNo: row.installmentNo,
      checkNo: checkNoByInstallment.get(row.installmentNo) ?? null,
      status: row.status,
      movedAt: row.movedAt ?? null,
      moveSurchargeAmount: row.moveSurchargeAmount ?? null,
      moveOfPaymentBatchId: row.moveOfPaymentBatchId ?? null,
      deferredFromMoveOfPaymentBatchId:
        row.deferredFromMoveOfPaymentBatchId ?? null,
    })),
    payments: ledgerEntriesFromPostings(postings),
    bouncedItems,
  });
}
