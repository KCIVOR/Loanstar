import test from "node:test";
import assert from "node:assert/strict";

import type { BorrowerProfile } from "../../borrowers/types";
import type { BlriData } from "../blri-data";
import {
  buildReleaseTemplateContext,
  countInWords,
  looseDateLong,
  looseDateMonthYear,
  pctInWords,
  pesosAndCentavosInWords,
  pesosInWords,
} from "../template-context";

test("pesosInWords spells whole-peso amounts", () => {
  assert.equal(pesosInWords(90000), "Ninety Thousand Pesos");
  assert.equal(pesosInWords(0), "Zero Pesos");
  assert.equal(pesosInWords(1_000_000), "One Million Pesos");
  assert.equal(
    pesosInWords(102605.05),
    "One Hundred Two Thousand Six Hundred Five Pesos",
  );
});

test("pesosAndCentavosInWords adds a Cents clause only when non-zero", () => {
  assert.equal(
    pesosAndCentavosInWords(115178.57),
    "One Hundred Fifteen Thousand One Hundred Seventy Eight Pesos & Fifty Seven Cents",
  );
  assert.equal(pesosAndCentavosInWords(200000), "Two Hundred Thousand Pesos");
  assert.equal(pesosAndCentavosInWords(0), "Zero Pesos");
});

test("countInWords uses the 'Six (6)' house style", () => {
  assert.equal(countInWords(6), "Six (6)");
  assert.equal(countInWords(1), "One (1)");
  assert.equal(countInWords(12), "Twelve (12)");
  assert.equal(countInWords(null), "");
});

test("pctInWords spells the monthly rate LSLGC-style", () => {
  assert.equal(pctInWords(0.025), "Two and Fifty hundredths percent (2.50%)");
  assert.equal(pctInWords(0.03), "Three percent (3.00%)");
  assert.equal(pctInWords(0.0325), "Three and Twenty Five hundredths percent (3.25%)");
  assert.equal(pctInWords(null), "");
});

const BLRI: BlriData = {
  loanAccountNo: "LA303342",
  borrowerName: "Jonathan Del Poso",
  principal: 102605.05,
  totalInterest: 19392.36,
  totalLoan: 121997.41,
  monthlyAmortization: 17428.2,
  terms: 7,
  firstPaymentDate: "08/10/26",
  installmentDayOrdinal: "10th",
  particulars: [
    { label: "Processing Fee", amount: 6156.3, accountCode: "5003010" },
    { label: "Security Fee", amount: 2154.71, accountCode: "2100002" },
  ],
  pdcSchedule: [
    { checkNumber: "102901", checkDate: "08/10/26", amount: 17428.2, bankName: "CHINABANK" },
  ],
};

const BORROWER = {
  borrowerNo: "BN302754",
  presentAddress: { street: "544 J. Buizon St", city: "Baliwag", province: "Bulacan" },
  manningAgency: { name: "Marlow Navigation Philippines Inc." },
  picWork: { vessel: "Marlow Navigation Co. Ltd" },
  financial: { bankName: "EW-2858", accountNumber: "200026352858" },
} as unknown as BorrowerProfile;

const COMPUTATION = { netReleased: 90000, releaseDate: "2026-06-11" };

test("printing context uses the saved prorated stamp and reconciled fee components", () => {
  const ctx = buildReleaseTemplateContext(BLRI, {
    ...COMPUTATION, processingFee: 6000, docStamp: 184.93,
    adminCost: 2805.98, notaryFee: 100, securityFee: 1990,
  }, BORROWER, "with_pdc");
  assert.equal(ctx.docStamp, "184.93");
  assert.equal(ctx.adminCost, "2,805.98");
  assert.equal(ctx.nonFinanceCharges, "11,080.91");
});

test("with_pdc context disburses via Bank (check)", () => {
  const ctx = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "with_pdc");
  assert.equal(ctx.isCheck, true);
  assert.equal(ctx.isCash, false);
  assert.equal(ctx.borrowerName, "Jonathan Del Poso");
  assert.equal(ctx.netLoanAmount, "90,000.00");
  assert.equal(ctx.amountInWords, "Ninety Thousand Pesos");
  assert.equal(ctx.installmentDayOrdinal, "10th");
  assert.equal(ctx.borrowerIdIssuedOn, "");
  const entries = ctx.accountingEntries as Array<{ accountCode: string; credit: string }>;
  const bankLine = entries.find((e) => e.accountCode === "1100115");
  assert.ok(bankLine, "expected a Bank (1100115) credit line");
  assert.equal(bankLine?.credit, "90,000.00");
});

test("without_pdc context disburses via CASH", () => {
  const ctx = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "without_pdc");
  assert.equal(ctx.isCash, true);
  const entries = ctx.accountingEntries as Array<{ accountCode: string }>;
  assert.ok(entries.find((e) => e.accountCode === "1100110"), "expected CASH (1100110)");
  assert.ok(!entries.find((e) => e.accountCode === "1100115"), "no Bank line for cash");
});

test("borrower classification reaches templates without replacing people or amounts", () => {
  const seafarer = buildReleaseTemplateContext(BLRI, {...COMPUTATION,seafarerBorrowerType:"SEAFARER"}, BORROWER, "with_pdc");
  const allottee = buildReleaseTemplateContext(BLRI, {...COMPUTATION,seafarerBorrowerType:"ALLOTTEE"}, BORROWER, "with_pdc");
  const {seafarerBorrowerType:a,...first}=seafarer;
  const {seafarerBorrowerType:b,...second}=allottee;
  assert.equal(a,"SEAFARER");assert.equal(b,"ALLOTTEE");
  assert.deepEqual(first,second);
  assert.equal(buildReleaseTemplateContext(BLRI,COMPUTATION,BORROWER,"with_pdc").seafarerBorrowerType,"");
  assert.equal(buildReleaseTemplateContext(BLRI,{...COMPUTATION,seafarerBorrowerType:"ALLOTTEE"},BORROWER,"with_pdc",{segment:"sme"}).seafarerBorrowerType,"");
});

test("particulars and money fields are formatted", () => {
  const ctx = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "with_pdc");
  const particulars = ctx.particulars as Array<{ label: string; amount: string }>;
  assert.equal(particulars[0].amount, "6,156.30");
  assert.equal(ctx.principal, "102,605.05");
  assert.equal(ctx.manningAgency, "Marlow Navigation Philippines Inc.");
  assert.equal(ctx.address, "544 J. Buizon St, Baliwag, Bulacan");
});

test("Seafarer context keeps Seafarer loan receivable and no SME keys", () => {
  const ctx = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "with_pdc");
  const entries = ctx.accountingEntries as Array<{ description: string }>;
  assert.equal(entries[0]?.description, "Loans Receivable - Seafarer Loan");
  assert.equal(ctx.principalShip, "Marlow Navigation Co. Ltd");
  assert.equal(ctx.isSme, undefined);
  assert.equal(ctx.businessCompanyName, undefined);

  const scoped = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    BORROWER,
    "with_pdc",
    { segment: "seafarer" },
  );
  assert.deepEqual(scoped, ctx);
});

test("SME context uses business fields and SME loan receivable", () => {
  const smeBorrower = {
    ...BORROWER,
    manningAgency: undefined,
    picWork: undefined,
    businessInfo: {
      companyName: "Acme Trading Corp.",
      natureOfBusiness: "Wholesale trade",
      officeAddress: "123 Rizal Ave, Quezon City",
    },
  } as unknown as BorrowerProfile;

  const ctx = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    smeBorrower,
    "with_pdc",
    { segment: "sme" },
  );

  const entries = ctx.accountingEntries as Array<{ description: string }>;
  assert.equal(entries[0]?.description, "Loans Receivable - SME Loan");
  assert.equal(ctx.manningAgency, "Acme Trading Corp.");
  assert.equal(ctx.principalShip, "Wholesale trade");
  assert.equal(ctx.businessCompanyName, "Acme Trading Corp.");
  assert.equal(ctx.businessNature, "Wholesale trade");
  assert.equal(ctx.businessAddress, "123 Rizal Ave, Quezon City");
  assert.equal(ctx.isSme, true);
  assert.equal(ctx.isSeafarer, false);
});

test("v2 LSLGC merge keys are present and segment-aware", () => {
  const seafarer = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "with_pdc");
  // house-style in-words keys derived from the BLRI figures
  assert.equal(
    seafarer.totalLoanAndCentavosInWords,
    "One Hundred Twenty One Thousand Nine Hundred Ninety Seven Pesos & Forty One Cents",
  );
  assert.equal(seafarer.termsInWords, "Seven (7)");
  assert.equal(seafarer.numberOfPdcs, "1");
  assert.equal(seafarer.executionPlace, "Makati City");
  assert.equal(seafarer.lenderRepresentative, "Kristoffer John C. Dela Cruz");
  // structural flags: a seafarer loan is neither corporate nor DTI
  assert.equal(seafarer.isCorporateBorrower, false);
  assert.equal(seafarer.isDtiBorrower, false);
  assert.equal(seafarer.hasSecurityCheck, true);
  assert.deepEqual(seafarer.invoices, []);
  // uncaptured legal fields stay blank rather than blocking generation
  assert.equal(seafarer.boardResolutionNo, "");
  assert.equal(seafarer.notaryDocNo, "");

  const sme = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    {
      ...BORROWER,
      businessInfo: {
        companyName: "Acme Trading Corp.",
        tin: "123-456-789-000",
        companyOfficers: [{ name: "Juan Dela Cruz", position: "President" }],
      },
    } as unknown as BorrowerProfile,
    "with_pdc",
    { segment: "sme" },
  );
  assert.equal(sme.isCorporateBorrower, true);
  assert.equal(sme.borrowerRepresentative, "Juan Dela Cruz");
  assert.equal(sme.borrowerRepresentativeTitle, "President");
  assert.equal(sme.borrowerTin, "123-456-789-000");
});

test("servicing-document keys: loan-derived slots filled, uncaptured stay empty", () => {
  const seafarer = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "with_pdc");
  const sme = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    { ...BORROWER, businessInfo: { companyName: "Acme Trading Corp." } } as unknown as BorrowerProfile,
    "with_pdc",
    { segment: "sme" },
  );

  // isCorpOrDti drives the cancellation-deed phrasing: SME = corporate, else not.
  assert.equal(seafarer.isCorpOrDti, false);
  assert.equal(sme.isCorpOrDti, true);

  // derived from the loan / BLRI
  assert.equal(seafarer.totalObligation, "121,997.41");
  assert.equal(
    seafarer.totalObligationInWords,
    "One Hundred Twenty One Thousand Nine Hundred Ninety Seven Pesos & Forty One Cents",
  );
  assert.equal(seafarer.amortStartDate, "08/10/26");
  assert.equal(seafarer.chattelReleaseDate, "2026-06-11");
  assert.equal(seafarer.additionalLoanTermMonths, "7");
  assert.equal(seafarer.additionalLoanAmount, "102,605.05");
  assert.equal(seafarer.priorMortgageAmount, "121,997.41");
  assert.equal(seafarer.priorMortgageExecutedOn, "2026-06-11");

  // events that have not happened at release time — blank / empty for the notary
  assert.equal(seafarer.priorMortgageRegistryOfDeeds, "");
  assert.equal(seafarer.surrenderDebtAmount, "");
  assert.equal(seafarer.redemptionPeriod, "");
  assert.equal(seafarer.checkReplacementDate, "");
  assert.equal(seafarer.allLoansTotal, "");
  assert.deepEqual(seafarer.vehicles, []);
  assert.deepEqual(seafarer.properties, []);
  assert.deepEqual(seafarer.priorLoans, []);
  assert.deepEqual(seafarer.replacementChecks, []);
});

test("audit fix: preparedBy/approvedBy resolve from the caller-supplied names; checkedBy stays blank", () => {
  const withNames = buildReleaseTemplateContext(
    BLRI,
    { ...COMPUTATION, preparedByName: "Juan LMA", approvedByName: "Kristoffer KCC" },
    BORROWER,
    "with_pdc",
  );
  assert.equal(withNames.preparedBy, "Juan LMA");
  assert.equal(withNames.approvedBy, "Kristoffer KCC");
  assert.equal(withNames.checkedBy, "");

  // No regression: omitting the names (every pre-existing call site, until
  // threaded) still resolves to blank rather than "undefined" or throwing.
  const withoutNames = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "with_pdc");
  assert.equal(withoutNames.preparedBy, "");
  assert.equal(withoutNames.approvedBy, "");
});

test("audit fix: checkVoucherNo derives from the loan account no.'s LA->CV prefix swap; checkNumber/checkDate stay blank (no source)", () => {
  const ctx = buildReleaseTemplateContext(BLRI, COMPUTATION, BORROWER, "with_pdc");
  assert.equal(ctx.checkVoucherNo, "CV303342");
  assert.equal(ctx.checkNumber, "");
  assert.equal(ctx.checkDate, "");

  const noPrefix = buildReleaseTemplateContext(
    { ...BLRI, loanAccountNo: "900356" },
    COMPUTATION,
    BORROWER,
    "with_pdc",
  );
  assert.equal(noPrefix.checkVoucherNo, "");
});

test("collateral gap fix: vehicles/properties come from the CI inspection, not hardcoded empty", () => {
  const withCollateral = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    BORROWER,
    "with_pdc",
    undefined,
    {
      vehicles: [
        {
          makeYearModel: "2022 Toyota Vios",
          plateNo: "ABC 1234",
          engineNo: "ENG1",
          chassisNo: "CHS1",
          mvFileNo: "MV1",
          crNo: "CR1",
          registeredOwner: "Jonathan Del Poso",
        },
      ],
      properties: [],
    },
  );
  assert.deepEqual(withCollateral.vehicles, [
    {
      makeYearModel: "2022 Toyota Vios",
      plateNo: "ABC 1234",
      engineNo: "ENG1",
      chassisNo: "CHS1",
      mvFileNo: "MV1",
      crNo: "CR1",
      registeredOwner: "Jonathan Del Poso",
    },
  ]);

  // No regression: every pre-existing call site (until threaded through)
  // still gets empty arrays, same as before this fix.
  const withoutCollateral = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    BORROWER,
    "with_pdc",
  );
  assert.deepEqual(withoutCollateral.vehicles, []);
  assert.deepEqual(withoutCollateral.properties, []);
});

test("SF source-document keys: long-form payment dates and the terms + add-on interest period", () => {
  // SF Calculator sample (LA303401): released 07/20/2026, 6 terms + 2 add-on
  // months, paid 09/15/2026 -> 02/15/2027 — PN.doc/DISC.doc print "for Eight
  // (8) months from July 2026 to February 2027".
  const ctx = buildReleaseTemplateContext(
    {
      ...BLRI,
      terms: 6,
      firstPaymentDate: "09/15/26",
      pdcSchedule: [
        { checkNumber: null, checkDate: "09/15/26", amount: 11229.76, bankName: "" },
        { checkNumber: null, checkDate: "2027-02-15", amount: 11229.76, bankName: "" },
      ],
    },
    { netReleased: 50000, releaseDate: "2026-07-20", addonMonths: 2 },
    BORROWER,
    "without_pdc",
  );
  assert.equal(ctx.firstPaymentDateLong, "September 15, 2026");
  assert.equal(ctx.paymentEndsLong, "February 15, 2027");
  assert.equal(ctx.interestFromMonthYear, "July 2026");
  assert.equal(ctx.interestToMonthYear, "February 2027");
  assert.equal(ctx.interestMonths, "8");
  assert.equal(ctx.interestMonthsInWords, "Eight (8)");

  assert.equal(looseDateLong(""), "");
  assert.equal(looseDateMonthYear("not a date"), "");
});

test("SF Loan Information keys: interest split, fee rate, other-deduction cells", () => {
  // SF Calculator sample (LA303401): 20,041.20 interest over 6 terms + 2 add-on
  // months prints Interest 15,030.90 / Add-on Interest 5,010.30, and the four
  // fees over a 111,340.00 principal print 10.19%.
  const blri: BlriData = {
    ...BLRI,
    principal: 111340,
    totalInterest: 20041.2,
    terms: 6,
    particulars: [
      { label: "Processing Fee", amount: 6680.4, accountCode: "5003010" },
      { label: "Admin Cost", amount: 4067.82, accountCode: "5003012" },
      { label: "Doc Stamp", amount: 480.44, accountCode: "5003014" },
      { label: "Security Fee", amount: 1284.76, accountCode: "2100002" },
      { label: "Notary Fee", amount: 111.34, accountCode: "5003011" },
      { label: "Advance Payment", amount: 500, accountCode: "5003015" },
    ],
  };
  const ctx = buildReleaseTemplateContext(
    blri,
    { netReleased: 98215.24, releaseDate: "2026-07-20", addonMonths: 2 },
    BORROWER,
    "with_pdc",
  );
  assert.equal(ctx.interestOnTerms, "15,030.90");
  assert.equal(ctx.addonInterest, "5,010.30");
  assert.equal(ctx.processingAndOtherFeesRate, "10.19%");
  assert.equal(ctx.advancePaymentDeduction, "500.00");
  const entries = ctx.accountingEntries as Array<{ description: string; accountCode: string; credit: string }>;
  const advanceEntry = entries.find((e) => e.accountCode === "5003015");
  assert.equal(advanceEntry?.description, "Account Receivable - Advance Payment");
  assert.equal(advanceEntry?.credit, "500.00");
  assert.equal(ctx.otherLoanDeduction, "");
  assert.equal(ctx.previousLoanDeduction, "");
  assert.equal(ctx.accountOpeningDeduction, "");
});

test("schedule flags follow the computation's payment frequency; mortgage flag follows the collateral", () => {
  const make = (paymentFrequency: string | undefined, collateralType?: string) =>
    buildReleaseTemplateContext(
      BLRI,
      { ...COMPUTATION, paymentFrequency },
      BORROWER,
      "with_pdc",
      { segment: "sme", collateralType },
    );
  const monthly = make(undefined);
  assert.equal(monthly.isStandardSchedule, true);
  assert.equal(monthly.isBiMonthly, false);
  assert.equal(monthly.hasMortgage, false);
  assert.equal(monthly.paymentPeriodLabel, "");

  assert.equal(make("bi_monthly").isBiMonthly, true);
  assert.equal(make("bi_monthly").isStandardSchedule, false);
  assert.equal(make("daily").isPerDayInterest, true);
  assert.equal(make("quarterly_special").isQuarterly, true);
  assert.equal(make("quarterly").paymentPeriodLabel, "quarterly");
  assert.equal(make("two_monthly").isEvery2Months, true);
  assert.equal(make("two_monthly_special").paymentPeriodLabel, "2-month");
  assert.equal(make(undefined, "car_refinancing").hasMortgage, true);
  assert.equal(make(undefined, "real_estate").hasMortgage, true);
  assert.equal(make(undefined, "none").hasMortgage, false);
});

test("schedule-specific agreement fields come from the check schedule", () => {
  const ctx = buildReleaseTemplateContext(
    {
      ...BLRI,
      pdcSchedule: [
        { checkNumber: null, checkDate: "08/20/26", amount: 300000, bankName: "" },
        { checkNumber: null, checkDate: "2026-09-05", amount: 300000, bankName: "" },
        { checkNumber: null, checkDate: "10/20/26", amount: 10300000, bankName: "" },
      ],
    },
    { netReleased: 90000, releaseDate: "2026-08-05", paymentFrequency: "two_monthly_special" },
    BORROWER,
    "with_pdc",
  );
  assert.equal(ctx.biMonthlyFirstDayOrdinal, "20th");
  assert.equal(ctx.biMonthlySecondDayOrdinal, "5th");
  assert.equal(ctx.biMonthlySecondDueDateLong, "September 5, 2026");
  assert.equal(ctx.interestCheckCountInWords, "Two (2)");
  assert.equal(ctx.interestCheckAmount, "300,000.00");
  assert.equal(ctx.finalCheckAmount, "10,300,000.00");
  assert.equal(ctx.termDays, "76");
  assert.equal(ctx.termDaysInWords, "Seventy Six (76)");
});

test("bank authorization accounts: application-form bank list first, else the financial-info account", () => {
  const listed = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    {
      ...BORROWER,
      businessInfo: {
        bankAccounts: [
          { bankName: "BDO", branch: "Makati Ave", accountType: "Savings", accountNo: "123" },
          { bankName: "", branch: "", accountNo: "" },
        ],
      },
    },
    "with_pdc",
    { segment: "individual" },
  );
  assert.deepEqual(listed.bankAuthorizationAccounts, [
    { bankNameAndBranch: "BDO - Makati Ave", accountType: "Savings", accountNo: "123" },
  ]);

  const fallback = buildReleaseTemplateContext(
    BLRI,
    COMPUTATION,
    { ...BORROWER, financial: { bankName: "BPI", accountNumber: "999", accountType: "Checking" } },
    "with_pdc",
  );
  assert.deepEqual(fallback.bankAuthorizationAccounts, [
    { bankNameAndBranch: "BPI", accountType: "Checking", accountNo: "999" },
  ]);

  const none = buildReleaseTemplateContext(BLRI, COMPUTATION, { ...BORROWER, financial: {} }, "with_pdc");
  assert.deepEqual(none.bankAuthorizationAccounts, []);
});

test("Loan Information rates follow the calculator: fee / principal loan, three decimals", () => {
  const ctx = buildReleaseTemplateContext(
    { ...BLRI, principal: 100000 },
    { ...COMPUTATION, processingFee: 6000, adminCost: 3335 },
    BORROWER,
    "with_pdc",
  );
  assert.equal(ctx.processingFeeRate, "6.000%");
  assert.equal(ctx.adminCostRate, "3.335%");

  const zero = buildReleaseTemplateContext(
    { ...BLRI, principal: 100000 },
    { ...COMPUTATION, adminCost: 0 },
    BORROWER,
    "with_pdc",
  );
  assert.equal(zero.adminCostRate, "0.000%");
});

test("Disclosure non-finance total includes the printed repayment and account-opening deductions", () => {
  const blri = {...BLRI, particulars: [
    {label:"Advance Payment",amount:39780,accountCode:"5003015"},
    {label:"Account Opening",amount:4250,accountCode:""},
    {label:"Other Loan (QA)",amount:100,accountCode:""},
    {label:"Previous Loan Balance",amount:200,accountCode:""},
  ]};
  const ctx = buildReleaseTemplateContext(blri, {...COMPUTATION,processingFee:7092.8,adminCost:2000,docStamp:810,notaryFee:97.2}, BORROWER, "without_pdc", {segment:"sme"});
  assert.equal(ctx.advancePaymentDeduction,"39,780.00");
  assert.equal(ctx.accountOpeningDeduction,"4,250.00");
  assert.equal(ctx.otherLoanDeduction,"100.00");
  assert.equal(ctx.previousLoanDeduction,"200.00");
  assert.equal(ctx.nonFinanceCharges,"54,330.00");
});
