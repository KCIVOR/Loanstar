# Approved production promotion

The owner authorized production migrations, template updates, main push and deployed verification on December 27, 2026 (Asia/Manila). Application candidate remains the verified `bc97ca4`; no application source was changed during promotion. Main preflight was `91cd440bc1788dd6ac77314a075621a09db59e08`.

Production Supabase `acopcwlhkovssjnrqygk` is healthy. Applied only the exact reviewed repository SQL:

| Repository migration | Hosted receipt | Verified result |
|---|---|---|
| `20261221120000_advance_paid_installments.sql` | `20261226160124`, `advance_paid_installments` | Numeric(14,2), non-null, default 0, nonnegative check |
| `20261225232510_atomic_csa_counteroffer.sql` | `20261226160126`, `atomic_csa_counteroffer` | Exact reviewed function body, invoker security, empty search path; EXECUTE only owner/service_role |

No historical loans were recalculated or backfilled. Existing production renderer `chromium`, email enabled and SMS disabled remain unchanged. Production email is enabled, so verification must avoid loan workflow mutations that would notify real borrowers.

## Environment-specific template preservation

Live preflight found production publishes Word Disclosure v12, Check Voucher v4 and Cash Voucher v5, rather than staging's HTML versions. Do not replace these with the staging HTML assets. Both Word vouchers already use `segmentLoanLabel` and `accountingEntries`, including account 5003015 from the candidate context. Their existing versions are retained, and both SF/SME variants were rendered and visually checked against candidate contexts.

Disclosure's existing Word layout is retained in [the production-specific asset](release-assets/disclosure-statement-production-v13.docx). Only ten text nodes change: bind security, other-loan, previous-loan, advance and account-opening fields; use the approved Security Fee label; remove old leading padding from four existing fee fields that otherwise clipped their amounts. All remaining XML structure and package parts compare unchanged. [Exact text delta and hashes](release-assets/disclosure-statement-production-diff.json). No unrelated legal text or layout change.

The new Disclosure draft is production-local v13 (`a899f6bb-25f5-4f7c-9d56-7ff0c9453c1b`); authenticated deployed Admin upload and Gotenberg preview returned 200. Candidate real SF/SME contexts render correctly on one page each: SF advance 38,000, opening 4,500, total nonfinance 54,435.02, net 45,564.98; SME advance 39,780, opening 4,250, total 54,030, net 53,970. Every page visually reviewed. Draft publication is coordinated with the matching application deployment.

The approved final computation Word asset is unchanged. Its new fields require the matching code before production upload validation and preview. Existing HTML v1 and all prior Word versions remain available for rollback.

GitHub's Vercel integration is the deployment route. The Vercel CLI's unauthenticated automatic login was cancelled; no CLI login or manual deployment is required. GitHub deployment records confirmed the old main commit is deployed successfully. Deployed verification and final template publication are recorded separately after the production build completes; this pre-push record does not claim those steps have finished.

Pre-existing Supabase advisor findings are outside this release: three historical backup tables without RLS, existing mutable-path/definer functions, and disabled leaked-password protection. No new grants, RLS policies or unrelated security settings were changed by these two migrations. See the [Supabase database linter reference](https://supabase.com/docs/guides/database/database-linter) for the existing advisory categories.
