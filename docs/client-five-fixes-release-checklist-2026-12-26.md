# Five client reports: release preparation checklist

Updated December 26, 2026 (Asia/Manila). Candidate branch: `codex/client-five-fixes-release`, based on main `91cd440`. This is a local release candidate connected to staging Supabase `ddsvqjaknuniekygpbdr`. Main Git and production Supabase have not been changed.

The client reports are **2, 3, 4, 5 and 6** from the December 3–4 reports, captured in `output/bug-reports/bug-report-checklist-2026-12-08.md` in the original workspace. Report 3 contains two corrections; reports 4 and 5 describe the same advance-payment problem. Report 1, **No PDC**, is excluded. Original report text and historical evidence remain unchanged in that source checklist.

## Implementation and verification

| Report | Reported problem and resulting behavior | Current evidence | Status |
|---|---|---|---|
| 2 — Final Computation Sheet | The old sheet differed from the client's form. The candidate uses one set of active figures, with the client's Terms/Interest, Deduction and Summary sections; distinct Seafarer and SME layouts; account-opening and advance lines. | Generator/context regression tests; fresh SF and SME PDFs rendered with the real context loader and Gotenberg. The packaged Word template matches staging storage byte for byte. | Implemented; local render verified. Production publication and client acceptance pending. |
| 3a — In negotiation | Approved files awaiting negotiation/disclosure were omitted. Approved status now belongs to the shared count/filter status set. | Queue regression tests. Prior staging browser evidence is retained in the original checklist; the current live queue contains no approved fixture, so this run does not claim a fresh positive browser-count test. | Implemented; automated verification passed. |
| 3b — CSA counteroffer | CSA could not recalculate approved, unsigned terms. The candidate recalculates, resets disclosure, returns the file to Committee and clears old votes, with an unsigned active computation. | Eligibility tests, persistence tests, successful and forced-failure SQL checks on staging. Real CSA browser session: signed-file POST returns 400. | Implemented; service/database verification passed. The new atomic path has not completed a fresh positive browser voting/disclosure loop. |
| 4 — Advance payment | Staff can enter the amount and, for monthly schedules, the first N months to settle. Deduction and paid-installment credits must agree exactly in centavos. N must be less than terms. | Amount/months and discount regressions; CSA, Committee and LRA service paths; SF, SME and Individual cases; release rejects mismatched saved computations before creating AR. Existing ledger/voucher tests pass. | Implemented; automated verification passed. Earlier staging release/collector checks are retained, not rerun in full. |
| 5 — Advance screenshot | This is the supporting screenshot for report 4, rather than a separate calculation rule. The advance uses voucher account code `5003015`. | Same implementation as report 4; voucher/context and ledger regressions; fresh SME PDF includes Advance Payment. | Covered by report 4. |
| 6 — Account opening | Staff can enter and clear the amount. It reduces proceeds; Seafarer Net less security no longer grosses up the principal for other deductions. | Payload/engine regressions; fresh SF PDF shows 5,800.00 account opening and 98,902.77 net. Actual CSA login sees all three deduction controls. | Implemented; automated and local document checks passed. Manual bank/entry-type policy remains as previously chosen. |

The user previously chose the first-N-months behavior on December 21; it is not behavior provided by the client's Excel. Amount-only entries with zero months remain compatible deductions and do not mark installments paid. Months are unavailable on non-monthly schedules. The amount is checked again after changes to terms/rates/discounts; a mismatch produces the required amount rather than silently crediting unfunded installments.

## Corrections made during release preparation

- Advance calculations now validate the deducted amount against the first N actual monthly payments, including origination discounts, before deactivating a computation. Release repeats the check on the real schedule before inserting the AR account.
- AR's initial insert stores the reduced outstanding balance; the unchecked separate balance update was removed.
- CSA counteroffer computation and workflow changes now run in **one database transaction**. A failed computation insert restores the old active computation, application, disclosure and votes. The function uses invoker security and is executable only by the service role; the API retains the two permission checks.
- The new rounding-test imports no longer use unsupported `.ts` suffixes.
- The five baseline unit failures were test-harness issues: three fixed-date scenarios now mock the clock, one workbook assertion now matches the supplied fixture, and one migration-body comparison normalizes Windows line endings. Production behavior and historical migration bodies were not changed by those repairs.
- Production builds use `tsconfig.build.json`, which extends the existing config and excludes test fixtures. Application type checking remains enabled. The regular `tsconfig.json` still includes `.mts`; its existing fixture type errors have **not** been declared fixed or hidden from the full type-check report. `npm test` still runs the complete existing `.mts` test suite.
- The calculator's ordinary rate-history event handler was renamed from a misleading `use...` name; this removes an existing Hooks lint error without changing its behavior. Three pre-existing dependency warnings remain in that component.

## Verification record

See [verification results](release-evidence/client-five-fixes-2026-12-26/verification-results.md) and [database checks](release-evidence/client-five-fixes-2026-12-26/database-verification.json). Commands and final counts are recorded there after the last code edit.

Fresh document evidence: [SF PDF](release-evidence/client-five-fixes-2026-12-26/final-computation-SF.pdf), [SME PDF](release-evidence/client-five-fixes-2026-12-26/final-computation-SME.pdf), [template byte comparison](release-evidence/client-five-fixes-2026-12-26/template-render-verification.json). Exported identities were replaced with QA labels; financial data comes from the real staging context loader. Rendering wrote local files only, not document rows or uploaded artifacts.

Browser evidence: [CSA deduction fields](release-evidence/client-five-fixes-2026-12-26/csa-role-fields.png). Input visibility is not proof of saved values. No valid financial computation was submitted in that browser run; the signed-file rejection changed no loan fields. Unsaved field edits were discarded and test sessions signed out. The SQL counteroffer scenarios ran inside an outer rollback; no fixture changes or notifications were retained. The new function migration remains installed on staging.

Historical evidence under `output/e2e-2026-12-22/`, `output/qa-smoke-2026-12-20/` and `output/bug-reports/` in the original workspace supports earlier behavior only. This run did not repeat native Excel calculations, full releases, borrower/remedial/aging screens, or the entire Committee vote/disclosure/signing cycle after the new transactional save. Client layout acceptance and the original 18,067.40 versus 18,067.41 case still require the client's inputs/confirmation. The previously documented seven broader calculator differences are not resolved by this release.

## Production prerequisites, verified read-only

Production project `acopcwlhkovssjnrqygk`, through the **Main Loanstar** connection:

- [x] Project identity and read access verified.
- [x] `doc_render_engine = chromium`; Gotenberg URL is configured. No production setting was changed. Endpoint health and a deployed production render still require smoke verification.
- [x] Confirmed `advance_paid_amount` is absent and the atomic counteroffer function is absent.
- [x] Confirmed published `final_computation_sheet` is HTML **v1**. Uploading the staging v5 file will create a production-local version number; do not force the number 5 or copy staging row/storage IDs.
- [x] Aggregate historical-data check: 79 computation rows; no active positive account-opening values and no positive advance amount/month values. No production computation was recalculated or repaired.
- [ ] Apply the **two exact migrations** in the handover, after release approval.
- [ ] Upload [the packaged Word template](release-assets/final-computation-sheet-v5.docx) as a draft through Admin. Validate/preview it with the matching candidate; publish with the code rollout, not against old code ahead of validation.
- [ ] Complete release approval, main merge/push and application deployment.
- [ ] Smoke-test the deployed production application. A Git push alone does not establish deployment.

Staging's HTML-render setting is still `pdfmake`. Fresh Word-template PDF rendering succeeds through Gotenberg's separate LibreOffice route; that does not prove HTML release documents work on pdfmake. LS-DEF-014 remains an environment-dependent release blocker wherever HTML rendering fails. Production's Chromium setting removes that specific known configuration mismatch but does not replace a production smoke test.

## Release boundary and client wording

The local build and automated results support the tested candidate. They are not a claim of 100% correctness, full-system certification, production deployment or client sign-off. Unchecked items above must remain unchecked.

Suggested client update after describing the development status: “The computation sheet, negotiation count, CSA counteroffer, advance payment and account-opening changes have been prepared and checked in the test environment. Advance deductions now match the installments marked paid. Production release and final verification are still pending.”
