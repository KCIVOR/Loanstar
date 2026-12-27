# SME Disclosure Statement: monthly amount on the "Payable in N months at" line Implementation Plan

**Goal:** On an SME or Individual loan, the Disclosure Statement prints the monthly installment amount on the line "(Payable in N months at ___)".
**Root cause:** In the published docx `disclosure_statement` v7, the blank after "months at" is an old Excel LINK field whose saved result is a single space, with no merge tag. v6 (HTML) printed `{{monthlyAmortization}}` there; the docx conversion in v7 dropped it.
**Approach:** Put `{{monthlyAmortization}}` into that blank in the SME docx, upload it in Admin as a new draft, publish it as v8 on staging, and regenerate. No application code, schema or data changes.
**Tech stack:** Next.js 16.2.10, TypeScript, docxtemplater / pizzip (`package.json:37`), Gotenberg render, Supabase (templates in `document_templates` / `document_template_versions`, docx in Storage). Tests: `node --import tsx --test "src/lib/**/__tests__/*.mts"` (`package.json:10`).
**Source:** Staging retest `output/reports/claude-five-fixes-2026-12-27/RESULT.md`, defect 2. Expected result: the monthly amount (82,080.00 on the test file) prints on that line. Confirmed 3 of 3 on fresh SME file AN300029, plus the first sighting on AN300027.

## Open questions (resolve before implementing)

| # | Question | Why it matters | Recommended answer |
| --- | --- | --- | --- |
| 1 | Should the line read "at Php 82,080.00" or "at 82,080.00"? | The SF disclosure and the old SME v6 read "at Php <amount>"; the v7 docx has a separate "Php" label after the closing bracket that belongs to the total column, not to this amount. | "at Php 82,080.00", matching v6 and SF. |
| 2 | Who publishes v8 on production, and when? | Staging v7 is byte-identical to `docs/release-assets/disclosure-statement-production-v13.docx` (checked below), so production very likely has the same defect. Production was not accessed here. | You upload v8 in Admin on production after staging passes. This plan does not touch production. |
| 3 | Should unsigned SME disclosures that already exist be regenerated? | Existing documents keep the blank amount until regenerated. Signed ones must not be replaced. | Regenerate unsigned ones only, with the existing "Regenerate" control. |

---

## Live database/system validation: 2026-12-27

Read-only; no data changed. Staging project `ddsvqjaknuniekygpbdr` only.

- `disclosure_statement` versions: v1 to v6 html (archived; v6 published 2026-12-26), v7 docx published 2026-12-27. Body text check on the html versions: v1, v3, v4, v5, v6 contain `monthlyAmortization` and "Payable in"; v2 has no `monthlyAmortization`; v7 is docx (no body). Query on `document_template_versions` joined to `document_templates`.
- Template settings: `disclosure_statement` has `sme_generation=always`, `seafarer_generation=hidden` (same query family as the SF plan). SME and Individual are served by this one template.
- **Staging v7 equals the production file.** I downloaded staging v7 through the Admin "Get download link" (read-only) and compared `word/document.xml` with `docs/release-assets/disclosure-statement-production-v13.docx`: identical (127,773 characters each). The earlier "UNVERIFIED" is therefore resolved for staging.
- Reproduction: AN300029 Disclosure generated once and regenerated twice; all three PDFs show "(Payable in 6 months at _ )" with no amount, while rows g = 205,200.00 and i = 4,500.00 and the line total 615,600.00 print. Evidence: `evidence-fresh-retest/sme3-run1-3.pdf`, `sme3-run1-3-p1.png`.
- **Production version confirmed (2026-12-27, by a separate read-only comparison done by the user's other tool, files saved in `output/reports/disclosure-template-comparison-2026-12-27/`).** Production `disclosure_statement` v13 is byte-identical to staging v7 and to `docs/release-assets/disclosure-statement-production-v13.docx` (checked here by comparing `word/document.xml`). Production therefore has the same blank after "months at" and needs the same fix. Production `disclosure_statement_sf` is still v1 (the old file with no tags on rows d, f, g, i), and `vienovo_disclosure_statement` v1 is identical on both projects.

## Audit findings

1. **Where the blank is.** In v7's `word/document.xml`, the line reads: `{{totalInstallmentPayments}}` (LINK `SME!R8C125`), "(Payable in", `{{installmentCount}}` (LINK `SME!R1C130`), "months" (LINK `SME!R18C119`), " at ", then a LINK field `SME!R16C116` whose saved result is `" "`, then ")" and a separate "Php". The merge tags are saved as the results of Excel LINK fields, which is how the other tags in this file work. Only this one field has no tag.
2. **Prior representation (canonical wording).** `docs/release-assets/client-five-fixes-html/disclosure_statement.html:48` (the v6 HTML): `Payable in {{installmentCount}} months at Php {{monthlyAmortization}}`. The SF template carries `{{monthlyAmortization}}` on the same line.
3. **Value source.** `monthlyAmortization: formatMoney(blri.monthlyAmortization)` at `src/lib/lra/template-context.ts:401`, listed in the admin sample fields at `src/lib/documents/templates/fields.ts:199`. Because it is already in the sample catalog, Admin's upload validation accepts the tag.
4. **Writers and readers.** Only the docx changes. Reader: release document generation resolves the published template by slug and merges it (`src/lib/documents/templates/service.ts` `getPublishedTemplate`; `src/lib/documents/render/docx-merge.ts:36` `mergeDocxTemplate`). `disclosure_statement` is in the release lists at `src/lib/lra/release-documents.ts:122` and `:194`.
5. **Variants.**

| Variant | Template | Monthly tag on the line? | Change needed |
| --- | --- | --- | --- |
| SME and Individual | `disclosure_statement` v7 | No | Yes (this plan) |
| Seafarer | `disclosure_statement_sf` v2 | Yes (`{{monthlyAmortization}}`) | No |
| SME Vienovo | `vienovo_disclosure_statement` v1 (same on staging and production) | No: the line reads "( installments of Php )" with no tag, and rows g and i are a literal "-" | Out of scope here. The template is `hidden` for both segments, so it is not generated today (comparison report). Raise it only if it is switched on. |

6. **Prior decisions.** The SF tracker (`docs/document-fidelity/sf-template-tracker.md:8`) says SF and SME templates stay separate, so the SME fix goes into the SME file only. The docx tagging rules are in `.claude/skills/docx-template-tagging/SKILL.md`: tag only the `{{field}}` text, keep Word's run formatting, and verify with `mergeDocxTemplate` plus a rendered page.
7. **Merge-engine behaviour.** `mergeDocxTemplate` throws on a tag that resolves to nothing (`src/lib/documents/render/__tests__/docx-merge.test.mts:89`). `monthlyAmortization` is always present in the context.
8. **Authorization.** Template publishing is the Admin function (`src/app/api/admin/document-templates/[id]/docx-draft/route.ts`); not changed. RLS on the template tables was not audited because no policy or role changes.

---

## Scope and constraints

### In scope
- One new docx version of `disclosure_statement` (SME and Individual): the blank after "months at" gets `{{monthlyAmortization}}` (with "Php " in front, per open question 1).
- A stored copy `docs/release-assets/disclosure-statement-sme-v8.docx` for traceability.
- One regression test.
- Staging verification only.

### Out of scope: do not change
- `disclosure_statement_sf`, `vienovo_disclosure_statement` and every other template.
- Application code, schema, migrations, settings and data.
- Other blank or odd items on the same SME page (for example "Representative", Security Fee 0.00): not part of this defect.
- Signed or released documents: not regenerated or replaced.
- Production and `main`.

### Non-negotiable safety constraints
- Staging only: Supabase `ddsvqjaknuniekygpbdr` and `https://loanstar-live-test.vercel.app`.
- Publishing a template version is a visible, shared change: do it only after the user approves.
- Do not change any other text, table, font, margin or paper size. The page must stay one page, 8.5 x 13.
- Test documents carry "QA TEST SAMPLE - NOT A SIGNED LOAN DOCUMENT - NO LEGAL EFFECT" where text is entered.

### Contract

No request or response shape changes. Rendering rule: the line prints `Payable in {{installmentCount}} months at Php {{monthlyAmortization}}`.

| Case | Actor | Input | Required outcome |
| --- | --- | --- | --- |
| Happy path, monthly | LRA | SME file, monthly 82,080.00, 6 months | "(Payable in 6 months at Php 82,080.00 )" |
| Larger amount with centavos | LRA | Monthly 102,605.05 | Prints "102,605.05", stays on one line |
| Non-monthly frequency | LRA | Semi-monthly SME file | Prints the per-installment amount from the same field; checked on one fresh file |
| Individual segment | LRA | Individual file | Same as SME |
| Regenerate an unsigned SME disclosure | LRA | Existing file | New PDF shows the amount |
| Signed or released document | LRA | Existing signed disclosure | Unchanged |
| Seafarer file | LRA | AN300028-type file | Unchanged from SF v2 |
| Direct DB write by non-staff role | Not applicable | Not applicable | No new write path; template tables change only through Admin publish |
| Historic / NULL data | LRA | Computation with a zero monthly | Prints "0.00" or blank per `formatMoney`; no error |

## Files

| File | Change | Responsibility |
| --- | --- | --- |
| `docs/release-assets/disclosure-statement-sme-v8.docx` | Create | Corrected SME docx kept for traceability; the file uploaded in Admin |
| `src/lib/lra/__tests__/sme-disclosure-template.test.mts` | Create | Regression test: the docx carries the tag and merges the amount onto the "Payable in" line |
| `docs/sme-disclosure-monthly-amount-implementation-plan.md` | Create | This plan |

Admin publish of `disclosure_statement` v8 on staging is a data change through the existing UI, not a repo file.

## Phase 0: Failing test first

### Task 0.1: SME disclosure docx carries the monthly tag
**File:** `src/lib/lra/__tests__/sme-disclosure-template.test.mts` (matches `src/lib/**/__tests__/*.mts`, `package.json:10`). Copy the harness of `src/lib/lra/__tests__/sf-disclosure-template.test.mts` (commit `1ec88f4`).
- [ ] Write the test. It unzips the docx with `PizZip`, strips tags from `word/document.xml`, asserts the text contains `{{monthlyAmortization}}`; then calls `mergeDocxTemplate` (`src/lib/documents/render/docx-merge.ts:36`) with a context from `buildReleaseTemplateContext` where `monthlyAmortization` is 82,080 and asserts the merged text contains `at Php 82,080.00`. A second case with a 6-figure amount with centavos (102,605.05) asserts it prints.
- [ ] Run: `node --import tsx --test src/lib/lra/__tests__/sme-disclosure-template.test.mts`
- [ ] Expected: FAIL because the docx file does not exist yet.

## Phase 1: Tag the SME docx

### Task 1.1: Insert the tag
**File:** `docs/release-assets/disclosure-statement-sme-v8.docx`
- [ ] Start from `docs/release-assets/disclosure-statement-production-v13.docx` (identical to staging v7).
- [ ] In `word/document.xml`, find the LINK field with `SME!R16C116` that sits after " at " in the "Payable in" line. Replace its saved result `<w:t> </w:t>` with `<w:t xml:space="preserve">Php {{monthlyAmortization}}</w:t>`, keeping the run properties. Do not touch the other fields. (If the tag is split across runs in a rendered check, convert this one field to a plain run as in step 5 of the tagging skill.)
- [ ] Run the Phase 0 test → Expected: PASS.

**Phase constraints:** no other text, field or layout change; the file must still open and merge with every existing tag.

### Task 1.2: Upload and publish on staging (needs user approval)
- [ ] Admin → Document Templates → Disclosure Statement (`disclosure_statement`, template id from `document_templates`) → upload `disclosure-statement-sme-v8.docx` as the draft; use "Preview PDF" to check one page.
- [ ] Publish as v8 on **staging** only.
- [ ] Read-only check: v8 `published`, v7 `archived`; `disclosure_statement_sf` still v2.

## Phase last: Regression verification and rollout

- Focused test, then the `lra` and `docx-merge` test folders: `node --import tsx --test src/lib/lra/__tests__/*.mts src/lib/documents/render/__tests__/docx-merge.test.mts`.
- Full suite, lint, typecheck, build: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` (no app code changes; they must stay at their current results).
- Staging smoke (LRA, hosted staging, egolite with screenshots):

| Role | Variant | Action | Expected |
| --- | --- | --- | --- |
| LRA | Fresh SME file AN300029 (unsigned, `release_signing`) | Regenerate the Disclosure twice | Amount 82,080.00 prints on the "Payable in 6 months at" line both times; one page; rows g and i still print |
| LRA | Fresh Individual file | Generate the Disclosure | Same as SME |
| LRA | Fresh Seafarer file | Generate the Disclosure | Unchanged from SF v2 |
| LRA | Existing signed SME disclosure | Open | Unchanged |

- Production: a separate step, done by the user in Admin after staging passes (open question 2).

## Rollback

1. In Admin, upload the previous file (`disclosure-statement-production-v13.docx`) as a new draft and publish it. Never edit an applied version in the database.
2. Regenerate affected unsigned documents.
3. Documents generated under v8 stay valid; they only show one more value.

## Commit

Branch: `staging` (never `main`). Only when the user asks.
`git add docs/release-assets/disclosure-statement-sme-v8.docx src/lib/lra/__tests__/sme-disclosure-template.test.mts docs/sme-disclosure-monthly-amount-implementation-plan.md`
Message: `Print the monthly amount on the SME disclosure "Payable in" line`, ending with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Self-review

1. **Contradictions:** None. The plan changes only the SME docx; SF and Vienovo templates are out of scope everywhere in the document.
2. **Goal reachability:** Existing rows: documents already generated keep the blank until regenerated (open question 3). Future rows: every SME and Individual disclosure generated after v8 is published uses v8, through the single slug route (`release-documents.ts:122,194`). Production stays on its current version until the user publishes (open question 2).
3. **Bypass:** No new write path. Template publishing stays in Admin. The value comes from the existing context key.
4. **Existence:** Re-checked this turn: `src/lib/lra/template-context.ts:401`; `src/lib/documents/templates/fields.ts:199`; `src/lib/lra/release-documents.ts:122,194`; `src/lib/documents/render/docx-merge.ts:36`; `src/lib/documents/render/__tests__/docx-merge.test.mts:89`; `docs/release-assets/client-five-fixes-html/disclosure_statement.html:48`; `docs/release-assets/disclosure-statement-production-v13.docx`; the SF test `src/lib/lra/__tests__/sf-disclosure-template.test.mts` (commit `1ec88f4`); `.claude/skills/docx-template-tagging/SKILL.md`. The LINK field id `SME!R16C116` was read from the v13 XML.
5. **Consistency:** The Files table, the phases and the commit list name the same three files. The test path matches the runner pattern.
6. **Duplication:** No second source of truth; the existing `monthlyAmortization` key is reused.
7. **Placeholders:** None left. Open items are labelled as questions or UNVERIFIED (production version, Vienovo template).

Audit sections not applicable: C (no column data involved), D (no role or RLS change). Authorization of the Admin publish route was not audited.
