import {
  fromCentavos,
  halfUp,
  rateOf,
  sumHalfUp,
  toCentavos,
} from "./money";
import type {
  InputMode,
  OtherDeductions,
  PfComponents,
  SfComputeInput,
  SfComputeResult,
} from "./types";

const PROCESSING_NUM = 6;
const PROCESSING_DEN = 100;
const DOC_STAMP_NUM = 75;
const DOC_STAMP_DEN = 10_000;
const NOTARY_NUM = 1;
const NOTARY_DEN = 1_000;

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

function otherDeductionsTotal(other: Required<OtherDeductions>): number {
  return sumHalfUp(
    effectiveOtherLoanAmount(other),
    effectiveOffsetAmount(other),
    other.advancePayment,
    other.previousLoanBalance,
    other.accountOpening,
  );
}

function pfRateParts(pfRate: number): { num: number; den: number } {
  const den = 10_000;
  const num = Math.round(pfRate * den);
  return { num, den };
}

/** Round a fractional centavo amount HALF-UP. The epsilon absorbs binary
 * float noise so an exact .5 centavo (e.g. 928302.5) rounds up like Excel. */
function halfUpCentavos(value: number): number {
  return Math.floor(value + 0.5 + 1e-6);
}

/**
 * Admin cost the way the client SF workbook derives it (SEAMAN (offset) F9 =
 * G14 - F15 - F13 - F11): the rounded PF total minus the UNROUNDED processing,
 * documentary stamp and notary amounts, rounded once at the end. Subtracting
 * already-rounded parts (the old approach) drifted a centavo on some rows.
 * `stampDays` is the documentary-stamp term in days, capped at 365 (365 = the
 * full-year 0.75% rate).
 */
export function computeSfAdminCents(
  principalC: number,
  pfTotalC: number,
  stampDays = 365,
): number {
  const days = Math.min(Math.max(stampDays, 0), 365);
  return halfUpCentavos(
    pfTotalC -
      (principalC * PROCESSING_NUM) / PROCESSING_DEN -
      (principalC * DOC_STAMP_NUM * days) / (DOC_STAMP_DEN * 365) -
      (principalC * NOTARY_NUM) / NOTARY_DEN,
  );
}

/** PF bundle line items per SF spec §5 — admin is residual. */
export function computePfComponents(
  principal: number,
  pfRate: number,
): PfComponents {
  const pC = toCentavos(principal);
  const { num: pfNum, den: pfDen } = pfRateParts(pfRate);
  const pfTotalC = rateOf(pC, pfNum, pfDen + pfNum);
  const processingC = rateOf(pC, PROCESSING_NUM, PROCESSING_DEN);
  const docStampC = rateOf(pC, DOC_STAMP_NUM, DOC_STAMP_DEN);
  const notaryC = rateOf(pC, NOTARY_NUM, NOTARY_DEN);
  const adminC = computeSfAdminCents(pC, pfTotalC);
  // The workbook totals the bundle as the rounded PF total (F18 sums the
  // unrounded parts, which add back to exactly this), not the sum of the
  // separately rounded line items.
  const pfBundleC = pfTotalC;

  return {
    pfTotal: fromCentavos(pfTotalC),
    processingFee: fromCentavos(processingC),
    docStamp: fromCentavos(docStampC),
    notaryFee: fromCentavos(notaryC),
    adminCost: fromCentavos(adminC),
    pfBundle: fromCentavos(pfBundleC),
  };
}

function computeFromPrincipal(
  principal: number,
  input: Required<
    Pick<
      SfComputeInput,
      | "inputMode"
      | "terms"
      | "addonMonths"
      | "pfRate"
      | "interestRate"
      | "securityFeeRate"
    >
  > & { inputAmount: number; other: Required<OtherDeductions> },
): SfComputeResult {
  const pf = computePfComponents(principal, input.pfRate);
  const pC = toCentavos(principal);
  const { num: secNum, den: secDen } = pfRateParts(input.securityFeeRate);
  const securityC = rateOf(pC, secNum, secDen);
  const otherTotal = otherDeductionsTotal(input.other);
  const otherC = toCentavos(otherTotal);
  const pfBundleC = toCentavos(pf.pfBundle);
  // Workbook F18 = SUM of unrounded deductions, rounded once: the security
  // fee is not rounded to a centavo before it is added to the total.
  const totalDeductionsC = halfUpCentavos(
    pfBundleC + (pC * secNum) / secDen + otherC,
  );
  const netReleased = fromCentavos(pC - totalDeductionsC);

  const { num: intNum, den: intDen } = pfRateParts(input.interestRate);
  const periods = input.terms + input.addonMonths;
  // Workbook: in "Net less security" mode the principal is the desired amount
  // x (1 + PF rate), kept UNROUNDED behind the scenes (only displayed to the
  // centavo), and interest / total loan / monthly are computed from that exact
  // figure. With a sub-centavo principal that can differ by a centavo from
  // computing off the rounded principal, so carry the exact principal here.
  // Only "Net less security" has a closed-form exact principal. Net Desired is
  // solved iteratively by the workbook and its unrounded principal is not
  // reproducible from the displayed figures, so that mode keeps the rounded one.
  let exactPrincipalC = pC;
  if (input.inputMode === "NET_LESS_SECURITY") {
    const { num: pfNum, den: pfDen } = pfRateParts(input.pfRate);
    const candidate = (toCentavos(input.inputAmount) * (pfDen + pfNum)) / pfDen;
    if (Math.abs(candidate - pC) <= 1) exactPrincipalC = candidate;
  }
  const exactInterestC = (exactPrincipalC * periods * intNum) / intDen;
  const interestC = halfUpCentavos(exactInterestC);
  const totalLoanC =
    exactPrincipalC === pC
      ? pC + interestC
      : halfUpCentavos(exactPrincipalC + exactInterestC);
  const monthlyC = halfUpCentavos(
    (exactPrincipalC === pC ? totalLoanC : exactPrincipalC + exactInterestC) /
      input.terms,
  );

  return {
    inputMode: input.inputMode,
    inputAmount: input.inputAmount,
    terms: input.terms,
    addonMonths: input.addonMonths,
    pfRate: input.pfRate,
    interestRate: input.interestRate,
    securityFeeRate: input.securityFeeRate,
    otherDeductions: input.other,
    otherDeductionsTotal: otherTotal,
    principal: fromCentavos(pC),
    ...pf,
    securityFee: fromCentavos(securityC),
    totalDeductions: fromCentavos(totalDeductionsC),
    netReleased,
    totalInterest: fromCentavos(interestC),
    totalLoan: fromCentavos(totalLoanC),
    monthlyAmortization: fromCentavos(monthlyC),
  };
}

function solvePrincipal(
  inputMode: InputMode,
  amount: number,
  pfRate: number,
  securityFeeRate: number,
  otherTotal: number,
): number {
  if (inputMode === "PRINCIPAL") {
    return amount;
  }

  const targetC = toCentavos(amount);
  const otherC = toCentavos(otherTotal);
  const { num: secNum, den: secDen } = pfRateParts(securityFeeRate);

  let lo = targetC;
  let hi = targetC * 3;

  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    const P = fromCentavos(mid);
    const { pfBundle } = computePfComponents(P, pfRate);
    const pfBundleC = toCentavos(pfBundle);

    if (inputMode === "NET_SARADO") {
      const netC =
        mid -
        halfUpCentavos(pfBundleC + (mid * secNum) / secDen + otherC);
      if (netC > targetC) {
        hi = mid - 1;
      } else {
        lo = mid;
      }
    } else {
      // Net less security is the workbook's "Loan Desired": other deductions
      // come out of the proceeds and never raise the principal.
      const grossC = mid - pfBundleC;
      if (grossC > targetC) {
        hi = mid - 1;
      } else {
        lo = mid;
      }
    }
  }

  return fromCentavos(lo);
}

/**
 * SF computation engine — implements LoanStar_SF_Computation_Specification.
 * HALF-UP at each labeled step; centavo integers internally (G3).
 */
export function computeSfLoan(input: SfComputeInput): SfComputeResult {
  const addonMonths = input.addonMonths ?? 2;

  const other = normalizeOtherDeductions(input.otherDeductions);
  const otherTotal = otherDeductionsTotal(other);
  const principal = solvePrincipal(
    input.inputMode,
    input.amount,
    input.pfRate,
    input.securityFeeRate,
    otherTotal,
  );

  return computeFromPrincipal(principal, {
    inputMode: input.inputMode,
    inputAmount: input.amount,
    terms: input.terms,
    addonMonths,
    pfRate: input.pfRate,
    interestRate: input.interestRate,
    securityFeeRate: input.securityFeeRate,
    other,
  });
}
