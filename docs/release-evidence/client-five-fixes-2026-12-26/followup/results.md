# Final follow-up: warnings, templates and optional checks

December 26, 2026 (Asia/Manila). Candidate `codex/client-five-fixes-release`, based on main `91cd440`. This record supersedes the remaining-warning, optional-skip and template-issue statements in the earlier completion record. Main and production remain unchanged; no push/deployment occurred.

## Results

| Check | Result | Evidence |
|---|---|---|
| Entire suite with external checks enabled | **2,543 passed; 0 failed; 0 skipped**, twice | [First complete pass](followup-all-live-tests.txt), [confirmed run](followup-all-live-tests-confirmed.txt). `npm run test:client-five-fixes:live` runs the entire normal suite plus all 9 formerly gated checks. |
| Full default TypeScript including tests | **Exit 0, zero errors** | [Type log](followup-typecheck.txt); build uses the same default config. No fixture exclusion/ignoreBuildErrors workaround. |
| Final production build | **Exit 0** | [Build log](followup-build.txt). Existing multiple-lockfile advisory remains informational; local output targets staging and must not be deployed as production assets. |
| ESLint on every changed candidate TS/React/script file relative to main | **Exit 0; zero errors; zero warnings**, with `--max-warnings 0` | [Lint log](followup-lint.txt). This is the release scope, not unrelated full-repository lint certification. No new lint suppression was added. |
| Actual calculator hydration / persistence | Passed | [Figures](followup-calculator.json), [screenshot](followup-calculator-reload.png). An unsaved 4,700 account opening survived a real Committee assessment-save/parent refetch with identical computation data. Then 4,600 saved/reloaded and lowered net by 100 without principal change; restored 4,500 and original figures. QA-only computation versions/audit entries retained. |
| Actual LRA template output | Passed | [Cash Voucher](followup-cash_voucher.pdf), [Disclosure](followup-disclosure_statement.pdf), [LRA screenshot](followup-lra-template-generation.png). Existing unsigned `QA5-20261226-SME-DATES` packet regenerated through the actual LRA UI. Signed release records were not regenerated. |
| Cross-engine financial document checks | 8 PDFs passed | [PDF verification](pdf-verification.json). Six current-source Chromium renders cover SF/SME Cash/Check Vouchers and Disclosure, plus two actual LRA pdfmake documents. Correct headings, deductions, code 5003015, net and Disclosure totals verified. Real Chromium PDFs strictly parse, with sorted ID-tree keys/bounds and each key pointing to its owning StructElem. |
| Chromium golden-hash check | Passed, no placeholder | [Pinned hashes](captured-golden.json), [table baseline](golden-table.pdf), [heading baseline](golden-heading.pdf). Initial baselines visually inspected; final metadata-only canonicalization deliberately reviewed before final pin. Tests compare fixed constants and never auto-update them. |
| Every live published template round trip | Passed | Included in both complete logs. All 28 published HTML bodies compared through TipTap/merge; the 1 published Word version validates its actual accessible DOCX ZIP asset. DOCX has no HTML body, so null is explicitly validated instead of passed through HTML serialization. |

## Changes and before/after proof

**Three dependency warnings:** calculator hydration now depends on a value-based saved-computation snapshot, so refreshed object identity cannot erase an unsaved edit while every changed saved field can hydrate. The account cap callback is stable for the active-loan data and correctly listed as a dependency. Schedule preview now includes the selected schedule dependency. [Actual Committee retest](followup-calculator.json) covers preserved edits, recalculation and reload; full strict lint passes.

**Templates:** both Cash and Check Voucher headings now use the segment's loan label instead of hard-coded SEAFARER LOAN. Disclosure's saved other/previous-loan, advance and account-opening deductions are bound to their actual context fields. The non-finance total now includes the repayment/account-opening deductions printed in item 4. The new regression failed before the fix: expected 54,330 for its mixed-deduction fixture, actual 10,000; it now passes. [Before](disclosure-before.txt), [after](disclosure-after.txt).

Actual SME output shows Business Loan, advance **39,780**, account opening **4,250**, non-finance total **54,030**, net **53,970**. SF current-source output shows Seafarer Loan, advance **38,000**, account opening **4,500**, non-finance total **54,435.02**, net **45,564.98**. Cash and Check Voucher account code remains **5003015**. The Disclosure's unrelated fields with no source data remain blank; no legal/borrower data was invented. Both pages of the actual Disclosure and each delivered image were inspected.

**Intermittent reproducibility:** enabling the entire external suite together exposed an ID-allocation permutation missed by earlier repeated runs. Two otherwise identical PDFs differed in only four accessibility metadata bytes. Canonical IDs now follow stable owner-object order, with name entries re-sorted while retaining references and byte count, and leaf bounds updated. The regression fails before and passes after ([before](permuted-ids-before.txt), [after](permuted-ids-after.txt)). Actual rendered document trees were also validated. No page content, signatures or historical PDFs were rewritten.

## Staging template publication and release assets

[Publication receipts](template-followup-receipts.json): staging Check Voucher v2, Cash Voucher v2, Disclosure Statement v6. These were new draft versions published through the authenticated Admin API in egolite; no existing draft was overwritten. Prior published bodies were archived/preserved. The shared HTML renderer is still pdfmake; no renderer configuration changed.

Reviewed portable HTML assets and source/corrected hashes: [template manifest](../../../release-assets/client-five-fixes-html/manifest.json). Production needs these three HTML templates **as new production-local versions**, in addition to the existing packaged final-sheet DOCX. Verify production's current body diff and matching code before publication. Do not copy staging IDs/version numbers or blindly replace intervening production legal edits. This follow-up needs no additional schema migration; the two original reviewed migrations remain the database release scope.

## Boundaries

Browser accounts were signed out and the task space closed. The candidate server was stopped after QA. Committee QA values were restored; assessment-save audit and computation versions remain. New template versions and regenerated unsigned QA documents remain on staging. Existing released/signed customer history, production data and main refs were not changed. No external message was sent.

The scoped checks pass. Production approval, the two migrations, four template publications, authorized main push/deployment and post-deployment smoke checks remain pending. Native Excel parity beyond this scope and final client/legal acceptance are not claimed. Use [the Claude prompt](../../../claude-verify-five-client-fixes-prompt-2026-12-26.md) for an independent fresh egolite review, not a guaranteed bug-free certificate.
