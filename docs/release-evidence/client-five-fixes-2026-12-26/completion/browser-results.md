# Browser completion — five client fixes

December 26, 2026. Actual browser against the locally built candidate at port 3100, connected only to staging `ddsvqjaknuniekygpbdr`. Accounts were signed out between roles. Browser scripts and private credentials remain ignored under `tmp/five-fixes-verification`; no credentials or expiring download URLs belong in this evidence.

## Completed workflow

1. CSA: approved SF and SME appear in In negotiation with count 2. Counteroffer inputs include account opening, advance amount and months. Zero funding with 2 SF months is rejected with required 38,000 before workflow changes. Valid counteroffers clear old votes, return to Committee and leave one active unsigned computation.
2. Committee: save/clear/reload account opening; clear months/amount and restore 2 months, observing the matching net change without principal change. Fresh votes and reapproval for both fixtures.
3. Borrower: during Committee review, no misleading approved-terms prompt and no confirmation action. CSA rediscloses approved terms; the dedicated borrower confirms both, queuing LRA.
4. LRA: starts processing, saves SF account opening from 5,800 to 4,500 with a reason, reloads, generates/reviews revised final sheet. Generates full SF packet on With PDC and SME catalog-selected packet on existing ATM surrender path. The logo failure was reproduced and corrected; generation then succeeds on unchanged pdfmake. Marks QA packets signed in branch.
5. Briefing: actual briefing screen, QA-only search, Conduct briefing and confirmation for each. UAT Super Admin performed this step because the existing Briefer password was invalid. No account credentials or grants were changed.
6. LRA: SF 6 checks encoded and physical collection confirmed; records release and closes each file through confirmation dialogs. Both become loan_active and create Accounting schedules.
7. Accounting: actual AR login verifies first 2 of 6 installments paid, advance credit totals and balances; assigns QA accounts to Collector. Initial aging bucket current recorded. Screenshots/text retained.
8. Collector: own login opens Record payment and Move of payment for each QA account. Each ledger shows two advance credits and correct balance. No new payment/move is submitted.
9. Remedial: after a manual QA-only turnover by AR, own login sees the SF account with the same two credits and 76,000 balance. Manual assignment is setup for role visibility, not a proof of automated aging eligibility.
10. Borrower: own login sees both active-loan ledgers with two advance credits and matching balances.

## Additional counteroffer entry points

The rebuilt app also passed CSA resubmission from `awaiting_confirmation` (already disclosed) and `negotiating_terms` (after the QA borrower's actual online counteroffer). `QA5-20261226-DISCLOSED` and `QA5-20261226-ONLINE` both return to for_approval, pending_disclosure, with zero votes and exactly one unsigned active computation. These entry-point cases clear the advance fields; funded advance behavior is independently covered by both full-release fixtures. [Final state evidence](qa5-final-state.json) and `qa5-counter-source-*.png` retain the result.

## Expected and actual figures

| Fixture | Principal | Total loan | Monthly | Account opening | Advance / months | Net | Balance after release |
|---|---:|---:|---:|---:|---|---:|---:|
| QA5-20261226-SF | 100,000 | 114,000 | 19,000 | 4,500 | 38,000 / 2 | 45,564.98 | 76,000 |
| QA5-20261226-SME | 108,000 | 119,340 | 19,890 | 4,250 | 39,780 / 2 | 53,970 | 79,560 |

[Released schedule evidence](qa5-release-balances.json) records each row. SF final payment dates 01/15/2027–06/15/2027; SME 08/10/2026–01/10/2027. SME's older signed test packet exposed independently recomputed dates; the correction was regression-tested and final context PDFs rendered/visually inspected. Signed history is retained, not rewritten. Corrected final PDFs are `qa5-verified-final-sheet-SF.pdf` and `qa5-verified-final-sheet-SME.pdf`. Both vouchers show account code 5003015 and the appropriate advance amount.

## Fresh post-build SME packet retest

A separate fresh unsigned fixture, `QA5-20261226-SME-DATES`, was confirmed through the actual borrower UI, then processed by LRA using ATM surrender. All six catalog documents (BLRI, Promissory Note, Disclosure Statement, Letter of Intent, Loan Agreement, Cash Voucher) and the final computation sheet generated successfully through the rebuilt app. Downloaded PDFs confirm the corrected payment bounds wherever shown: 08/10/26–01/10/27, and 08/10/2026–01/10/2027 on the final sheet. Account opening 4,250, advance 39,780, net 53,970 and voucher code 5003015 are verified. [PDF checks](fresh-browser-packet-checks.json), [actual browser sheet](qa5-browser-corrected-SME-sheet.pdf), [BLRI](qa5-browser-corrected-SME-blri.pdf). This new release packet remains unsigned/awaiting_signatures; no second Accounting balance was created for it.

Document checks establish generation, these dates and the specified financial fields. They do not certify all existing legal-template wording: the existing Cash Voucher payment-detail heading still says Seafarer for an SME file, and the existing Disclosure template leaves advance/account-opening sublines blank even though the final sheet, BLRI and vouchers show them. Those template-body differences were not changed by this five-report release and remain for separate document-template review. No missing legal/borrower data was invented.

## Fixture and evidence limits

The QA borrower and `QA5-20261226-*` applications are new staging test data. Original templates came from existing UAT fixtures; names/IDs were replaced. Employment contract and 3 prerequisite signed-scan slots per release were seeded with a PDF explicitly marked QA TEST SAMPLE / NO LEGAL EFFECT. These are release preconditions, not real legal documents or an upload-feature test. Documents, signature markers, audit/status history, assignments and in-app notifications are retained. External email was already disabled; no delivery setting was changed. No existing customer's money was edited.

No PDC is excluded. The existing ATM surrender path is used only for coverage. Native Excel, automatic remedial eligibility, all-system lint and production deployment are not claimed. Three existing calculator dependency warnings are documented separately. All final source checks must pass before release review; production approval and smoke checks remain pending.
