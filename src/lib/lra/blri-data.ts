import type { SupabaseClient } from "@supabase/supabase-js";

import { getActiveComputation } from "@/lib/csa/computation";
import { buildDeductionBreakdownRows } from "@/lib/computation/deduction-breakdown";
import { addScheduleMonths, computeFirstPaymentDate, formatDateLocal } from "@/lib/computation/release-date";
import { halfUp } from "@/lib/computation/money";
import type { BorrowerRow } from "@/lib/borrowers/types";
import { mapBorrowerRow } from "@/lib/borrowers/types";

export type BlriParticular = {
  label: string;
  amount: number;
  accountCode: string;
};

export type BlriPdcRow = {
  checkNumber: string | null;
  checkDate: string;
  amount: number;
  bankName: string;
};

export type BlriData = {
  loanAccountNo: string;
  borrowerName: string;
  principal: number;
  totalInterest: number;
  totalLoan: number;
  monthlyAmortization: number;
  terms: number;
  firstPaymentDate: string;
  /** Day-of-month of the first (and every recurring) installment, e.g. "3rd", "10th". */
  installmentDayOrdinal: string;
  particulars: BlriParticular[];
  pdcSchedule: BlriPdcRow[];
};

const ACCOUNT_CODES = {
  advancePayment: "5003015",
  loansReceivable: "1100001",
  processingFee: "5003010",
  securityFee: "2100002",
  documentation: "5003011",
  adminCost: "5003012",
  docStamp: "5003014",
  cash: "1100110",
  bank: "1100115",
} as const;

function formatDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}

/** Day-of-month in ordinal form, e.g. 1 → "1st", 3 → "3rd", 22 → "22nd". */
function ordinalDay(day: number): string {
  const rem100 = day % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${day}th`;
  const rem10 = day % 10;
  const suffix = rem10 === 1 ? "st" : rem10 === 2 ? "nd" : rem10 === 3 ? "rd" : "th";
  return `${day}${suffix}`;
}

export function buildBlriData(input: {
  segment?: string | null;
  applicationNo: string | null;
  borrower: ReturnType<typeof mapBorrowerRow>;
  computation: NonNullable<Awaited<ReturnType<typeof getActiveComputation>>>;
  pdcChecks?: Array<{
    checkNumber: string | null;
    checkDate: string;
    amount: number;
    bankName: string;
  }>;
}): BlriData {
  const releaseDate = input.computation.releaseDate
    ? new Date(input.computation.releaseDate)
    : new Date();
  // Persisted dates already include the segment's scheduling rules. Reusing
  // them keeps printed dates aligned with PDC encoding and Accounting's ledger.
  const firstPayment = input.computation.firstPaymentDate
    ? new Date(`${input.computation.firstPaymentDate}T00:00:00`)
    : computeFirstPaymentDate(
        releaseDate,
        input.computation.addonMonths,
        input.computation.dueDay ?? 10,
      );

  const lineByKey = Object.fromEntries(
    input.computation.lineItems.map((item) => [item.key, item.amount]),
  );

  const particulars: BlriParticular[] = [
    {
      label: "Processing Fee",
      amount: lineByKey.processing_fee ?? input.computation.processingFee ?? 0,
      accountCode: ACCOUNT_CODES.processingFee,
    },
    {
      label: "Admin Cost",
      amount: lineByKey.admin_cost ?? 0,
      accountCode: ACCOUNT_CODES.adminCost,
    },
    {
      label: "Doc Stamp",
      amount: lineByKey.doc_stamp ?? 0,
      accountCode: ACCOUNT_CODES.docStamp,
    },
    {
      label: "Security Fee",
      amount: lineByKey.security_fee ?? 0,
      accountCode: ACCOUNT_CODES.securityFee,
    },
  ];

  // Audit fix (Calculator SME.xlsm is the source of truth — its BLRI/CV/
  // CashVoucher tabs always itemise Notary Fee + Chattel Mortgage Fee +
  // per-entry "Other Deductions" alongside the 4 fees above). These are real,
  // already-computed `computations` columns that never reached the printed
  // particulars table before this fix — only displayed when non-zero, same
  // convention `buildDeductionBreakdownRows` already uses in production.
  const notaryFeeAmount = lineByKey.notary_fee ?? input.computation.notaryFee ?? 0;
  if (notaryFeeAmount > 0) {
    particulars.push({
      label: "Notary Fee",
      amount: notaryFeeAmount,
      accountCode: ACCOUNT_CODES.documentation,
    });
  }

  // No GL account code has been assigned anywhere in the codebase for Chattel
  // Mortgage Fee or the Other-Deductions line types (Other Loan / Offset /
  // Advance Payment / Previous Loan Balance / Account Opening) — left blank
  // rather than invented. Accounting should supply the real codes.
  if (input.computation.chattelFee) {
    particulars.push({
      label: "Chattel Mortgage Fee",
      amount: input.computation.chattelFee,
      accountCode: "",
    });
  }
  for (const row of buildDeductionBreakdownRows(input.computation.otherDeductions)) {
    particulars.push({
      label: row.label,
      amount: row.amount,
      // Client's Check/Cash Voucher code for this line (SF and SME workbooks).
      accountCode: row.label === "Advance Payment" ? ACCOUNT_CODES.advancePayment : "",
    });
  }

  let pdcSchedule: BlriPdcRow[];

  if (input.pdcChecks && input.pdcChecks.length > 0) {
    pdcSchedule = input.pdcChecks.map((row) => ({
      checkNumber: row.checkNumber,
      checkDate: row.checkDate,
      amount: row.amount,
      bankName: row.bankName,
    }));
  } else {
    // Gross (pre-discount) monthly amortization — mirrors the same basis
    // `initializeArAccount` (ar/masterlist.ts) and `savePdcChecks`
    // (lra/release-service.ts) use, so this pre-PDC-encoding preview never
    // shows a net-of-discount amount that later disagrees with the real
    // billed row. See docs/ledger-balance-consistency-fix-implementation-plan.md
    // Phase 1 (F10).
    const grossTotalInterest = input.computation.grossTotalInterest;
    const grossTotalLoan = halfUp(input.computation.principal + grossTotalInterest);
    const grossMonthlyAmortization = halfUp(grossTotalLoan / input.computation.terms);

    pdcSchedule = [];
    for (let i = 0; i < input.computation.terms; i += 1) {
      // addCalendarMonths clamps to the target month's real last day —
      // the old cursor-based loop overflowed past month-end (e.g. the 30th
      // rolling into March instead of clamping to Feb 28). See
      // docs/date-schedule-overflow-bug-fix-plan.md.
      pdcSchedule.push({
        checkNumber: null,
        checkDate: formatDate(new Date(`${addScheduleMonths(formatDateLocal(firstPayment), i, input.computation.dueDay, input.segment)}T00:00:00`)),
        amount: grossMonthlyAmortization,
        bankName: "",
      });
    }
  }

  return {
    loanAccountNo: input.applicationNo ?? "PENDING",
    borrowerName: `${input.borrower.firstName} ${input.borrower.lastName}`.trim(),
    principal: input.computation.principal,
    totalInterest: input.computation.totalInterest ?? 0,
    totalLoan: input.computation.totalLoan,
    monthlyAmortization: input.computation.monthlyAmortization,
    terms: input.computation.terms,
    firstPaymentDate: formatDate(firstPayment),
    installmentDayOrdinal: ordinalDay(
      input.segment === "seafarer" && input.computation.dueDay != null && input.computation.dueDay >= 29
        && firstPayment.getDate() === Math.min(input.computation.dueDay, new Date(firstPayment.getFullYear(), firstPayment.getMonth() + 1, 0).getDate())
        ? input.computation.dueDay : firstPayment.getDate(),
    ),
    particulars,
    pdcSchedule,
  };
}

export async function loadBlriContext(
  supabase: SupabaseClient,
  applicationId: string,
  releaseFileId?: string,
) {
  const { data: app, error: appError } = await supabase
    .from("loan_applications")
    .select("application_no, segment, borrowers (*)")
    .eq("id", applicationId)
    .single();

  if (appError || !app) {
    throw new Error("Application not found");
  }

  const borrowerRaw = app.borrowers;
  const borrowerRow = (
    Array.isArray(borrowerRaw) ? borrowerRaw[0] : borrowerRaw
  ) as BorrowerRow;

  const computation = await getActiveComputation(supabase, applicationId);
  if (!computation) {
    throw new Error("Computation not found");
  }

  let pdcChecks: BlriPdcRow[] | undefined;
  if (releaseFileId) {
    const { data: rows } = await supabase
      .from("pdc_checks")
      .select("check_number, check_date, amount, bank_name")
      .eq("release_file_id", releaseFileId)
      .order("sort_order");

    if (rows && rows.length > 0) {
      pdcChecks = rows.map((r) => ({
        checkNumber: r.check_number as string | null,
        checkDate: r.check_date as string,
        amount: Number(r.amount),
        bankName: r.bank_name as string,
      }));
    }
  }

  return buildBlriData({
    segment: app.segment === "sme" || app.segment === "individual" ? app.segment : "seafarer",
    applicationNo: app.application_no as string | null,
    borrower: mapBorrowerRow(borrowerRow),
    computation,
    pdcChecks,
  });
}
