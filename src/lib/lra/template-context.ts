import type { BusinessInfo } from "@/lib/borrowers/business-info";
import type { BorrowerProfile } from "@/lib/borrowers/types";

import type { BlriData } from "./blri-data";
import type { CollateralDocumentContext } from "./collateral-context";
import { formatMoney } from "@/lib/documents/format";
import type { ReleasePath } from "./constants";

/** Additive scope — omit or pass seafarer to keep Seafarer merge context unchanged. */
export type ReleaseTemplateScope = {
  segment?: "seafarer" | "sme" | "individual" | null;
  /** The application's collateral, when it has one — selects the mortgage wording. */
  collateralType?: string | null;
};

function smeBusinessSlots(businessInfo: BusinessInfo | undefined): {
  companyName: string;
  natureOfBusiness: string;
  businessAddress: string;
} {
  const biz = businessInfo ?? {};
  return {
    companyName: (biz.companyName ?? "").trim(),
    natureOfBusiness: (biz.natureOfBusiness ?? "").trim(),
    businessAddress: (biz.officeAddress ?? biz.companyAddress ?? "").trim(),
  };
}

export function bankAuthorizationAccounts(borrower: BorrowerProfile): Array<{
  bankNameAndBranch: string;
  accountType: string;
  accountNo: string;
}> {
  const listed = (borrower.businessInfo?.bankAccounts ?? [])
    .map((a) => ({
      bankNameAndBranch: [a.bankName, a.branch].map((s) => (s ?? "").trim()).filter(Boolean).join(" - "),
      accountType: (a.accountType ?? "").trim(),
      accountNo: (a.accountNo ?? "").trim(),
    }))
    .filter((a) => a.bankNameAndBranch || a.accountNo);
  if (listed.length > 0) return listed;
  const f = borrower.financial;
  if (!f?.bankName && !f?.accountNumber) return [];
  return [{
    bankNameAndBranch: (f.bankName ?? "").trim(),
    accountType: (f.accountType ?? "").trim(),
    accountNo: (f.accountNumber ?? "").trim(),
  }];
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const SCALES = ["", "Thousand", "Million", "Billion"];

function chunkToWords(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(TENS[Math.floor(n / 10)]);
    n %= 10;
  }
  if (n > 0) parts.push(ONES[n]);
  return parts.join(" ");
}

/** Non-negative integer in words, e.g. 121997 → "One Hundred Twenty One Thousand". */
function wholeToWords(whole: number): string {
  if (whole === 0) return "Zero";
  const groups: number[] = [];
  let remaining = whole;
  while (remaining > 0) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    if (groups[i] === 0) continue;
    words.push(`${chunkToWords(groups[i])}${SCALES[i] ? ` ${SCALES[i]}` : ""}`);
  }
  return words.join(" ");
}

/** Whole-peso amount in words, e.g. 90000 → "Ninety Thousand Pesos". */
export function pesosInWords(amount: number): string {
  const whole = Math.floor(Math.abs(amount));
  if (whole === 0) return "Zero Pesos";
  return `${wholeToWords(whole)} Pesos`;
}

/**
 * Peso amount in words including centavos, matching the LSLGC legal-document
 * house style: "One Hundred Fifteen Thousand ... Pesos & Fifty Seven Cents",
 * or just "... Pesos" when the amount is whole.
 */
export function pesosAndCentavosInWords(amount: number): string {
  const abs = Math.abs(amount);
  const whole = Math.floor(abs);
  const cents = Math.round((abs - whole) * 100);
  const base = `${wholeToWords(whole)} Pesos`;
  return cents > 0 ? `${base} & ${wholeToWords(cents)} Cents` : base;
}

/** Small count in the "Six (6)" house style. Returns "" for null/invalid. */
export function countInWords(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n) || n < 0) return "";
  const int = Math.floor(n);
  return `${wholeToWords(int)} (${int})`;
}

/**
 * Monthly interest rate in the LSLGC house style:
 * 0.025 → "Two and Fifty hundredths percent (2.50%)", 0.03 → "Three percent (3.00%)".
 */
export function pctInWords(rate: number | null | undefined): string {
  if (rate == null || !Number.isFinite(rate)) return "";
  const asPercent = rate * 100;
  const intPart = Math.floor(asPercent);
  const frac = Math.round((asPercent - intPart) * 100);
  const figure = `${asPercent.toFixed(2)}%`;
  const head = wholeToWords(intPart);
  return frac > 0
    ? `${head} and ${wholeToWords(frac)} hundredths percent (${figure})`
    : `${head} percent (${figure})`;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "YYYY-MM-DD" (the raw DB column shape) -> "MM/DD/YYYY". Empty input stays empty. */
function formatDateSlash(isoDate: string): string {
  const d = isoDate ? new Date(`${isoDate}T00:00:00`) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${mm}/${dd}/${d.getFullYear()}`;
}

/** "YYYY-MM-DD" -> "Month D, YYYY". Empty input stays empty. */
function formatDateLong(isoDate: string): string {
  const d = isoDate ? new Date(`${isoDate}T00:00:00`) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/**
 * Parse the two date shapes that reach this file — "MM/DD/YY" (what
 * `buildBlriData` formats) and "YYYY-MM-DD" (a raw `pdc_checks.check_date`).
 * Returns null for anything else so callers resolve to "".
 */
function parseLooseDate(value: string): Date | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(value.trim());
  if (!slash) return null;
  const year = slash[3].length === 2 ? 2000 + Number(slash[3]) : Number(slash[3]);
  return new Date(year, Number(slash[1]) - 1, Number(slash[2]));
}

/** Either date shape -> "Month D, YYYY". Unparseable input stays empty. */
export function looseDateLong(value: string | null | undefined): string {
  const d = value ? parseLooseDate(value) : null;
  return d ? `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : "";
}

/** Either date shape -> day-of-month ordinal ("5th", "20th"). Unparseable input stays empty. */
export function looseDayOrdinal(value: string | null | undefined): string {
  const d = value ? parseLooseDate(value) : null;
  if (!d) return "";
  const day = d.getDate();
  const rem100 = day % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${day}th`;
  const suffix = day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
  return `${day}${suffix}`;
}

/** Whole days from one date to another (either shape). Null when either is unparseable. */
function daysBetweenLoose(
  from: string | null | undefined,
  to: string | null | undefined,
): number | null {
  const a = from ? parseLooseDate(from) : null;
  const b = to ? parseLooseDate(to) : null;
  if (!a || !b) return null;
  return Math.max(Math.round((b.getTime() - a.getTime()) / 86_400_000), 0);
}

/** Either date shape -> "Month YYYY". Unparseable input stays empty. */
export function looseDateMonthYear(value: string | null | undefined): string {
  const d = value ? parseLooseDate(value) : null;
  return d ? `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` : "";
}

const FEE_LABELS = ["Processing Fee", "Admin Cost", "Doc Stamp", "Notary Fee", "Chattel Mortgage Fee"];

function loanInformationSlots(
  blri: BlriData,
  computation: ReleaseComputation,
): Record<string, string> {
  const months = blri.terms + Number(computation.addonMonths ?? 0);
  const interestOnTerms =
    months > 0 ? Math.round(((blri.totalInterest * blri.terms) / months) * 100) / 100 : 0;
  const sumWhere = (match: (label: string) => boolean) =>
    blri.particulars.reduce((sum, p) => (match(p.label) ? sum + p.amount : sum), 0);
  const blankIfZero = (value: number) => (value > 0 ? formatMoney(value) : "");
  const fees = sumWhere((label) => FEE_LABELS.includes(label));
  return {
    interestOnTerms: formatMoney(interestOnTerms),
    addonInterest: formatMoney(blri.totalInterest - interestOnTerms),
    processingAndOtherFeesRate:
      blri.principal > 0 ? `${((fees / blri.principal) * 100).toFixed(2)}%` : "",
    otherLoanDeduction: blankIfZero(sumWhere((l) => l.startsWith("Other Loan"))),
    accountOpeningDeduction: blankIfZero(sumWhere((l) => l === "Account Opening")),
    previousLoanDeduction: blankIfZero(
      sumWhere((l) => l.startsWith("Offset") || l === "Previous Loan Balance"),
    ),
    advancePaymentDeduction: blankIfZero(sumWhere((l) => l === "Advance Payment")),
    // Calculator SME.xlsm "SME" Loan Information block: AO19 = Processing
    // Fee / Principal Loan, AO20 = Admin Cost / Principal Loan (both "0.000%"),
    // BA20 = the chattel mortgage fee.
    processingFeeRate: percentOfPrincipal(computation.processingFee, blri.principal),
    adminCostRate: percentOfPrincipal(computation.adminCost, blri.principal),
    chattelMortgageFeeDeduction: blankIfZero(sumWhere((l) => l === "Chattel Mortgage Fee")),
  };
}

function percentOfPrincipal(amount: number | null | undefined, principal: number): string {
  return principal > 0 ? `${(((amount ?? 0) / principal) * 100).toFixed(3)}%` : "";
}

function joinAddress(a: BorrowerProfile["presentAddress"]): string {
  return [a.street, a.barangay, a.city, a.province, a.zipCode]
    .filter(Boolean)
    .join(", ");
}

export type ReleaseComputation = {
  seafarerBorrowerType?: import("@/lib/computation/seafarer-borrower-type").SeafarerBorrowerType | null;
  netReleased: number;
  releaseDate: string | null;
  addonMonths?: number | null;
  interestRate?: number | null;
  loanTypeName?: string | null;
  /** `computations.payment_frequency` — selects the schedule-specific loan agreement. */
  paymentFrequency?: string | null;
  processingFee?: number | null;
  securityFee?: number | null;
  docStamp?: number | null;
  adminCost?: number | null;
  notaryFee?: number | null;
  /**
   * Display names (already resolved from `computations.computed_by` /
   * `.signed_by` by the caller — this function stays synchronous/pure, so it
   * cannot itself look up a profile). Audit fix: `{{preparedBy}}`/
   * `{{approvedBy}}` were referenced by templates but never populated.
   * "Checked By" has no third actor tracked anywhere in the system yet —
   * stays a blank signature line, same convention as the notary Doc/Page/
   * Book No. fields below.
   */
  preparedByName?: string | null;
  approvedByName?: string | null;
};

function pct(rate: number | null | undefined): string {
  return rate == null ? "" : `${(rate * 100).toFixed(2)}%`;
}

function money(value: number | null | undefined): string {
  return value == null ? "" : formatMoney(value);
}

type AccountingEntry = {
  description: string;
  accountCode: string;
  debit: string;
  credit: string;
};

/**
 * Flatten the release data into the merge context consumed by document
 * templates (keys match `src/lib/documents/templates/fields.ts`). Path-aware:
 * `with_pdc` disburses by check (Bank account), `without_pdc` by cash.
 *
 * Fields the system does not yet capture (e.g. the disbursement check number)
 * resolve to empty strings — templates render them blank until that data is
 * plumbed, rather than blocking migration.
 */
export function buildReleaseTemplateContext(
  blri: BlriData,
  computation: ReleaseComputation,
  borrower: BorrowerProfile,
  releasePath: ReleasePath,
  scope?: ReleaseTemplateScope,
  /**
   * The application's CI-inspected vehicles/properties (see
   * collateral-context.ts), one row per collateral item. Omit to keep the
   * previous behavior (empty `[]`) — every existing call site stays
   * backward-compatible until it's updated to pass this.
   */
  collateral?: CollateralDocumentContext,
): Record<string, unknown> {
  const isCheck = releasePath === "with_pdc";
  const disbursementCode = isCheck ? "1100115" : "1100110";
  const disbursementLabel = isCheck ? "Bank" : "CASH";
  const isSme = scope?.segment === "sme";
  const isIndividual = scope?.segment === "individual";
  const sme = isSme ? smeBusinessSlots(borrower.businessInfo) : null;

  // Existing release templates bind manningAgency / principalShip — for SME,
  // fill those slots from business_info so published templates do not blank
  // (Phase 8.3: one template + segment-conditional merge values). Individual
  // has neither a business nor a manning agency/vessel — resolve both slots to
  // empty strings (the file's own established convention for uncaptured
  // fields) rather than guess placeholder content; Phase 10.3 needs the
  // client's confirmation of what, if anything, these slots should show for
  // a personal loan before this is filled in for real.
  const manningAgency = isSme
    ? (sme?.companyName ?? "")
    : isIndividual
      ? ""
      : (borrower.manningAgency?.name ?? "");
  const principalShip = isSme
    ? (sme?.natureOfBusiness || sme?.businessAddress || "")
    : isIndividual
      ? ""
      : (borrower.picWork?.vessel ?? "");
  const loanReceivableDescription = isSme
    ? "Loans Receivable - SME Loan"
    : isIndividual
      ? "Loans Receivable - Individual Loan"
      : "Loans Receivable - Seafarer Loan";

  const accountingEntries: AccountingEntry[] = [
    {
      description: loanReceivableDescription,
      accountCode: "1100001",
      debit: formatMoney(blri.principal),
      credit: "",
    },
    {
      description: disbursementLabel,
      accountCode: disbursementCode,
      debit: "",
      credit: formatMoney(computation.netReleased),
    },
    ...blri.particulars.map((p) => ({
      // The client's vouchers name this line "Account Receivable - Advance Payment".
      description: p.label === "Advance Payment" ? "Account Receivable - Advance Payment" : p.label,
      accountCode: p.accountCode,
      debit: "",
      credit: formatMoney(p.amount),
    })),
  ];

  // Loan Agreement payment-structure flags — not inferable from release data
  // yet, so they stay false until wired (see the `base` comment below). Kept
  // as locals so `isStandardSchedule` (used by the template's Clause 2/3 to
  // pick the plain-monthly text with a single condition, since nested
  // data-if/data-unless doesn't survive the editor round-trip — see
  // docs/revision-plans/document-fidelity-audit.md Phase 2) always follows
  // them correctly once they're wired, without a second fix to remember.
  const frequency = computation.paymentFrequency ?? "monthly";
  const isBiMonthly = frequency === "bi_monthly";
  const isPerDayInterest = frequency === "daily";
  const hasInvoiceAnnex = false;
  const isQuarterly = frequency === "quarterly" || frequency === "quarterly_special";
  const isEvery2Months = frequency === "two_monthly" || frequency === "two_monthly_special";
  const hasMortgage =
    scope?.collateralType === "car_refinancing" || scope?.collateralType === "real_estate";
  const firstCheck = blri.pdcSchedule[0];
  const secondCheck = blri.pdcSchedule[1];
  const lastCheck = blri.pdcSchedule.at(-1);
  const termDays = daysBetweenLoose(computation.releaseDate, lastCheck?.checkDate);

  const base: Record<string, unknown> = {
    companyName: "Loan Star Lending Group Corp.",
    borrowerName: blri.borrowerName,
    borrowerNo: borrower.borrowerNo,
    address: joinAddress(borrower.presentAddress),
    manningAgency,
    principalShip,

    loanAccountNo: blri.loanAccountNo,
    loanType: computation.loanTypeName ?? "",
    seafarerBorrowerType: scope?.segment === "sme" || scope?.segment === "individual"
      ? "" : computation.seafarerBorrowerType ?? "",
    principal: formatMoney(blri.principal),
    principalInWords: pesosInWords(blri.principal),
    loanAmount: formatMoney(blri.principal),
    totalInterest: formatMoney(blri.totalInterest),
    totalLoan: formatMoney(blri.totalLoan),
    totalLoanInWords: pesosInWords(blri.totalLoan),
    monthlyAmortization: formatMoney(blri.monthlyAmortization),
    monthlyAmortizationInWords: pesosInWords(blri.monthlyAmortization),
    terms: String(blri.terms),
    addonMonths: computation.addonMonths != null ? String(computation.addonMonths) : "",
    interestRate: pct(computation.interestRate),
    firstPaymentDate: blri.firstPaymentDate,
    installmentDayOrdinal: blri.installmentDayOrdinal,
    paymentEnds: blri.pdcSchedule.at(-1)?.checkDate ?? "",
    netLoanAmount: formatMoney(computation.netReleased),
    amountInWords: pesosInWords(computation.netReleased),
    dateReleased: computation.releaseDate ?? "",
    todayDate: computation.releaseDate ?? "",
    // `dateReleased` above is deliberately left as the raw "YYYY-MM-DD" DB
    // value (other already-verified templates bind it as-is, so it isn't
    // reformatted here to avoid changing their output). BLRI's real source
    // prints this same date in two different display formats in two spots
    // (`07/20/2026` and `July 20, 2026`), which needs actual formatting —
    // these are new, additive fields so no existing template is affected.
    dateReleasedFormatted: formatDateSlash(computation.releaseDate ?? ""),
    dateReleasedLong: formatDateLong(computation.releaseDate ?? ""),

    processingFee: money(computation.processingFee),
    securityFee: money(computation.securityFee),
    docStamp: money(computation.docStamp),
    adminCost: money(computation.adminCost),
    notaryFee: money(computation.notaryFee),
    // Disclosure item 4 must reconcile the fee lines and the saved repayment /
    // account-opening deductions now printed on that form. Taxes stay blank.
    nonFinanceCharges: money(
      (computation.processingFee ?? 0) +
        (computation.securityFee ?? 0) +
        (computation.docStamp ?? 0) +
        (computation.adminCost ?? 0) +
        (computation.notaryFee ?? 0) +
        blri.particulars.reduce((sum, row) =>
          row.label === "Advance Payment" || row.label === "Account Opening" ||
          row.label.startsWith("Other Loan") || row.label.startsWith("Offset") ||
          row.label === "Previous Loan Balance" ? sum + row.amount : sum, 0),
    ),

    bankName: borrower.financial?.bankName ?? "",
    bankAccountNo: borrower.financial?.accountNumber ?? "",
    // Bank Authorization (SME/Individual) table: Bank Name and Branch /
    // Account Type / Account Number. The application form's bank-accounts
    // list first; the single financial-info account when that list is empty.
    bankAuthorizationAccounts: bankAuthorizationAccounts(borrower),
    checkAmount: formatMoney(computation.netReleased),
    // Audit fix: the BLRI "CHEQUE INFORMATION" block's own check number/date
    // (the disbursement check itself, distinct from the borrower's security
    // PDCs in `pdcSchedule`) has no source anywhere in the system — no table
    // tracks a disbursement check separately. Left blank rather than guessed.
    checkNumber: "",
    checkDate: "",
    // Calculator SME.xlsm's own samples show this as the loan account number
    // with its "LA" prefix swapped for "CV" (e.g. LA201270 -> CV201270) — a
    // display label derived from data already on hand, not invented. Loan
    // account numbers without that prefix fall back to blank.
    checkVoucherNo: blri.loanAccountNo.replace(/^LA/i, "CV") === blri.loanAccountNo
      ? ""
      : blri.loanAccountNo.replace(/^LA/i, "CV"),
    // SF Promissory Note's own "PN Number" header field — same LA->prefix-swap
    // convention as checkVoucherNo above, derived from data already on hand.
    promissoryNoteNo: blri.loanAccountNo.replace(/^LA/i, "PN") === blri.loanAccountNo
      ? ""
      : blri.loanAccountNo.replace(/^LA/i, "PN"),

    // Audit fix: referenced by blri / check_voucher / cash_voucher /
    // final_computation_sheet / the 3 ar_*_voucher templates, never
    // populated — always blank. `computedBy`/`signedBy` (real actor ids on
    // `computations`) are resolved to names by the caller and passed in as
    // `preparedByName`/`approvedByName`. No third "checked by" actor is
    // tracked anywhere yet, so that slot stays a blank signature line.
    preparedBy: computation.preparedByName ?? "",
    checkedBy: "",
    approvedBy: computation.approvedByName ?? "",

    // --- LSLGC legal-document merge keys (loan_agreement / disclosure_statement
    //     / promissory_note v2). Uncaptured fields resolve to "" per this file's
    //     established convention; helpers above produce the house-style wording. ---
    principalAndCentavosInWords: pesosAndCentavosInWords(blri.principal),
    totalLoanAndCentavosInWords: pesosAndCentavosInWords(blri.totalLoan),
    monthlyAmortizationAndCentavosInWords: pesosAndCentavosInWords(
      blri.monthlyAmortization,
    ),
    netLoanAndCentavosInWords: pesosAndCentavosInWords(computation.netReleased),
    termsInWords: countInWords(blri.terms),
    interestRateInWords: pctInWords(computation.interestRate),
    preTerminationRate: pct(computation.interestRate),
    preTerminationRateInWords: pctInWords(computation.interestRate),

    numberOfPdcs: String(blri.pdcSchedule.length),
    numberOfPdcsInWords: countInWords(blri.pdcSchedule.length),
    perCheckAmount: formatMoney(blri.pdcSchedule[0]?.amount ?? 0),
    perCheckAmountInWords: pesosAndCentavosInWords(
      blri.pdcSchedule[0]?.amount ?? 0,
    ),

    loanStartDate: blri.firstPaymentDate,
    loanMaturityDate: blri.pdcSchedule.at(-1)?.checkDate ?? "",
    executionDate: computation.releaseDate ?? "",
    executionPlace: "Makati City",

    lenderAddress:
      "4th Floor Carson Building, Orense Corner Del Carmen St., Guadalupe Nuevo, Makati City",
    lenderTin: "008-890-767-000",
    lenderRepresentative: "Kristoffer John C. Dela Cruz",
    lenderRepresentativeTin: "942-356-927-000",
    lenderRepresentativeTitle: "President",
    authorizedSignatory: "Reden G. Mayor",

    borrowerRepresentative: isSme
      ? (borrower.businessInfo?.companyOfficers?.[0]?.name ?? "")
      : "",
    borrowerRepresentativeTitle: isSme
      ? (borrower.businessInfo?.companyOfficers?.[0]?.position ??
        borrower.businessInfo?.position ??
        "")
      : "",
    boardResolutionNo: "",
    corporateSecretary: "",
    borrowerTin: isSme ? (borrower.businessInfo?.tin ?? "") : "",
    // ID-issuance date has no source anywhere in the system yet (no field on
    // BorrowerProfile) — stays blank for manual fill-in, same established
    // convention as notaryDocNo/PageNo/BookNo/Series below.
    borrowerIdIssuedOn: "",

    notaryDocNo: "",
    notaryPageNo: "",
    notaryBookNo: "",
    notarySeries: "",

    // --- LSLGC servicing documents, now selectable in the LRA release modal as
    //     optional picks (cancellation of chattel / REM mortgage, voluntary
    //     surrender + deed of sale, SPA for cancellation, agreement for
    //     replacement of checks, agreement for consolidation). Party / amount /
    //     date slots are filled from the loan; slots describing events that have
    //     not happened at release time (mortgage registration nos., surrender
    //     amount, redemption period, the new replacement checks, the borrower's
    //     other loans) stay "" / [] for the notary/officer to complete. ---
    isCorpOrDti: isSme,
    witnessOne: "",
    witnessTwo: "",

    // Agreement for Replacement of Checks — the underlying chattel loan is this loan.
    chattelReleaseDate: computation.releaseDate ?? "",
    totalObligation: formatMoney(blri.totalLoan),
    totalObligationInWords: pesosAndCentavosInWords(blri.totalLoan),
    amortStartDate: blri.firstPaymentDate,
    amortMaturityDate: blri.pdcSchedule.at(-1)?.checkDate ?? "",
    checkReplacementDate: "",
    lenderDepositBank: "",
    lenderDepositAccountName: "",
    lenderDepositAccountNo: "",
    replacementChecks: [] as unknown[],

    // Agreement for Consolidation — "additional loan" = this loan; the totals
    // across the borrower's other active loans are not resolved here.
    additionalLoanAmount: formatMoney(blri.principal),
    additionalLoanAmountInWords: pesosAndCentavosInWords(blri.principal),
    additionalLoanTermMonths: String(blri.terms),
    additionalLoanInterestRate: pct(computation.interestRate),
    additionalLoanTotal: formatMoney(blri.totalLoan),
    additionalLoanTotalInWords: pesosAndCentavosInWords(blri.totalLoan),
    priorLoans: [] as unknown[],
    priorLoansCount: "",
    allLoansTotal: "",
    allLoansTotalInWords: "",

    // Cancellation of Chattel / Real Estate Mortgage — the mortgage being
    // cancelled is this loan's own security; only its secured amount + execution
    // date are known before it is notarised and registered.
    priorMortgageAmount: formatMoney(blri.totalLoan),
    priorMortgageAmountInWords: pesosAndCentavosInWords(blri.totalLoan),
    priorMortgageExecutedOn: computation.releaseDate ?? "",
    priorMortgageDocNo: "",
    priorMortgagePageNo: "",
    priorMortgageBookNo: "",
    priorMortgageSeries: "",
    priorMortgageNotary: "",
    priorMortgageNotaryPlace: "",
    priorMortgageRegistryOfDeeds: "",
    cancellationPageCount: "",

    // Voluntary Surrender + Deed of Absolute Sale — surrender occurs on default,
    // long after release; the outstanding amount + redemption period are unknown.
    surrenderDebtAmount: "",
    surrenderDebtAmountInWords: "",
    redemptionPeriod: "",

    // Collateral line-item detail (make / plate / engine / chassis / TCT / area
    // / technical description) — from the CI inspection's vehicles[]/
    // properties[] (see collateral-context.ts), one document row per item.
    // Empty when the caller doesn't pass `collateral` (e.g. a CI form was
    // never filled in) — the repeats then render header-only, same as before.
    vehicles: collateral?.vehicles ?? [],
    properties: collateral?.properties ?? [],

    // Amount / date / count slots the Disclosure Statement form fills in.
    amountFinanced: formatMoney(blri.principal),
    financeChargeInterest: formatMoney(blri.totalInterest),
    totalInstallmentPayments: formatMoney(blri.totalLoan),
    installmentCount: String(blri.terms),
    disclosureFromDate: blri.firstPaymentDate,
    disclosureToDate: blri.pdcSchedule.at(-1)?.checkDate ?? "",
    // SF Promissory Note's interest-accrual term (distinct from the
    // installment-count `termsInWords` above — the source PN.doc states the
    // interest accrual months separately from the number of monthly
    // payments). Sourced from the same `computation.addonMonths` already
    // captured on `ReleaseComputation`, never invented.
    addonMonthsInWords: countInWords(
      computation.addonMonths != null ? Number(computation.addonMonths) : null,
    ),

    // SF source documents (PN.doc / DISC.doc / AR ATM.doc) print the payment
    // dates long-form and state the interest period as "for Eight (8) months
    // from July 2026 to February 2027" — release month through the last
    // installment month, i.e. terms + add-on months (SF Calculator sample:
    // 57,100.45 x 2.25% x 8 = 10,278.08). All derived from data already on
    // hand; no existing key carried these formats.
    firstPaymentDateLong: looseDateLong(blri.firstPaymentDate),
    paymentEndsLong: looseDateLong(blri.pdcSchedule.at(-1)?.checkDate),
    interestFromMonthYear: looseDateMonthYear(computation.releaseDate),
    interestToMonthYear: looseDateMonthYear(blri.pdcSchedule.at(-1)?.checkDate),
    interestMonths: String(blri.terms + Number(computation.addonMonths ?? 0)),
    interestMonthsInWords: countInWords(
      blri.terms + Number(computation.addonMonths ?? 0),
    ),

    // SME / Individual source documents (Calculator SME.xlsm BLRI, CV,
    // CashVoucher, AR tabs) print the client as "NAME / REPRESENTATIVE /
    // ADDRESS": the company and its office address for an SME loan, the
    // borrower and home address for an Individual one (no representative).
    // Defined for every segment so one template serves both without an
    // unresolved-tag error — `businessCompanyName` only exists for SME.
    clientName: isSme ? (sme?.companyName || blri.borrowerName) : blri.borrowerName,
    // "Business Loan LA201270" on the SME vouchers' Details of Payment line —
    // the segment's own label, same wording the calculators print.
    segmentLoanLabel: isSme ? "Business Loan" : isIndividual ? "Individual Loan" : "Seafarer Loan",
    clientAddress: isSme
      ? (sme?.businessAddress || joinAddress(borrower.presentAddress))
      : joinAddress(borrower.presentAddress),

    // SF "Loan Information" sheet (SF Calculator 'SEAMAN (offset)' print area).
    // Interest is split between the paying terms and the add-on months
    // (AN15 = total interest x terms / (terms + add-on), AN16 = the rest);
    // "Processing & Other Fees" is every fee except the refundable security
    // fee and the other-deduction rows, over the principal (AO19). The four
    // other-deduction cells are the matching `particulars` rows, blank when
    // the loan has none.
    ...loanInformationSlots(blri, computation),

    // SF ATM Acknowledgement Receipt "with spouse" variant. `hasSpouse` is
    // derived from the borrower's own captured `civilStatus` (real data);
    // the spouse's printed name has no source anywhere in the system yet
    // (no spouse-name field exists on BorrowerProfile), so it stays blank —
    // same established convention as `witnessOne`/`witnessTwo` above — for
    // the borrower to fill in by hand on the printed form.
    hasSpouse: (borrower.civilStatus ?? "").trim().toLowerCase() === "married",
    spouseName: "",

    // Loan Agreement structural flags. Default: a Seafarer/Individual loan is a
    // standard monthly PDC loan; an SME loan is treated as corporate. The
    // bi-monthly / per-day / invoice product variants and DTI sole-prop are not
    // inferable from release data yet — they stay false until captured.
    isCorporateBorrower: isSme,
    isDtiBorrower: false,
    isIndividualBorrower: isIndividual,
    hasSecurityCheck: true,
    isBiMonthly,
    isPerDayInterest,
    hasInvoiceAnnex,
    // Single-condition-per-paragraph is what actually survives the TipTap
    // editor round-trip (nested data-if/data-unless spans do not — verified
    // empirically, see docs/revision-plans/document-fidelity-audit.md Phase
    // 2). This lets the template pick the standard Clause 2/3 text with one
    // flag instead of a triple negation.
    isStandardSchedule: !isBiMonthly && !isPerDayInterest && !hasInvoiceAnnex,

    // Schedule-specific loan agreements (LOAN AGREEMENT - Bi-Monthly / - Per Day
    // Interest Single / Vienovo quarter2months) and the secured-loan wording of
    // clause 7. All read from the computation's own payment frequency, the
    // application's collateral type and the check schedule already on hand.
    isQuarterly,
    isEvery2Months,
    hasMortgage,
    paymentPeriodLabel: isQuarterly ? "quarterly" : isEvery2Months ? "2-month" : "",
    // Bi-monthly: the month's amortization is split across two checks.
    biMonthlyFirstDueDateLong: looseDateLong(firstCheck?.checkDate),
    biMonthlySecondDueDateLong: looseDateLong(secondCheck?.checkDate),
    biMonthlyFirstDayOrdinal: looseDayOrdinal(firstCheck?.checkDate),
    biMonthlySecondDayOrdinal: looseDayOrdinal(secondCheck?.checkDate),
    // Per-day interest: one payment after a term counted in days.
    termDays: termDays == null ? "" : String(termDays),
    termDaysInWords: countInWords(termDays),
    // Quarterly / every-2-months: interest-only checks, then one final check.
    interestCheckCount: String(Math.max(blri.pdcSchedule.length - 1, 0)),
    interestCheckCountInWords: countInWords(Math.max(blri.pdcSchedule.length - 1, 0)),
    interestCheckAmount: formatMoney(firstCheck?.amount ?? 0),
    interestCheckAmountInWords: pesosAndCentavosInWords(firstCheck?.amount ?? 0),
    finalCheckAmount: formatMoney(lastCheck?.amount ?? 0),
    finalCheckAmountInWords: pesosAndCentavosInWords(lastCheck?.amount ?? 0),
    isNonPdc: !isCheck,
    invoices: [] as unknown[],

    isCheck,
    isCash: !isCheck,

    particulars: blri.particulars.map((p) => ({
      label: p.label,
      amount: formatMoney(p.amount),
      accountCode: p.accountCode,
    })),
    // BLRI's printed "Less: Fees, Charges and Loan Balance Deducted" subtotal
    // — the sum of the same `particulars` rows printed just below it, not a
    // separately-tracked figure.
    totalDeductions: formatMoney(blri.particulars.reduce((sum, p) => sum + p.amount, 0)),
    pdcSchedule: blri.pdcSchedule.map((r, i) => ({
      // 1-based row number for BLRI's "No." column — presentational only,
      // not part of `BlriPdcRow`.
      no: String(i + 1),
      checkDate: r.checkDate,
      checkNumber: r.checkNumber ?? "",
      amount: formatMoney(r.amount),
      bankName: r.bankName,
      refAccount: "",
    })),
    accountingEntries,
  };

  // Additive SME-only keys — Seafarer context stays key-identical to pre-Phase 8.
  if (isSme && sme) {
    base.isSme = true;
    base.isSeafarer = false;
    base.businessCompanyName = sme.companyName;
    base.businessNature = sme.natureOfBusiness;
    base.businessAddress = sme.businessAddress;
  }

  return base;
}

/** Either date shape -> "MM/DD/YYYY" (four-digit year). Unparseable input stays empty. */
export function looseDateSlash(value: string | null | undefined): string {
  const d = value ? parseLooseDate(value) : null;
  if (!d) return "";
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
}
