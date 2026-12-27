import { fromCentavos, rateOf, sumHalfUp, toCentavos } from "./money";
import type { OtherDeductions } from "./types";

/** Doc stamp = ₱1.50 per ₱200 of principal = 0.75%. */
const DOC_STAMP_NUM = 75;
const DOC_STAMP_DEN = 10_000;
/** SME notary = 0.09% (SF uses 0.1%). */
const NOTARY_NUM = 9;
const NOTARY_DEN = 10_000;

export type SmeComputeInput = {
  /** Amount in Loan Desired mode (extraction §4). */
  loanDesired: number;
  terms: number;
  /** Workbook default observed: 0. */
  addonMonths?: number;
  pfRate: number;
  interestRate: number;
  /** Outside the PF bundle: loan_desired × admin_rate. */
  adminRate: number;
  /**
   * Per-account flag (`With DS & Notary` / `No DS & Notary`).
   * When false, doc stamp and notary are 0 and processing fee = full PF bundle.
   */
  withDsAndNotary?: boolean;
  /**
   * Workbook `ProrateDS` toggle. Default off (full-year DS).
   * Day-proration not implemented until a product needs it.
   */
  prorateDocStamp?: boolean;
  /** Chattel mortgage rate; unused in typical SME path (default 0). */
  chattelRate?: number;
  otherDeductions?: OtherDeductions;
};

export type SmeComputeResult = {
  loanDesired: number;
  terms: number;
  addonMonths: number;
  pfRate: number;
  interestRate: number;
  adminRate: number;
  withDsAndNotary: boolean;
  otherDeductions: Required<OtherDeductions>;
  otherDeductionsTotal: number;
  /** loan_desired × pf_rate */
  pfBundle: number;
  processingFee: number;
  docStamp: number;
  notaryFee: number;
  adminCost: number;
  /** Unused in SME flow — always 0. */
  securityFee: number;
  chattelFee: number;
  principal: number;
  totalDeductions: number;
  netReleased: number;
  totalInterest: number;
  totalLoan: number;
  monthlyAmortization: number;
};

function normalizeOtherDeductions(
  other?: OtherDeductions,
): Required<OtherDeductions> {
  return {
    otherLoan: other?.otherLoan ?? 0,
    otherLoanAccountNo: other?.otherLoanAccountNo ?? null,
    offset: other?.offset ?? 0,
    offsetAccountNo: other?.offsetAccountNo ?? null,
    offsetMonths: other?.offsetMonths ?? null,
    otherLoans: other?.otherLoans ?? [],
    offsets: other?.offsets ?? [],
    advancePayment: other?.advancePayment ?? 0,
    advanceMonths: other?.advanceMonths ?? 0,
    previousLoanBalance: other?.previousLoanBalance ?? 0,
    accountOpening: other?.accountOpening ?? 0,
  };
}

/** Prefers the multi-loan array when populated; falls back to the legacy
 * singular scalar so computations stored before multi-loan support total
 * identically to before. Never sums both — that would double-count. */
function effectiveOtherLoanAmount(other: Required<OtherDeductions>): number {
  return other.otherLoans.length > 0
    ? sumHalfUp(...other.otherLoans.map((e) => e.amount))
    : other.otherLoan;
}

function effectiveOffsetAmount(other: Required<OtherDeductions>): number {
  return other.offsets.length > 0
    ? sumHalfUp(...other.offsets.map((e) => e.amount))
    : other.offset;
}

function rateParts(rate: number): { num: number; den: number } {
  const den = 10_000;
  const num = Math.round(rate * den);
  return { num, den };
}

/** HALF-UP to a whole centavo; the epsilon absorbs binary float noise. */
function halfUpCentavos(value: number): number {
  return Math.floor(value + 0.5 + 1e-6);
}

/**
 * SME computation engine — Loan Desired mode from Calculator SME.xlsm (§4).
 * Centavos HALF-UP at each labeled step (same convention as `computeSfLoan`).
 * Do not reuse or modify `sf.ts` — residual fee logic is inverted.
 */
export function computeSmeLoan(input: SmeComputeInput): SmeComputeResult {
  const addonMonths = input.addonMonths ?? 0;
  if (addonMonths < 0) {
    throw new Error("addonMonths must be ≥ 0 for SME");
  }

  const withDsAndNotary = input.withDsAndNotary ?? true;
  const other = normalizeOtherDeductions(input.otherDeductions);
  const otherLines = sumHalfUp(
    effectiveOtherLoanAmount(other),
    effectiveOffsetAmount(other),
    other.advancePayment,
    other.previousLoanBalance,
    other.accountOpening,
  );

  const desiredC = toCentavos(input.loanDesired);
  const { num: pfNum, den: pfDen } = rateParts(input.pfRate);
  const pfBundleC = rateOf(desiredC, pfNum, pfDen);
  const principalC = desiredC + pfBundleC;

  // Interest: principal × monthly_rate × (terms + addon). Multiply in centavos
  // with the raw rate so repeating decimals (e.g. 1.666…%) stay accurate —
  // packing the rate into 1/10000 parts would distort rates like 1/60.
  // The workbook keeps the principal UNROUNDED (desired x (1 + PF rate)) and
  // only displays it to the centavo, so interest, total loan and monthly are
  // computed from the exact figure and rounded once (a rounded principal
  // drifted a centavo, e.g. M03 interest 642,857.14).
  const periods = input.terms + addonMonths;
  const exactPrincipalC = (desiredC * (pfDen + pfNum)) / pfDen;
  const exactInterestC = exactPrincipalC * input.interestRate * periods;
  const interestC = halfUpCentavos(exactInterestC);
  const totalLoanC = halfUpCentavos(exactPrincipalC + exactInterestC);
  const monthlyC = halfUpCentavos((exactPrincipalC + exactInterestC) / input.terms);

  const { num: adminNum, den: adminDen } = rateParts(input.adminRate);
  const adminC = rateOf(desiredC, adminNum, adminDen);

  // ProrateDS default OFF → full-year doc stamp (extraction §4.1).
  // Day-proration left unimplemented until credit policy needs it.
  void input.prorateDocStamp;
  let docStampC = 0;
  let notaryC = 0;
  if (withDsAndNotary) {
    docStampC = rateOf(principalC, DOC_STAMP_NUM, DOC_STAMP_DEN);
    notaryC = rateOf(principalC, NOTARY_NUM, NOTARY_DEN);
  }

  // Processing fee is the residual plug inside the PF bundle.
  // Workbook: bundle minus the UNROUNDED stamp and notary, rounded once.
  const processingC = withDsAndNotary
    ? halfUpCentavos(
        (desiredC * pfNum) / pfDen -
          (exactPrincipalC * DOC_STAMP_NUM) / DOC_STAMP_DEN -
          (exactPrincipalC * NOTARY_NUM) / NOTARY_DEN,
      )
    : pfBundleC;

  const { num: chattelNum, den: chattelDen } = rateParts(input.chattelRate ?? 0);
  const chattelC = rateOf(principalC, chattelNum, chattelDen);

  // Security fee label exists in the workbook but is unused in the SME flow.
  const securityC = 0;

  const otherC = toCentavos(otherLines);
  // Workbook totals the UNROUNDED parts (admin is already rounded in its own cell) and rounds once; the bundle (processing
  // + stamp + notary) adds back to the exact PF bundle.
  const totalDeductionsC = halfUpCentavos(
    adminC +
      otherC +
      (desiredC * pfNum) / pfDen +
      securityC +
      (exactPrincipalC * chattelNum) / chattelDen,
  );

  return {
    loanDesired: fromCentavos(desiredC),
    terms: input.terms,
    addonMonths,
    pfRate: input.pfRate,
    interestRate: input.interestRate,
    adminRate: input.adminRate,
    withDsAndNotary,
    otherDeductions: other,
    otherDeductionsTotal: otherLines,
    pfBundle: fromCentavos(pfBundleC),
    processingFee: fromCentavos(processingC),
    docStamp: fromCentavos(docStampC),
    notaryFee: fromCentavos(notaryC),
    adminCost: fromCentavos(adminC),
    securityFee: fromCentavos(securityC),
    chattelFee: fromCentavos(chattelC),
    principal: fromCentavos(principalC),
    totalDeductions: fromCentavos(totalDeductionsC),
    netReleased: fromCentavos(principalC - totalDeductionsC),
    totalInterest: fromCentavos(interestC),
    totalLoan: fromCentavos(totalLoanC),
    monthlyAmortization: fromCentavos(monthlyC),
  };
}
