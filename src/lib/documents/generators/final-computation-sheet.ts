import type { SupabaseClient } from "@supabase/supabase-js";

import { resolvePerformerNames } from "@/lib/ar/history";
import { mapBorrowerRow, type BorrowerRow } from "@/lib/borrowers/types";
import { mapComputationRow } from "@/lib/csa/computation";
import { buildDeductionBreakdownRows } from "@/lib/computation/deduction-breakdown";
import type { OtherDeductions } from "@/lib/computation/types";
import { seafarerBorrowerTypeLabel, type SeafarerBorrowerType } from "@/lib/computation/seafarer-borrower-type";
import { renderAndStore, type RenderedDocumentResult } from "@/lib/documents/render-store";
import { loadBlriContext } from "@/lib/lra/blri-data";
import { buildReleaseTemplateContext, looseDateSlash } from "@/lib/lra/template-context";

import { COMPANY_NAME, formatMoney, joinAddress } from "./shared";

/** The subset of computation figures the sheet compares. */
export type ComputationFigures = {
  principal: number;
  totalInterest: number;
  totalLoan: number;
  monthlyAmortization: number;
  netReleased: number;
  terms: number;
  interestRate: number;
};

type Row = { label: string; original: string; renegotiated: string };

export function buildBorrowerTypeRow(original: SeafarerBorrowerType | null | undefined, renegotiated?: SeafarerBorrowerType | null): Row {
  return {label:"Borrower Type",original:seafarerBorrowerTypeLabel(original),
    renegotiated:renegotiated === undefined ? "" : seafarerBorrowerTypeLabel(renegotiated)};
}

function pct(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`;
}

/**
 * "Disclosed to" line, upper case like the calculators print it. SF Calculator
 * (AX24): borrower and co-borrower. Calculator SME (AY24): the representative(s)
 * (falls back to the company when none is captured).
 */
export function buildDisclosedTo(input: {
  smeLayout: boolean;
  borrowerName: string;
  coBorrowerName: string;
  clientName: string;
  borrowerRepresentative: string;
}): string {
  const names = input.smeLayout
    ? [input.borrowerRepresentative.trim() || input.clientName.trim()]
    : [input.borrowerName.trim(), input.coBorrowerName.trim()];
  return names.filter(Boolean).join(" and ").toUpperCase();
}

/** Calculator "entry" cell (C3): RELOAN for the RELOAN loan types, otherwise FRESH. Blank without a loan type. */
export function loanEntryTypeFor(loanTypeName: string | null | undefined): string {
  const name = (loanTypeName ?? "").trim();
  if (!name) return "";
  return /^reloan\b/i.test(name) ? "RELOAN" : "FRESH";
}

/**
 * Header values the client's printed sheet shows that the release context does
 * not carry: "Loan Entry Type" (the calculator's print sheet shows its entry
 * cell: RELOAN for a reloan type, otherwise FRESH), the Co-Borrower name(s) from the application, the
 * long date ("November 13, 2026") and four-digit-year payment dates.
 */
export function buildSheetHeaderFields(input: {
  loanTypeName?: string | null;
  coBorrowers?: Array<{ fullName?: string | null }> | null;
  today: Date;
  firstPaymentDate?: string | null;
  paymentEnds?: string | null;
}): {
  loanEntryType: string;
  coBorrowerName: string;
  todayDate: string;
  firstPaymentDate: string;
  paymentEnds: string;
} {
  return {
    loanEntryType: loanEntryTypeFor(input.loanTypeName),
    coBorrowerName: (input.coBorrowers ?? [])
      .map((c) => (c?.fullName ?? "").trim())
      .filter(Boolean)
      .join("; "),
    todayDate: input.today.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    firstPaymentDate: looseDateSlash(input.firstPaymentDate),
    paymentEnds: looseDateSlash(input.paymentEnds),
  };
}

/**
 * Pure builder: pair each figure of the original vs renegotiated computations
 * into a template row. When there was no renegotiation, `renegotiated` is null
 * and its column is left blank.
 */
export function buildFinalComputationRows(
  original: ComputationFigures,
  renegotiated: ComputationFigures | null,
): Row[] {
  const row = (
    label: string,
    pick: (c: ComputationFigures) => string,
  ): Row => ({
    label,
    original: pick(original),
    renegotiated: renegotiated ? pick(renegotiated) : "",
  });

  return [
    row("Principal", (c) => formatMoney(c.principal)),
    row("Total Interest", (c) => formatMoney(c.totalInterest)),
    row("Total Loan", (c) => formatMoney(c.totalLoan)),
    row("Monthly Amortization", (c) => formatMoney(c.monthlyAmortization)),
    row("Net Released", (c) => formatMoney(c.netReleased)),
    row("Terms (months)", (c) => String(c.terms)),
    row("Interest Rate", (c) => pct(c.interestRate)),
  ];
}

/**
 * One row per deduction entry (e.g. "Other Loan (AN300002)"), paired the
 * same way `buildFinalComputationRows` pairs its fixed rows: original vs
 * renegotiated by label, blank renegotiated column when there was none.
 */
export function buildDeductionRows(
  originalDeductions: OtherDeductions | null | undefined,
  renegotiatedDeductions: OtherDeductions | null | undefined,
  hasRenegotiation: boolean,
): Row[] {
  const originalRows = buildDeductionBreakdownRows(originalDeductions);
  const renegotiatedRows = hasRenegotiation
    ? buildDeductionBreakdownRows(renegotiatedDeductions)
    : [];

  const labels = Array.from(
    new Set([
      ...originalRows.map((r) => r.label),
      ...renegotiatedRows.map((r) => r.label),
    ]),
  );

  return labels.map((label) => ({
    label,
    original: formatMoney(originalRows.find((r) => r.label === label)?.amount ?? 0),
    renegotiated: hasRenegotiation
      ? formatMoney(renegotiatedRows.find((r) => r.label === label)?.amount ?? 0)
      : "",
  }));
}

/**
 * Two figures the client's printed sheet shows that no other document has:
 * "Loan Desired" (the principal less Processing Fee, Notary, Admin and Doc
 * Stamp; 65,939.43 -> 61,055.03 on the client's sample; SME admin cost sits
 * outside the fee bundle, so it is not subtracted there) and the borrower type
 * line (SEAFARER / SME / INDIVIDUAL).
 */
export function buildFinalSheetFields(input: {
  principal: number;
  processingFee?: number | null;
  notaryFee?: number | null;
  adminCost?: number | null;
  docStamp?: number | null;
  segment: string;
}): { computationLoanDesired: string; borrowerSegmentLabel: string } {
  const cents = (v: number | null | undefined) => Math.round((v ?? 0) * 100);
  const desired =
    cents(input.principal) -
    cents(input.processingFee) -
    cents(input.notaryFee) -
    (input.segment === "seafarer" ? cents(input.adminCost) : 0) -
    cents(input.docStamp);
  return {
    computationLoanDesired: formatMoney(desired / 100),
    borrowerSegmentLabel: input.segment === "sme" ? "SME" : input.segment === "individual" ? "INDIVIDUAL" : "SEAFARER",
  };
}

function toFigures(c: ReturnType<typeof mapComputationRow>): ComputationFigures {
  return {
    principal: c.principal,
    totalInterest: c.totalInterest,
    totalLoan: c.totalLoan,
    monthlyAmortization: c.monthlyAmortization,
    netReleased: c.netReleased,
    terms: c.terms,
    interestRate: c.interestRate,
  };
}

/**
 * Generate the Final Computation Sheet for an application from its active
 * computation (the client's original single-column layout) and store it as a
 * rendered_documents row (module = release_lra). replaceUnsigned keeps one live
 * sheet per application.
 */
export async function loadFinalComputationSheetContext(
  supabase: SupabaseClient,
  applicationId: string,
): Promise<Record<string, unknown>> {

  const { data: rows, error } = await supabase
    .from("computations")
    .select("*")
    .eq("loan_application_id", applicationId)
    .order("version", { ascending: true });

  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) {
    throw new Error("No computation found for this application");
  }

  const activeRaw = rows.find((r) => r.is_active) ?? rows.at(-1)!;
  const active = mapComputationRow(activeRaw);

  const { data: app, error: appError } = await supabase
    .from("loan_applications")
    .select("application_no, segment, co_borrowers, borrowers (*)")
    .eq("id", applicationId)
    .single();
  if (appError || !app) throw new Error("Application not found");
  const isSeafarer = app.segment !== "sme" && app.segment !== "individual";

  const borrowerRaw = app.borrowers;
  const borrower = mapBorrowerRow(
    (Array.isArray(borrowerRaw) ? borrowerRaw[0] : borrowerRaw) as BorrowerRow,
  );

  // Audit fix: preparedBy/checkedBy/approvedBy were referenced by the template
  // but always sent blank. "Prepared by" / "Approved by" resolve from the
  // active (currently-certified) computation's real computed_by/signed_by
  // actors; no third "checked by" actor is tracked anywhere yet.
  const performerIds = [active.computedBy, active.signedBy].filter(
    (id): id is string => Boolean(id),
  );
  const performerNames = await resolvePerformerNames(supabase, performerIds);

  // The client's original single-column layout: every figure comes from the
  // loan's active computation (no original-vs-renegotiated comparison). The
  // flat keys are the same ones the release documents use, so a Word template
  // can bind them directly.
  const blri = await loadBlriContext(supabase, applicationId);
  const releaseContext = buildReleaseTemplateContext(
    blri,
    {
      netReleased: active.netReleased,
      releaseDate: active.releaseDate,
      addonMonths: active.addonMonths,
      interestRate: active.interestRate,
      loanTypeName: active.loanTypeName,
      seafarerBorrowerType: active.seafarerBorrowerType,
      paymentFrequency: active.paymentFrequency,
      processingFee: active.processingFee,
      securityFee: active.securityFee,
      docStamp: active.docStamp,
      adminCost: active.adminCost,
      notaryFee: active.notaryFee,
    },
    borrower,
    "without_pdc",
    { segment: (app.segment as "seafarer" | "sme" | "individual") ?? "seafarer", collateralType: "none" },
  );

  const rel = releaseContext as Record<string, unknown>;
  const headerFields = buildSheetHeaderFields({
    loanTypeName: active.loanTypeName,
    coBorrowers: Array.isArray(app.co_borrowers) ? (app.co_borrowers as Array<{ fullName?: string | null }>) : [],
    today: new Date(),
    firstPaymentDate: rel.firstPaymentDate as string | undefined,
    paymentEnds: rel.paymentEnds as string | undefined,
  });
  const borrowerFullName = [borrower.firstName, borrower.lastName].filter(Boolean).join(" ");

  const context = {
    ...releaseContext,
    ...buildFinalSheetFields({
      principal: active.principal,
      processingFee: active.processingFee,
      notaryFee: active.notaryFee,
      adminCost: active.adminCost,
      docStamp: active.docStamp,
      segment: app.segment as string,
    }),
    companyName: COMPANY_NAME,
    borrowerName: borrowerFullName,
    borrowerNo: borrower.borrowerNo,
    address: joinAddress(borrower.presentAddress),
    loanAccountNo: (app.application_no as string) ?? "",
    loanType: active.loanTypeName ?? "",
    seafarerBorrowerType: isSeafarer ? active.seafarerBorrowerType ?? "" : "",
    ...headerFields,
    // SME and Individual loans are computed on Calculator SME.xlsm, whose print
    // sheet differs from the SF one; the template carries both layouts.
    isSmeLayout: !isSeafarer,
    disclosedTo: buildDisclosedTo({
      smeLayout: !isSeafarer,
      borrowerName: borrowerFullName,
      coBorrowerName: headerFields.coBorrowerName,
      clientName: String(rel.clientName ?? ""),
      borrowerRepresentative: String(rel.borrowerRepresentative ?? ""),
    }),
    preparedBy: active.computedBy ? (performerNames.get(active.computedBy) ?? "") : "",
    checkedBy: "",
    approvedBy: active.signedBy ? (performerNames.get(active.signedBy) ?? "") : "",
    computationRows: [
      ...(isSeafarer ? [buildBorrowerTypeRow(active.seafarerBorrowerType)] : []),
      ...buildFinalComputationRows(toFigures(active), null),
      ...buildDeductionRows(active.otherDeductions, null, false),
    ],
  };

  return context;
}

export async function generateFinalComputationSheet(
  supabase: SupabaseClient,
  params: { applicationId: string; actorId: string },
): Promise<RenderedDocumentResult> {
  const { applicationId, actorId } = params;
  const context = await loadFinalComputationSheetContext(supabase, applicationId);

  return renderAndStore(supabase, {
    slug: "final_computation_sheet",
    module: "release_lra",
    applicationId,
    context,
    actorId,
    replaceUnsigned: true,
  });
}
