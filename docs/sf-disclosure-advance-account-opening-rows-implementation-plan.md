# SF Disclosure Statement: Advance Payment and Bank Account Opening rows Implementation Plan

**Goal:** On a Seafarer loan, the Disclosure Statement prints the Advance Payment (row g) and Bank Account Opening (row i) amounts, so the non-finance rows add up to the printed total.
**Root cause:** The Seafarer template `disclosure_statement_sf` v1 has no merge tag on rows g and i (the local source file has tags only for `securityFee`, `processingFee`, `notaryFee`, `docStamp`, `adminCost` in that block). The tag fix for the five client fixes was made to the shared SME template `disclosure_statement`, not to the SF one. The data is already supplied: `advancePaymentDeduction` and `accountOpeningDeduction` (`src/lib/lra/template-context.ts:221,225`).
**Approach:** Add `{{advancePaymentDeduction}}` and `{{accountOpeningDeduction}}` to rows g and i of the SF Disclosure docx, upload it as a new draft in Admin, publish it as v2 on staging, and regenerate. No application code, schema or data changes.
**Tech stack:** Next.js 16.2.10, TypeScript, docxtemplater / pizzip (`package.json:37`), Gotenberg render, Supabase (templates in `document_templates` / `document_template_versions`, docx in Storage). Tests: `node --import tsx --test "src/lib/**/__tests__/*.mts"` (`package.json:10`).
**Source:** Staging retest `output/reports/claude-five-fixes-2026-12-27/RESULT.md`, defect 1 (E5). Expected result: "rows g and i populated". Reproduced 3 of 3 on AN300028 plus the first sighting on AN300026.

## Open questions (resolve before implementing)

| # | Question | Why it matters | Recommended answer |
| --- | --- | --- | --- |
| 1 | **DECIDED 2026-12-27 by the user: tag all four rows (d, f, g, i).** Question was: also tag rows d (Other Loan) and f (Payment for Previous Loan)? | They are the same defect: the SF source has no tag for them either, while `nonFinanceCharges` includes any value. The keys `otherLoanDeduction` and `previousLoanDeduction` already exist (`template-context.ts:220,222`) and print blank when zero. | Decided: yes. The conditional wording in Phase 0 and Phase 1 now applies in full (all four tags). |
| 2 | Who publishes v2 on production, and when? | This plan is staging only. Production publishing is a manual Admin action (tracker: "Published in Admin by Rovick"). | You publish on production after staging passes. This plan does not touch production. |
| 3 | Should already-generated, unsigned SF disclosures be regenerated? | Existing documents keep the old blank rows until regenerated. Signed ones must not be replaced. | Regenerate unsigned ones only, using the existing "Regenerate" control. Leave signed and released ones as they are. |

---

## Live database/system validation: 2026-12-27

Read-only; no data changed.

- `disclosure_statement_sf`: one version, v1, `status=published`, `format=docx`, has a docx path, published 2026-12-27; `seafarer_generation=always`, `sme_generation=hidden`. (Query on `document_templates` joined to `document_template_versions`, staging `ddsvqjaknuniekygpbdr`.)
- `disclosure_statement` (shared): v1 to v6 html archived, v7 published docx 2026-12-27; `seafarer_generation=hidden`, `sme_generation=always`. SME is served by v7, which printed rows g and i correctly (RESULT.md, E6).
- `merge_fields` is `[]` for both published versions, so the tags live only inside the docx.
- Staging active computations with a non-zero advance payment or account opening: 12 Seafarer, 7 SME. Existing Seafarer files are therefore affected on any regeneration.
- Retest reproduction: AN300028 Disclosure generated once and regenerated twice, three PDFs, all with rows g and i blank and `Total Non-Finance charges` 52,894.25 (= 1,990.00 + 6,000.00 + 100.00 + 349.32 + 2,641.59 + 37,313.34 + 4,500.00). Evidence: `evidence-fresh-retest/sf3-run1-0.pdf` to `sf3-run3-0.pdf`.
- UNVERIFIED: that the live staging v1 docx is byte-identical to the local source file below. Verify by downloading v1 from Admin and comparing its tags with step 1.1.

## Audit findings

1. **Template tag inventory (read from the docx XML, not guessed).**
   - Local SF source `C:\Users\Rovick\Desktop\Loan Star Document\SF Tagged\disclosure_statement_sf.docx` has these tags: `borrowerName`, `spouseName` (conditional), `manningAgency`, `address`, `amountFinanced`, `securityFee`, `processingFee`, `notaryFee`, `docStamp`, `adminCost`, `nonFinanceCharges`, `netLoanAmount`, `financeChargeInterest`, `interestRate`, `interestFromMonthYear`, `interestToMonthYear`, `interestMonths`, `totalInstallmentPayments`, `installmentCount`, `monthlyAmortization`, `lenderRepresentative`, `lenderRepresentativeTitle`, `dateReleasedFormatted`. No tag for rows b, d, f, g, i.
   - SME production file `docs/release-assets/disclosure-statement-production-v13.docx` has `otherLoanDeduction`, `previousLoanDeduction`, `advancePaymentDeduction`, `accountOpeningDeduction` on d, f, g, i. This is the pattern to copy. Its diff record is `docs/release-assets/disclosure-statement-production-diff.json` (lines 33 and 43).
2. **Canonical source of the values.** The existing keys, not a new field: `advancePaymentDeduction` and `accountOpeningDeduction` in `loanInformationSlots` (`src/lib/lra/template-context.ts:204-233`), merged into the context at `template-context.ts:648`. A unit test already covers `advancePaymentDeduction` (`src/lib/lra/__tests__/template-context.test.mts:394`).
3. **Writers and readers.** Only the docx template changes. Reader: release document generation resolves the published template by slug (`src/lib/documents/templates/service.ts`, `getPublishedTemplate`) and merges with `mergeDocxTemplate` (`src/lib/documents/render/docx-merge.ts:36`). Slug routing for Seafarer already lists `disclosure_statement_sf` (`src/lib/lra/release-documents.ts:59`, `:195`). No writer of loan data is involved.
4. **Variants.**

| Variant | Template | Rows g and i tagged? | Change needed |
| --- | --- | --- | --- |
| Seafarer | `disclosure_statement_sf` v1 | No | Yes (this plan) |
| SME and Individual (SME flow) | `disclosure_statement` v7 | Yes (RESULT.md E6 PASS) | No |
| Other Seafarer documents (Cash Voucher, Final sheet) | `cash_voucher_sf`, final sheet | Not applicable; they printed the advance and account opening correctly (RESULT.md D8, A1) | No |

5. **Prior decisions.** `docs/document-fidelity/sf-template-tracker.md:8` says each SF template is separate and the shared one is SME-only; so SF fixes go into the `_sf` file, never the shared one. The tracker's "Checks per document" (lines 48-56) apply: tags replace real values, one page, paper 8.5 x 13, no leftover sample data, rendered PDF compared to source.
6. **Merge-engine behaviour.** `mergeDocxTemplate` throws naming a tag that resolves to nothing (test at `src/lib/documents/render/__tests__/docx-merge.test.mts:89`). The two keys always exist in the context (empty string when zero), so adding them does not throw. UNVERIFIED: that an empty-string value does not trigger that throw; the SME v7 already uses the same keys with non-zero values, and the Phase 0 test checks the zero case.
7. **Authorization.** Template publishing is an Admin function (`src/app/admin/document-templates/[id]/page.tsx`, docx upload route `src/app/api/admin/document-templates/[id]/docx-draft/route.ts`). Not changed by this plan. RLS policies on the template tables: not audited because no policy or role changes.

---

## Scope and constraints

### In scope
- One new docx version of `disclosure_statement_sf`: tags added to rows g and i (and d and f if open question 1 is yes).
- A stored copy of the corrected docx under `docs/release-assets/` for traceability, matching how the SME v13 file is kept.
- One regression test.
- Staging verification only.

### Out of scope: do not change
- `disclosure_statement` (SME) v7 and every other template.
- Any application code, schema, migration, setting or data.
- The SME "Payable in 6 months at" blank monthly amount (RESULT.md defect 2). It is a separate item with its own plan. Note for that plan: the SME v13 docx has no `{{monthlyAmortization}}` tag in the "Payable in" line (it uses an Excel LINK field), which may explain it. Which version staging v7 matches is UNVERIFIED.
- Signed or released documents: not regenerated or replaced.
- Production Supabase and the live app.

### Non-negotiable safety constraints
- Staging only: staging Supabase and `https://loanstar-live-test.vercel.app`. Do not touch `main`, production Supabase `acopcwlhkovssjnrqygk` or `https://loanstar.vercel.app`.
- Publishing a template version is a visible, shared change: do it only after the user approves.
- Keep all other cells, fonts, page size (8.5 x 13) and the one-page layout unchanged.
- Test files must say "QA TEST SAMPLE - NOT A SIGNED LOAN DOCUMENT - NO LEGAL EFFECT".

### Contract

No request or response shape changes. Rendering rule: row g prints `advancePaymentDeduction`, row i prints `accountOpeningDeduction` (blank when zero).

| Case | Actor | Input | Required outcome |
| --- | --- | --- | --- |
| Happy path, advance and account opening | LRA | Seafarer file, advance 37,313.34, account opening 4,500 | g = 37,313.34, i = 4,500.00; rows plus others equal 52,894.25 |
| Zero advance, zero account opening | LRA | Both 0 | g and i blank, no error, one page |
| Advance only | LRA | Advance 500, account opening 0 | g = 500.00, i blank |
| Account opening only | LRA | Advance 0, account opening 4,500 | g blank, i = 4,500.00 |
| Regenerate existing unsigned SF disclosure | LRA | Existing file | New PDF shows the rows |
| Signed or released file | LRA | Existing signed disclosure | Unchanged |
| SME file | LRA | AN300027-type file | Unchanged (rows g, i already print) |
| Direct DB write by non-staff role | Not applicable | Not applicable | No new write path is added; template tables are untouched except through Admin publish |
| Historic / NULL data | LRA | Computation with no `other_deductions` | Blank rows, no error |

## Files

| File | Change | Responsibility |
| --- | --- | --- |
| `docs/release-assets/disclosure-statement-sf-v2.docx` | Create | Corrected docx kept for traceability; the file uploaded in Admin |
| `src/lib/lra/__tests__/sf-disclosure-template.test.mts` | Create | Regression test: the docx has the tags and merges them into rows g and i |
| `docs/sf-disclosure-advance-account-opening-rows-implementation-plan.md` | Create | This plan |

Admin publish of `disclosure_statement_sf` v2 on staging is a data change made through the existing UI, not a repo file.

## Phase 0: Failing test first

### Task 0.1: SF disclosure docx carries the row tags
**File:** `src/lib/lra/__tests__/sf-disclosure-template.test.mts` (matches the runner pattern `src/lib/**/__tests__/*.mts`, `package.json:10`)
- [ ] Write the test. It unzips the docx at `docs/release-assets/disclosure-statement-sf-v2.docx` with `PizZip` (same import as `src/lib/documents/render/__tests__/docx-merge.test.mts:4`), reads `word/document.xml`, strips tags, and asserts it contains `{{advancePaymentDeduction}}` and `{{accountOpeningDeduction}}` (and `{{otherLoanDeduction}}`, `{{previousLoanDeduction}}` if open question 1 is yes). It then calls `mergeDocxTemplate` (`src/lib/documents/render/docx-merge.ts:36`) with a context built by `buildReleaseTemplateContext` using the same inputs as `template-context.test.mts:367-398` (advance 500) and asserts the merged text contains `500.00`. A second case with zero values asserts it merges without throwing.
- [ ] Run: `node --import tsx --test src/lib/lra/__tests__/sf-disclosure-template.test.mts`
- [ ] Expected: FAIL because the docx file does not exist yet (before Phase 1).

## Phase 1: Tag the SF docx

### Task 1.1: Insert the tags
**Files:** `docs/release-assets/disclosure-statement-sf-v2.docx`
- [ ] Start from the local source `C:\Users\Rovick\Desktop\Loan Star Document\SF Tagged\disclosure_statement_sf.docx`, after confirming it matches the live v1 (download v1 from Admin and compare its tag list; see UNVERIFIED above). If it differs, start from the downloaded v1 instead.
- [ ] Follow `.claude/skills/docx-template-tagging/SKILL.md` (referenced by `docs/document-fidelity/sf-template-tracker.md:7`): edit `word/document.xml` so that each tag is one unsplit run, placed in the amount position of its row, formatted like the existing `{{securityFee}}` amount (same run properties, same alignment).
- [ ] Do not change any other text, table, font, margin or paper size.
- [ ] Run: `node --import tsx --test src/lib/lra/__tests__/sf-disclosure-template.test.mts` → Expected: PASS.

**Phase constraints:** no change to the shared SME template or to any other `_sf` file.

### Task 1.2: Upload and publish on staging (needs user approval)
- [ ] Admin → Document Templates → `disclosure_statement_sf` → upload `disclosure-statement-sf-v2.docx` as the draft (route `docx-draft`), use the preview (`docx-preview` route) to check one page.
- [ ] Publish as v2 on **staging** only.
- [ ] Manual check: the preview shows rows g and i in place, no overlap, one page.

## Phase last: Regression verification and rollout

- Focused test: `node --import tsx --test src/lib/lra/__tests__/sf-disclosure-template.test.mts`.
- Full suite, lint, typecheck, build: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`. (No app code changes, so these must stay at their current results.)
- Staging smoke (LRA, hosted staging, egolite with screenshots):

| Role | Variant | Action | Expected |
| --- | --- | --- | --- |
| LRA | Fresh SF file, advance 37,313.34 / account opening 4,500 | Generate Disclosure, then regenerate twice | g = 37,313.34 and i = 4,500.00 on all three; total 52,894.25; one page |
| LRA | SF file with advance 0, account opening 0 | Generate Disclosure | g and i blank, no error |
| LRA | SF file with advance only | Generate Disclosure | g filled, i blank |
| LRA | SME file | Generate Disclosure | Unchanged from v7 output |
| LRA | Existing unsigned SF file | Regenerate | Rows appear |

- Data checks after publish (read-only): `document_template_versions` for `disclosure_statement_sf` shows v2 `published`, v1 `archived`; `disclosure_statement` still v7 `published`.
- Production: separate step, done by the user in Admin after staging passes (open question 2).

## Rollback

1. In Admin, re-publish v1 (or upload the previous file as a new version). Do not edit applied versions in the database.
2. Regenerate affected unsigned documents.
3. Documents generated under v2 stay valid; they only show the two extra rows.

## Commit

Branch: `staging` (never `main`). Only when the user asks.
`git add docs/release-assets/disclosure-statement-sf-v2.docx src/lib/lra/__tests__/sf-disclosure-template.test.mts docs/sf-disclosure-advance-account-opening-rows-implementation-plan.md`
Message: `Tag Advance Payment and Bank Account Opening rows in the SF disclosure template`, ending with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Self-review

1. **Contradictions:** None. "No app code change" is consistent with the test being the only code file; the shared SME template is out of scope everywhere.
2. **Goal reachability:** Existing rows: documents already generated keep blank rows until regenerated (open question 3); regenerating after v2 prints them. Future rows: every Seafarer disclosure generated after v2 is published uses v2, via the single slug route (`release-documents.ts:59,195`). Production stays on v1 until the user publishes (open question 2).
3. **Bypass:** No new write path. Template publishing stays in Admin. The values come from the same context the SME template already uses.
4. **Existence:** Re-checked this turn: `src/lib/lra/template-context.ts` lines 204-233, 648; `src/lib/lra/release-documents.ts` lines 59 and 195; `src/lib/documents/render/docx-merge.ts:36`; `src/lib/documents/render/__tests__/docx-merge.test.mts`; `src/lib/lra/__tests__/template-context.test.mts:367-402`; `src/app/admin/document-templates/[id]/page.tsx`; `src/app/api/admin/document-templates/[id]/docx-draft/route.ts` and `docx-preview/route.ts`; `docs/release-assets/disclosure-statement-production-v13.docx` and `-diff.json`; the local SF source file. `buildReleaseTemplateContext` is imported by the existing test; `.claude/skills/docx-template-tagging/SKILL.md` is cited by the tracker and was not opened in this audit (UNVERIFIED).
5. **Consistency:** The Files table, the phases and the commit list name the same three files. The test path matches the runner pattern.
6. **Duplication:** No second source of truth; the two existing context keys are reused.
7. **Placeholders:** None left. The one unknown (empty-string merge behaviour) is labelled UNVERIFIED and covered by a test case.

Audit sections not applicable: C (no column data involved), D (no role or RLS change). Authorization of the Admin publish route was not audited.
