# Review of Claude changes and completion of browser gaps

December 26, 2026 (Asia/Manila). Reviewed code change `d07ddf8` and manifest/handover commit `f6b2a82` on `codex/client-five-fixes-release`. Staging project **ddsvqjaknuniekygpbdr** only. **All requested checks pass. No additional application code fix was required. Nothing pushed, merged, deployed or changed in production.**

## Claude code review

The two page-loading effects are the only application changes since `5ceb3db`: CSA and LRA now schedule their existing `load()` with `setTimeout(..., 0)` and clear that timer in cleanup. This defers the initial request by one task; the existing loading/error handling and CSA stale-load sequence guard remain. The cleanup cancels a request that has not started; it is not a claim that an already-running network request is aborted. No finance, permissions, workflow or document calculation code changed.

Actual egolite CSA pages loaded for both new fixtures. LRA pages loaded and reloaded on the closed QA6 SF record, the unsigned QA5 SME record, and both fresh QA7 files after borrower confirmation. Each rendered the correct application and figures. Source review and those runtime checks found no regression requiring another code change. Prior notes about narrow lint exceptions are historical: Claude removed those two exceptions.

## Completed browser checks

| Case | Actual result | Evidence |
|---|---|---|
| Disclosure amount-column concern, SF | **Not reproduced / PASS**. Downloaded the existing signed QA6 SF Disclosure through the actual LRA account. Both pages rendered and visually inspected. Advance 39,319.50 and account opening 4,800 are in the last column on their correct rows; no clipping or overlap. | [SF PDF](disclosure-SF.pdf), [page 1](disclosure-SF-1.png), [page 2](disclosure-SF-2.png). |
| Disclosure amount-column concern, SME | **Not reproduced / PASS**. Existing QA5 SME Disclosure downloaded through LRA; both pages inspected as raster pages and in the actual browser PDF viewer. Advance 39,780 and account opening 4,250 are correctly placed. | [SME PDF](disclosure-SME.pdf), [page 1](disclosure-SME-1.png), [page 2](disclosure-SME-2.png), [native viewer](disclosure-browser-SME.png), [native page 2](disclosure-browser-SME-page2.png). |
| Disclosed CSA counteroffer | **PASS**. CSA actually disclosed the preapproved SF fixture, then resubmitted while awaiting_confirmation. Account opening 4,500 → 4,600; principal remains 100,000; net 45,564.98 → 45,464.98; funded advance remains 38,000 / 2 months. | [Source state](SF-DISCLOSED-source.png), [UI figures](counteroffer-ui-results.json). |
| Borrower-online CSA counteroffer | **PASS**. After CSA disclosure, the QA borrower submitted 54,000 through the portal. Actual status became negotiating_terms / negotiating. CSA then resubmitted from that state. Account opening 4,250 → 4,350; principal remains 108,000; net 53,970 → 53,870; advance remains 39,780 / 2 months. | [Source state](SME-ONLINE-source.png), [return to approval](SME-ONLINE-returned.png), [UI figures](counteroffer-ui-results.json). |
| Both counteroffer transactions | **PASS**. Prior vote removed, one active unsigned version, previous computation inactive, negotiation pending_disclosure, application for_approval, matching active computation ID. | [Before](before-counteroffers.json), [after](after-counteroffers.json), [assertions](workflow-assertions.json). |
| Both complete approval loops | **PASS**. Actual Committee user voted again and approved, CSA redisclosed the revised terms, QA borrower confirmed those exact figures. Each ends lra_pending / signed with one active version and one fresh vote; negotiation current amount matches the signed net. | [Final database state](final-counteroffers.json), [SF borrower confirmation](SF-borrower-confirmed.png), [SME confirmation](SME-borrower-confirmed.png). |
| Fresh LRA handoff / loading change | **PASS**. Actual LRA user loads and reloads both newly confirmed files, with correct application, revised net and Start processing action. No release file or AR account was created for these QA7 cases. | [Handoff data](lra-handoff.json), [SF LRA](SF-lra-handoff.png), [SME LRA](SME-lra-handoff.png). |

Quantitative PDF checks agree with visual review: the last amount-column borders are x=495.74–554.78 points on A4. Both advance amounts lie at x=500.24–544.72, and account-opening amounts at x=500.24–539.16. Label and amount tops match on the corresponding rows. [Layout coordinates](disclosure-layout-verification.json). The two downloaded PDFs match their stored content hashes and their signature timestamps are unchanged ([integrity checks](disclosure-integrity.json)). No signed PDF was regenerated or rewritten.

## Release checks rerun on the reviewed application code

- `npm run test:client-five-fixes:live`: **2,543 passed, 0 failed, 0 skipped**, including goldens, repeated/interleaved reproducibility and every published HTML template round trip / Word asset validation. [Log](all-live-tests.txt).
- Full default `tsc --noEmit --incremental false --pretty false`: **exit 0**, tests included. [Log](typecheck.txt).
- `npm run build`: **exit 0** with default type checking. [Log](build.txt). The existing multiple-lockfile advisory is informational.
- ESLint on all changed candidate code relative to main, `--max-warnings 0`: **exit 0, zero errors/warnings**. [Log](lint.txt).
- `git diff --check` and final evidence/manifest checks passed before local commit. [Summary](check-summary.json).

## Setup, retained data and limits

New controlled preapproved fixtures: **QA7-20261226-SF-DISCLOSED** (`d9b8244c-348b-45b2-97aa-22bca9f72c4b`) and **QA7-20261226-SME-ONLINE** (`37dd736c-2a24-47a7-a6d1-1a64d6b31ebb`). These use the existing dedicated QA borrower. Preapproval/vote/computation setup was seeded, then the disclosure, borrower online counter, CSA resubmission, fresh Committee vote/approval, redisclosure and borrower signing were performed through real role UIs. This is not an intake/CIG completeness test; placeholder intake data is deliberately incomplete.

Both now remain LRA Pending, with signed test computation markers, versions, votes, status/audit history and in-app notifications retained. They were not released; no additional financial account was created. Do not restore their computations after signing. Existing QA5/QA6 signed or released records were only read. External email and SMS were already disabled and remained disabled. No shared renderer or committee-size setting changed. Browser accounts signed out, task space closed, candidate verification server stopped.

A browser action initially timed out while the Committee refresh was still completing; the live page/API then showed the successful 1/1 vote and the flow continued without repeating that vote. The final persisted states, fresh signatures and LRA figures were verified. An early helper also incorrectly expected signature fields on LRA's limited computation-summary DTO; signature verification instead uses the authoritative database snapshot, and the corrected UI checks verify the actual summary contract. These were verification-harness corrections, not application fixes.

The known one-centavo SF difference between the displayed rounded deduction sum and the engine's saved total remains under the documented workbook rule. No calculation policy was changed. Golden hashes prove stability; the fresh visual and coordinate checks supply the separate layout evidence. The prior SME final-sheet spacing observation and client/legal acceptance remain outside these requested gap checks. Production approval, migrations, template publication, authorized main push/deployment and deployed smoke tests remain pending.

Client wording: “The remaining Disclosure layout and counteroffer scenarios have been checked in the test environment. Both counteroffer routes completed fresh approval and borrower confirmation, and the resulting LRA figures matched. The Disclosure amounts appeared in the correct rows and columns. Production release remains pending.”
