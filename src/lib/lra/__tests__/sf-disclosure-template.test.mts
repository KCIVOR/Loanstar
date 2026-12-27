import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import PizZip from "pizzip";

import type { BorrowerProfile } from "../../borrowers/types";
import type { BlriData } from "../blri-data";
import { buildReleaseTemplateContext } from "../template-context";
import { mergeDocxTemplate } from "../../documents/render/docx-merge";

// The Seafarer Disclosure Statement (`disclosure_statement_sf`) printed rows
// d, f, g and i blank while "Total Non-Finance charges" included them
// (staging retest 2026-12-27, AN300026 and AN300028). This pins the corrected
// docx that is uploaded in Admin as v2.
const DOCX_URL = new URL(
  "../../../../docs/release-assets/disclosure-statement-sf-v2.docx",
  import.meta.url,
);

const BORROWER = {
  borrowerNo: "BN300001",
  presentAddress: { street: "1 QA Street", city: "Manila" },
  manningAgency: { name: "QA Agency" },
  picWork: { vessel: "QA Vessel" },
  financial: { bankName: "QA Bank", accountNumber: "0000000000" },
} as unknown as BorrowerProfile;

function blri(particulars: BlriData["particulars"]): BlriData {
  return {
    loanAccountNo: "LA300001",
    borrowerName: "QA Borrower",
    principal: 100000,
    totalInterest: 11940,
    totalLoan: 111940,
    monthlyAmortization: 18656.67,
    terms: 6,
    firstPaymentDate: "01/15/27",
    installmentDayOrdinal: "15th",
    particulars,
    pdcSchedule: [],
  };
}

const COMPUTATION = { netReleased: 47105.75, releaseDate: "2026-12-27" };

function documentText(docx: Buffer): string {
  const xml = new PizZip(docx).file("word/document.xml")!.asText();
  return xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

test("SF disclosure docx has a merge tag on rows d, f, g and i", () => {
  const xml = new PizZip(readFileSync(DOCX_URL)).file("word/document.xml")!.asText();
  const text = xml.replace(/<[^>]+>/g, "");
  for (const tag of [
    "{{otherLoanDeduction}}",
    "{{previousLoanDeduction}}",
    "{{advancePaymentDeduction}}",
    "{{accountOpeningDeduction}}",
  ]) {
    assert.ok(text.includes(tag), `${tag} missing from the SF disclosure docx`);
  }
});

test("SF disclosure prints the four deduction rows next to the total", () => {
  const ctx = buildReleaseTemplateContext(
    blri([
      { label: "Processing Fee", amount: 6000, accountCode: "5003010" },
      { label: "Other Loan - QA", amount: 1111.11, accountCode: "5003099" },
      { label: "Previous Loan Balance", amount: 2222.22, accountCode: "1100001" },
      { label: "Advance Payment", amount: 3333.33, accountCode: "5003015" },
      { label: "Account Opening", amount: 4444.44, accountCode: "5003016" },
    ]),
    COMPUTATION,
    BORROWER,
    "with_pdc",
  );
  const text = documentText(mergeDocxTemplate(readFileSync(DOCX_URL), ctx));
  for (const amount of ["1,111.11", "2,222.22", "3,333.33", "4,444.44"]) {
    assert.ok(text.includes(amount), `${amount} not printed on the SF disclosure`);
  }
});

test("SF disclosure leaves the four rows blank and still merges when they are zero", () => {
  const ctx = buildReleaseTemplateContext(
    blri([{ label: "Processing Fee", amount: 6000, accountCode: "5003010" }]),
    COMPUTATION,
    BORROWER,
    "with_pdc",
  );
  assert.equal(ctx.otherLoanDeduction, "");
  assert.equal(ctx.previousLoanDeduction, "");
  assert.equal(ctx.advancePaymentDeduction, "");
  assert.equal(ctx.accountOpeningDeduction, "");
  assert.doesNotThrow(() => mergeDocxTemplate(readFileSync(DOCX_URL), ctx));
});
