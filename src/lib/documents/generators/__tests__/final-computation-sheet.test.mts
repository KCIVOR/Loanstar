import test from "node:test";
import assert from "node:assert/strict";

import {
  buildDeductionRows,
  buildBorrowerTypeRow,
  buildFinalSheetFields,
  buildSheetHeaderFields,
  loanEntryTypeFor,
  buildDisclosedTo,
  buildFinalComputationRows,
  type ComputationFigures,
} from "../final-computation-sheet";

const ORIGINAL: ComputationFigures = {
  principal: 102605.05,
  totalInterest: 19392.36,
  totalLoan: 121997.41,
  monthlyAmortization: 17428.2,
  netReleased: 90000,
  terms: 7,
  interestRate: 0.021,
};

const RENEGOTIATED: ComputationFigures = {
  principal: 110000,
  totalInterest: 23100,
  totalLoan: 133100,
  monthlyAmortization: 13310,
  netReleased: 95000,
  terms: 10,
  interestRate: 0.021,
};

test("classification row distinguishes legacy unknown, Allottee and Seafarer", () => {
  assert.deepEqual(buildBorrowerTypeRow(null,"ALLOTTEE"),{label:"Borrower Type",original:"Not recorded",renegotiated:"Allottee"});
  assert.deepEqual(buildBorrowerTypeRow("SEAFARER"),{label:"Borrower Type",original:"Seafarer",renegotiated:""});
  assert.equal(buildBorrowerTypeRow("ALLOTTEE",null).renegotiated,"Not recorded");
});

test("pairs original vs renegotiated with formatted figures", () => {
  const rows = buildFinalComputationRows(ORIGINAL, RENEGOTIATED);
  const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));

  assert.equal(byLabel.Principal!.original, "102,605.05");
  assert.equal(byLabel.Principal!.renegotiated, "110,000.00");
  assert.equal(byLabel["Terms (months)"]!.original, "7");
  assert.equal(byLabel["Terms (months)"]!.renegotiated, "10");
  assert.equal(byLabel["Interest Rate"]!.original, "2.10%");
});

test("renegotiated column is blank when there was no renegotiation", () => {
  const rows = buildFinalComputationRows(ORIGINAL, null);
  assert.ok(rows.every((r) => r.renegotiated === ""));
  assert.equal(rows.find((r) => r.label === "Net Released")!.original, "90,000.00");
});

test("covers the full figure set in a stable order", () => {
  const rows = buildFinalComputationRows(ORIGINAL, RENEGOTIATED);
  assert.deepEqual(
    rows.map((r) => r.label),
    [
      "Principal",
      "Total Interest",
      "Total Loan",
      "Monthly Amortization",
      "Net Released",
      "Terms (months)",
      "Interest Rate",
    ],
  );
});

test("buildDeductionRows: one row per deduction entry, no renegotiation", () => {
  const rows = buildDeductionRows(
    {
      otherLoans: [
        { accountNo: "AN1", amount: 5_000 },
        { accountNo: "AN2", amount: 3_000 },
      ],
    },
    undefined,
    false,
  );
  assert.deepEqual(rows, [
    { label: "Offset (AN1)", original: "5,000.00", renegotiated: "" },
    { label: "Offset (AN2)", original: "3,000.00", renegotiated: "" },
  ]);
});

test("buildDeductionRows: no deductions produces no rows", () => {
  assert.deepEqual(buildDeductionRows(null, null, false), []);
});

test("buildDeductionRows: pairs by label across original/renegotiated, blank when absent in one side", () => {
  const rows = buildDeductionRows(
    { otherLoans: [{ accountNo: "AN1", amount: 5_000 }] },
    { otherLoans: [{ accountNo: "AN1", amount: 5_000 }], offsets: [{ accountNo: "AN2", amount: 2_000, months: 1 }] },
    true,
  );
  const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
  assert.equal(byLabel["Offset (AN1)"]!.original, "5,000.00");
  assert.equal(byLabel["Offset (AN1)"]!.renegotiated, "5,000.00");
  assert.equal(byLabel["Other Loan (AN2 · 1 mo)"]!.original, "0.00");
  assert.equal(byLabel["Other Loan (AN2 · 1 mo)"]!.renegotiated, "2,000.00");
});

test("sheet fields: loan desired is principal less PF, notary, admin and doc stamp (client's sheet: 65,939.43 -> 61,055.03)", () => {
  const f = buildFinalSheetFields({
    principal: 65939.43, processingFee: 3956.37, notaryFee: 65.94, adminCost: 654.79, docStamp: 207.3, segment: "seafarer",
  });
  assert.equal(f.computationLoanDesired, "61,055.03");
  assert.equal(f.borrowerSegmentLabel, "SEAFARER");
});

test("sheet fields: segment label for SME and Individual; missing fees count as zero", () => {
  const f = buildFinalSheetFields({ principal: 540000, processingFee: null, notaryFee: undefined, adminCost: 0, docStamp: null, segment: "sme" });
  assert.equal(f.computationLoanDesired, "540,000.00");
  // SME: admin cost is outside the fee bundle (staging AN300005: 270,000 principal, Excel loan desired 250,000).
  const sme = buildFinalSheetFields({ principal: 270000, processingFee: 17732, notaryFee: 243, adminCost: 5000, docStamp: 2025, segment: "sme" });
  assert.equal(sme.computationLoanDesired, "250,000.00");
  assert.equal(f.borrowerSegmentLabel, "SME");
  assert.equal(buildFinalSheetFields({ principal: 1, segment: "individual" }).borrowerSegmentLabel, "INDIVIDUAL");
});

test("header fields: loan entry type, co-borrowers, long date, four-digit payment dates", () => {
  const h = buildSheetHeaderFields({
    loanTypeName: "Fresh NNO Bronze",
    coBorrowers: [{ fullName: " Gennalyn Balderama " }, { fullName: "" }, { fullName: "Ana Cruz" }],
    today: new Date(2026, 10, 13),
    firstPaymentDate: "01/15/27",
    paymentEnds: "2027-04-15",
  });
  assert.deepEqual(h, {
    loanEntryType: "FRESH",
    coBorrowerName: "Gennalyn Balderama; Ana Cruz",
    todayDate: "November 13, 2026",
    firstPaymentDate: "01/15/2027",
    paymentEnds: "04/15/2027",
  });
});

test("header fields: missing loan type, co-borrowers and dates stay blank", () => {
  const h = buildSheetHeaderFields({ loanTypeName: null, coBorrowers: null, today: new Date(2026, 11, 21), firstPaymentDate: undefined, paymentEnds: "" });
  assert.equal(h.loanEntryType, "");
  assert.equal(h.coBorrowerName, "");
  assert.equal(h.firstPaymentDate, "");
  assert.equal(h.paymentEnds, "");
  assert.equal(h.todayDate, "December 21, 2026");
});

test("loan entry type follows the calculator entry cell: RELOAN types are RELOAN, others FRESH", () => {
  assert.equal(loanEntryTypeFor("RELOAN NOF GOLD"), "RELOAN");
  assert.equal(loanEntryTypeFor("reloan oof silver"), "RELOAN");
  assert.equal(loanEntryTypeFor("FRESH NNO BRONZE"), "FRESH");
  assert.equal(loanEntryTypeFor("SME - Standard"), "FRESH");
  assert.equal(loanEntryTypeFor("  "), "");
  assert.equal(loanEntryTypeFor(null), "");
});

test("disclosed-to follows the calculators: SF borrower + co-borrower, SME representative", () => {
  assert.equal(
    buildDisclosedTo({ smeLayout: false, borrowerName: "Elven Cayanan", coBorrowerName: "Marievic Cayanan", clientName: "", borrowerRepresentative: "" }),
    "ELVEN CAYANAN AND MARIEVIC CAYANAN",
  );
  assert.equal(buildDisclosedTo({ smeLayout: false, borrowerName: "Elven Cayanan", coBorrowerName: "", clientName: "", borrowerRepresentative: "" }), "ELVEN CAYANAN");
  assert.equal(buildDisclosedTo({ smeLayout: true, borrowerName: "x", coBorrowerName: "", clientName: "Acme Inc.", borrowerRepresentative: "Arturo Villanueva" }), "ARTURO VILLANUEVA");
  assert.equal(buildDisclosedTo({ smeLayout: true, borrowerName: "x", coBorrowerName: "", clientName: "Acme Inc.", borrowerRepresentative: "" }), "ACME INC.");
});
