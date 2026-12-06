# FOUNDR QA record

**Date:** 6 December 2026
**Scope:** Repository review, reproducible data validation, lint/type/build checks, local production HTTP checks, synthetic browser flows, and source security review. The repository is public on GitHub; no Vercel deployment was performed.

## Results by flow

| Flow | Result | Evidence / limit |
| --- | --- | --- |
| Landing and workspace entry | Pass | Built application served the landing page with HTTP 200; the page title and hero rendered. Browser console and page-error listeners recorded no errors on the landing/workspace/profile/discovery/detail/draft paths exercised. |
| Profile save and refresh persistence | Pass, partial | Entered fictional profile values, saved, reloaded, returned to the workspace, and confirmed the name persisted. Only basic profile fields were exercised. |
| PDF resume upload and extraction | Pass, partial | Uploaded a synthetic text PDF with a name and Education heading; the name and education field populated, then the name persisted after save and reload. Empty text PDF now reports no selectable text; malformed PDF reports a parse error. Experience/project/skill extraction, scanned PDFs, and large PDFs were not separately verified. |
| Startup browsing and details | Pass, partial | Discovery showed all 40 seeded listings; a listing detail opened and displayed match breakdown, contact gaps, source status and company link. Search, industry/location filtering, and external links were not driven in this run. |
| Save/remove founder | Pass | Saved a startup, removed it, saved it again, and confirmed one entry remained in Saved founders. Saved state persisted across reload during the same browser session. |
| Draft editing, saving, copying and status | Pass, partial | Edited synthetic subject/body, copied text to clipboard, saved draft, changed status to Contacted, reloaded and confirmed status persisted. One draft and one saved founder appeared. |
| CSV import/export | Pass, partial | Imported a quoted company name and multiline description. Duplicate import was skipped; missing required columns and an invalid URL produced visible errors. Export download succeeded; reimport of the exported 41-row set skipped all duplicates and count remained 41. Empty CSV and row-level missing data were not separately exercised. |
| Responsive layout | Pass, limited | No horizontal overflow at 390, 768, 1024 or 1440 px in discovery; profile screen also measured 390 px with no overflow. Modal, table and all-screen visual review was not completed. |
| Browser console | Pass, limited | No console errors or uncaught page errors were recorded on the exercised landing, profile, discovery, detail and compose paths. A modal overlay blocked one navigation attempt; that is a test interaction limitation, not a reported app error. |
| Generate-email API | Pass for fallback and validation | With no Ollama configured, synthetic request returned HTTP 200 `source: template`; candidate email was absent from the response. Missing startup context returned 400. Actual Ollama inference, invalid-model response, timeout, and empty model response were not tested. |
| Test-email restriction | Pass for fail-closed checks | With `SMTP_TEST_RECIPIENT=qa-inbox@example.test` and no SMTP credentials, unauthorized recipient, profile mismatch and invalid email returned 400; the matching test inbox returned 503 for missing SMTP credentials. No message was sent. SMTP success is intentionally untested. |
| Production homepage | Pass | Built local copy served HTTP 200 with the expected FOUNDR title and prerender cache headers. This was a local isolated copy, not a Vercel deployment. |

Screenshots in `docs/screenshots/` are genuine captures from the local production build with bundled sample data; they are not captures from a hosted deployment. The first draft capture exposed an empty-education comma, repeated spaces, and a trailing space in the founder greeting. The client template now formats the introduction without those artifacts; a fresh screenshot confirmed the corrected text.

## Checks and environment findings

The repository sits in an iCloud File Provider location. `stat` and `fileproviderctl` identified source and dependency files as dataless, not downloaded placeholders; the apparent 536 MB `node_modules` tree had only about 1.2 MB allocated locally. A local temporary copy with dependencies installed from the existing lockfile avoided that I/O condition. Node samples showed blocking filesystem reads with little CPU use, consistent with hydration/read delays. This is the observed explanation for silent stalls; it does not prove a specific network or File Provider defect.

| Check | Result |
| --- | --- |
| `git diff --check` | Pass. |
| Dataset integrity script using Python CSV/URL parsing | Pass: 40 matching IDs across runtime data, CSV and audit; 40 unique names/IDs; required core fields populated; 88 HTTP(S)-syntax-valid URLs. Reachability and factual accuracy are not implied. |
| `npm run lint` in the iCloud-backed checkout | Stalled without diagnostics and was interrupted (exit 130). |
| `npm ci --no-audit --no-fund` in `/private/tmp/foundr-audit` | Pass; npm reported peer-range warnings because ESLint 10 exceeds peer ranges advertised by some eslint-config-next plugins. |
| `npm run lint` in `/private/tmp/foundr-audit` | Pass, exit 0. |
| `npx --no-install next typegen` in the local copy | Pass, exit 0. |
| `npx --no-install tsc --noEmit --pretty false` in the local copy | Pass, exit 0 after Next route type generation. The initial pre-typegen `LayoutProps` error was due to missing generated `.next/types`, not an app-source change. |
| Default `npm run build` (Turbopack) in the local copy | Fail in this runner: Turbopack reported that its CSS/PostCSS worker could not create a process/bind a port (`Operation not permitted`). Retried with elevated execution and observed the same failure. |
| `npm run build` in `/private/tmp/foundr-audit` | Pass: optimized Webpack build compiled, TypeScript passed, static pages generated; `/` and `/_not-found` are static, both API routes dynamic. |
| Automated test suite | Not configured | `package.json` has no `test` script or test framework. |
| `npm run dev` in original checkout | Did not reach a usable browser session; a stale generated `.next/dev/lock` referenced a stopped process and was removed. A subsequent dev server became ready but requests stalled. A Webpack dev attempt also did not reach usable service. |
| Original checkout TypeScript/build attempts | Silent and interrupted (exit 130); no pass claimed. |

The local-copy lint/type/build outcomes use the same tracked source and lockfile as this checkout. Temporary browser tooling was installed only in `/private/tmp`; no dependency or lockfile change was copied back from that environment. The default Turbopack build remains blocked by this runner restriction; the Webpack production build provides a successful production compilation path.

## Data and security status

- 40 seed listings, plus one synthetic imported listing in the browser test: 8 seed rows with public-source review notes and 32 marked `Needs review`; 0 claimed fully field-verified.
- All 40 have blank founder email and LinkedIn fields; two also have no founder name.
- The generate-email route excludes the profile email from its model request. It targets a configured Ollama-compatible endpoint and falls back to a local template when unavailable or unusable.
- The test-email route enforces the server allowlist and validates profile/recipient equality. This review did not configure credentials or send mail. The unauthenticated public route would need authentication and rate limiting before enabling SMTP in a public deployment.
- CSV import now rejects malformed non-empty HTTP(S) URL fields and skips duplicate company names (case-insensitive), reporting the skipped count. PDF extraction reconstructs line breaks from PDF.js item coordinates and reports PDFs with no selectable text.
- No secret values were written to logs or docs. No `.env.local` or integration credentials were added.

## Code changes made during this recovery pass

- Deferred localStorage hydration through a cancellable timer to address the installed React Hooks lint rule without changing the stored profile/state shape.
- Named the PostCSS config object to clear its lint warning.
- Reconstructed PDF text lines from item coordinates, reported empty PDFs, rejected malformed non-empty CSV URLs and skipped duplicate company names visibly.
- Set `npm run build` to the verified Webpack path and added an ignored-env exception for the credential-free `.env.example` template.
- Preserved `experimental.cpus: 2` and the existing `src/app` migration.

## Remaining limitations

- The default Turbopack build and dev route requests remain unusable in this runner; Webpack production build and HTTP smoke checks pass from the local copy.
- Browser testing used synthetic data and covered core PDF/CSV/profile/outreach paths, but did not exercise every resume section/layout, empty CSV and all row errors, large PDFs, Ollama inference and failure variants, SMTP delivery, every responsive screen, or all modal/table interactions.
- All 32 inherited listings remain `Needs review`; syntax validation does not prove links are live or claims are accurate.
- Ollama inference, live SMTP delivery and SMTP success/rejection combinations were not tested. No message was sent.
- This is not a deployment sign-off. Vercel environment configuration, deployment preview, and production behavior remain unverified.
