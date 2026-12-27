import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import PizZip from "pizzip";

import type { BorrowerProfile } from "../../borrowers/types";
import type { BlriData } from "../blri-data";
import { buildReleaseTemplateContext } from "../template-context";
import { mergeDocxTemplate } from "../../documents/render/docx-merge";

// The SME / Individual Disclosure Statement (`disclosure_statement`) printed
// "(Payable in 6 months at ___ )" with no monthly amount (staging retest
// 2026-12-27, AN300027 and AN300029). This pins the corrected docx that is
// uploaded in Admin as v8.
const DOCX_URL = new URL(
  "../../../../docs/release-assets/disclosure-statement-sme-v8.docx",
  import.meta.url,
);

const BORROWER = {
  borrowerNo: "BN300001",
  presentAddress: { street: "1 QA Street", city: "Manila" },
  manningAgency: { name: "QA Agency" },
  picWork: { vessel: "QA Vessel" },
  financial: { bankName: "QA Bank", accountNumber: "0000000000" },
} as unknown as BorrowerProfile;

function blri(monthlyAmortization: number): BlriData {
  return {
    loanAccountNo: "LA300001",
    borrowerName: "QA Borrower",
    principal: 540000,
    totalInterest: 75600,
    totalLoan: 615600,
    monthlyAmortization,
    terms: 6,
    firstPaymentDate: "01/15/27",
    installmentDayOrdinal: "15th",
    particulars: [{ label: "Processing Fee", amount: 35464, accountCode: "5003010" }],
    pdcSchedule: [],
  };
}

const COMPUTATION = { netReleased: 280300, releaseDate: "2026-12-27" };

// Word LINK fields keep their instruction text in <w:instrText>; only the
// visible text (field results included) is what prints.
function visibleText(xml: string): string {
  return xml
    .replace(/<w:instrText[^>]*>[^<]*<\/w:instrText>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ");
}

function mergedText(monthly: number): string {
  const ctx = buildReleaseTemplateContext(blri(monthly), COMPUTATION, BORROWER, "with_pdc");
  const docx = mergeDocxTemplate(readFileSync(DOCX_URL), ctx);
  const xml = new PizZip(docx).file("word/document.xml")!.asText();
  return visibleText(xml);
}

test("SME disclosure docx has {{monthlyAmortization}} after 'months at'", () => {
  const xml = new PizZip(readFileSync(DOCX_URL)).file("word/document.xml")!.asText();
  const text = visibleText(xml);
  assert.ok(text.includes("{{monthlyAmortization}}"), "monthlyAmortization tag missing");
  assert.ok(/months at Php \{\{monthlyAmortization\}\}/.test(text), "tag must follow 'months at Php'");
});

test("SME disclosure prints the monthly amount on the Payable-in line", () => {
  assert.match(mergedText(82080), /Payable in 6 months at Php\s*82,080\.00/);
  assert.match(mergedText(102605.05), /Payable in 6 months at Php\s*102,605\.05/);
});
