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
| Live startup discovery | Pass, partial | Production API request against public YC mirror returned five profile-ranked unique companies with live streamed progress. Synthetic invalid profile returned 400. Records included YC source URLs and were deduplicated by ID/name/domain before storage. Coverage is limited to the public YC index. |
| Founder identity and source evidence | Pass, partial | Live run extracted founder names and roles from permitted YC company profiles with source citations (10 founder entries across five returned companies in the observed run). Company-page parsing is heuristic and may return no founder data when pages block/timeout. |
| Public contact extraction and MX status | Pass, partial | One live company page disclosed a generic address; it was labeled publicly disclosed, not tied to an individual founder, deliverability unknown, and MX found. Other sites had no extractable email; no inferred address was observed in this sample. MX does not verify a mailbox. |
| Discovery browser workflow | Pass, partial | Headless Chrome opened the real workspace, accepted profile skills, ran live discovery, showed five new cards, opened a YC-cited founder detail, created/saved a draft for the discovered Boundary startup, and saved a startup. Refresh retained five discoveries, one saved startup, and the discovered-startup draft. Visual review across responsive breakpoints was not part of this check. |

Screenshots in `docs/screenshots/` are genuine captures from the local production build with bundled sample data; they are not captures from a hosted deployment. The first draft capture exposed an empty-education comma, repeated spaces, and a trailing space in the founder greeting. The client template now formats the introduction without those artifacts; a fresh screenshot confirmed the corrected text.

## Checks and environment findings

The repository sits in an iCloud File Provider location. `stat` and `fileproviderctl` identified source and dependency files as dataless, not downloaded placeholders; the apparent 536 MB `node_modules` tree had only about 1.2 MB allocated locally. A local temporary copy with dependencies installed from the existing lockfile avoided that I/O condition. Node samples showed blocking filesystem reads with little CPU use, consistent with hydration/read delays. This is the observed explanation for silent stalls; it does not prove a specific network or File Provider defect.

| Check | Result |
| --- | --- |
| `git diff --check` | Pass. |
| Dataset integrity script using Python CSV/URL parsing | Pass: 40 matching IDs across runtime data, CSV and audit; 40 unique names/IDs; required core fields populated; 88 HTTP(S)-syntax-valid URLs. Reachability and factual accuracy are not implied. |
| `npm run lint` in the iCloud-backed checkout | Stalled without diagnostics on this run and was interrupted. |
| `npm ci --no-audit --no-fund` in `/private/tmp/foundr-audit` | Pass; npm reported peer-range warnings because ESLint 10 exceeds peer ranges advertised by some eslint-config-next plugins. |
| `npm run lint` in `/private/tmp/foundr-audit` | Latest run for the job-discovery changes: pass, exit 0, no warnings. |
| `npx --no-install next typegen` in `/private/tmp/foundr-audit` | Latest run: pass; all four API route types generated successfully. |
| `npx --no-install tsc --noEmit --pretty false` in `/private/tmp/foundr-audit` | Latest run for the job-discovery changes: pass, exit 0 after route type generation. |
| Default `npm run build` (Turbopack) in the local copy | Fail in this runner: Turbopack reported that its CSS/PostCSS worker could not create a process/bind a port (`Operation not permitted`). Retried with elevated execution and observed the same failure. |
| `npm run build` in `/private/tmp/foundr-audit` | Latest run for the job-discovery changes: pass; optimized Webpack build and TypeScript completed, static pages generated, and all four API routes are dynamic. The initial raw Arbeitnow response exceeded the fetch-cache limit; the normalized/capped result is now cached instead, with no build warning. |
| `node --test tests/*.test.mjs` | Latest full suite: **21 passed, 0 failed**, exit 0. This includes the existing discovery/generation cases plus job normalization, deduplication, date/work-mode handling, role selection, explainable matching, education, freshness, HTML cleanup, bounded inputs, and unsafe saved-record rejection. |
| `npm run dev` in original checkout | Did not reach a usable browser session; a stale generated `.next/dev/lock` referenced a stopped process and was removed. A subsequent dev server became ready but requests stalled. A Webpack dev attempt also did not reach usable service. |
| Original checkout TypeScript/build attempts | Earlier attempts stalled without output; the latest TypeScript and Webpack build checks passed in the isolated copy below. |

Before the latest isolated checks, the changed UI, API route, shared types, matching library and job tests were synchronized into `/private/tmp/foundr-audit`; its existing dependencies/configuration matched the repository baseline. The lint, route-type generation, TypeScript, tests and Webpack production build therefore cover the changed application source; these are local checks, not a deployment sign-off. The default Turbopack build remains blocked by this runner restriction. Temporary browser tooling and dependency changes were not copied back to the repository.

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
- **NOT VERIFIED:** successful Ollama inference; live SMTP email delivery; SMTP delivery success; Vercel deployment, environment configuration, preview, or production behavior. The template fallback and SMTP fail-closed validation were exercised, but no email was sent and no deployment was performed.
- Live startup discovery covers YC-indexed companies only, returns at most five per request, and uses heuristics for ranking and company-site parsing. It does not conduct general web search or query a contact-enrichment vendor.
- Founder names came from publicly accessible YC profiles in the observed request; company-page parsing may fail when sites block access or use unsupported rendering. Public email extraction found only a generic company address in the observed sample, not an individual founder address.
- **NOT VERIFIED:** individual mailbox existence or deliverability. Pattern inference requires multiple same-domain public examples and was not triggered by the live sample; MX records confirm domain mail routing only, not a mailbox or delivery.
- The discovery API and stream were exercised with a production build and synthetic profile; headless Chrome verified the new UI, result detail, saved startup, draft creation, and localStorage persistence. No third-party email was sent.

## Discovery implementation verification — 6 December 2026

- Added `/api/discover`, backed by the public `yc-oss/api` company index, bounded to five candidate startups per request.
- Verified one real-source request returned five unique YC companies and source-cited founder names; progress streamed through index, ranking, profile lookup, and company-site enrichment stages.
- Verified an invalid/empty profile is rejected with HTTP 400. Unreachable startup websites and unavailable robots files produce explicit crawl states; robots denial is fail-closed.
- The single observed public contact was a generic company address, with published-source attribution, unknown mailbox deliverability, and an MX record. No founder identity was attached to it and no mail was sent.
- At this discovery implementation milestone, the Webpack production build, ESLint, TypeScript, and all seven then-current discovery unit tests passed in the isolated copy. The latest full-suite count is recorded in the checks table above. No claim is made for live Ollama inference, SMTP sending, or Vercel deployment.

## India discovery and founder matching closure — 6 December 2026

- Updated the live company ranker to require an India or recognized Indian-city location signal. In a synthetic production API request against the public YC mirror, discovery streamed progress and returned five unique companies; each had an India location signal. One result listed both a US and Indian location, so this filter means Indian presence, not India-only headquarters.
- Extracted structured founder bios from the YC company profile when present. In that request, all nine returned founder records included a public bio; the detail view showed bio, role, source URL, confidence and timestamp. Public pages can omit a bio, and the UI explicitly reports that.
- Added exact-token person-level bio matching with visible common terms and no score when evidence or overlap is missing. Automated tests cover both matched and unavailable cases.
- Called `/api/generate-email` with synthetic candidate/company/founder context. It returned `source: template`, greeted the selected founder, used the evidence-backed shared term, and returned no recipient address. This verifies the deterministic fallback, not Ollama inference.
- At this closure milestone, eight then-current discovery helper tests, ESLint, TypeScript and a Webpack production build passed in `/private/tmp/foundr-audit`, an isolated copy of the tracked source. The source-checkout lint/type commands stalled without diagnostics; the later isolated lint/type/build passes are recorded in the checks table above.
- The required methodology has exact assignment headings and a per-1,000-record cost explanation in `docs/PRODUCT-METHODOLOGY.md`. A shareable Google Doc could not be created: this workspace has no connected Docs session and its Google Drive connector is disabled by the administrator. No Google Docs link is available or claimed.

## Resume-grounded workflow increment

This section supersedes earlier test-count summaries for the current uncommitted source. It covers reviewed resume evidence, job matching and analysis, editable job drafts, manual application tracking, and the static-page clock fix.

| Check | Result |
| --- | --- |
| `node --test tests/*.test.mjs` in the repository | Pass: **33 passed, 0 failed**. Includes resume extraction/evidence validation, accepted-evidence matching, deterministic ranking, opportunity analysis, draft input validation, template behavior, existing discovery, and job-source normalization. |
| `npm run lint` in `/private/tmp/foundr-audit` after syncing current `src/` and `tests/` | Pass: exit 0, no warnings. |
| `npx --no-install next typegen` in the isolated copy | Pass: route types generated. |
| `npx --no-install tsc --noEmit --pretty false` in the isolated copy | Pass: exit 0. |
| `npm run build` in the isolated copy | Pass: Webpack production build, TypeScript, and static page generation completed. Routes include `/api/generate-job-draft`. |
| Built homepage smoke check | Pass: `GET /` returned HTTP 200. |
| Job draft API smoke check | Pass: malformed/unsupported input returned HTTP 400. A synthetic valid listing/profile request returned HTTP 200 with an editable deterministic template and listing provenance when Ollama was unavailable. No message was sent. |
| `git diff --check` | Pass on the final worktree after documentation updates. |
| Browser end-to-end testing | Not run for this increment. |

The first production build exposed Next.js 16 Cache Components rejecting current-time reads during Client Component prerender. The dashboard now initializes its clock after mount, and ranking/freshness helpers receive an explicit timestamp rather than reading the clock during render. The production build passed after this correction. The runtime-validation MCP tool and repository eval plan were not available in this workspace; validation was performed with the project's commands and a local production HTTP smoke check instead.

Resume extraction and matching are deterministic, local, and heuristic; no OCR or semantic model was added. Optional Ollama inference was not tested against a functioning model. Gmail/Outlook OAuth, recruiter discovery, inbox/reply sync, scheduled reminders, and actual job-outreach sending remain unimplemented. All candidate/application state remains in browser localStorage.
- The Next.js agent-feedback reporting command produced no output during normal or escalated execution and was stopped; no feedback report was emitted.
- A synthetic headless Chrome run completed the landing-page onboarding, live discovery, founder detail, and selected-person draft flow. It showed 45 total cards (40 bundled plus five new results), two sourced founder profiles with two biographies in the opened detail, and a draft greeting the selected founder. After refresh, the synthetic profile and founder-specific draft remained in browser storage. No outreach was sent and no screenshot was captured in this run.
- The email-generation API fallback was exercised with long but valid synthetic profile/company text and a configured unreachable local model URL: it returned a concise 786-character template, addressed the selected founder, and exposed neither a candidate nor founder recipient field. Invalid profile and URL inputs returned 400. The API now sends only allow-listed candidate/company/founder context to the optional model, excluding candidate email and discovered contact addresses.

## Job discovery and profile matching increment — 7 December 2026

- Added `GET /api/jobs/discover`, which fetches the public Remotive and Arbeitnow APIs server-side, normalizes listings, filters to relevant engineering role families, deduplicates overlapping company/title/location records, and retains per-provider source links and partial-failure status. The route has a 10-second timeout, redirect rejection, JSON validation, and an 8 MB response cap. Remotive uses six-hour fetch revalidation; because the observed raw Arbeitnow payload exceeded Next.js's 2 MB fetch-cache limit, the route fetches it without fetch caching, normalizes/caps the result at 50 records, then caches that normalized result for six hours. It does not accept or forward candidate profile data.
- The UI now includes job search, location/work-mode/employment/freshness filters, source attribution, loading/empty/error/partial-source states, posting-age warnings, and original listing links. It allows save/dismiss and browser-local manual statuses, notes, save time, and last-interaction time. No applications or job emails are sent.
- Added explainable local matching with a bounded skills/alias vocabulary, keyword overlap for experience/projects, and education scoring only for explicit recognized qualification language. Scores use 45/25/20/10 weights across available skills/experience/projects/education dimensions, normalize over available score coverage, and display matched/missing evidence and cautionary recommendations. This is not semantic matching or a hiring-probability score.
- Persisted saved job records are checked for allowed provider HTTPS hosts, supported fields/status/date values, and source URLs before rendering. Invalid records are skipped with a visible notice. A regression test covers unsafe `javascript:` links and malformed data.
- Source guardrails are documented in `PRODUCT-RESEARCH.md`: Remotive requires source attribution/direct links, has a stated 24-hour delay and request-rate recommendation; Arbeitnow is a keyless public API whose publisher asks commercial users to contact it. Current integrations do not imply comprehensive coverage, confirmed availability, or commercial authorization.
- Not implemented: recruiter/hiring-manager discovery, job-specific email generation, reminders/sequences, OAuth mail, reply detection, server persistence, cross-device sync, or automated applications. The existing startup/founder workflow remains available.
- Full suite: **21 passed, 0 failed** in the isolated copy. ESLint passed with no warnings; Next route type generation and TypeScript passed. Webpack production build passed with four dynamic API routes and no cache-size warning after the normalized Arbeitnow cache change. `git diff --check` passed in the checkout.
- Direct `npm run lint` in the iCloud-backed checkout stalled without diagnostics and was stopped; the isolated copy ran lint on the changed application source. The production API smoke test returned HTTP 200 with 46 live listings, both sources available, and no warnings. A browser interaction test for the new job UI could not start because the Playwright Chromium executable is not installed in this environment.

## Product clarification update — 7 December 2026

- Audited the current UI, API routes, core libraries, seed data, tests, README, architecture notes, methodology, data validation, and prior QA evidence. The code confirms the existing workflow is startup/founder discovery, heuristic matching, editable drafts, manual statuses, browser-local storage, and a self-test email route—not job-posting search, OAuth sending, sequences, reply detection, or verified mailboxes.
- Reviewed Mapped's public landing-page demo and FAQ without signing in, and official public pages/help docs for Instantly, Smartlead, and lemlist. Capability claims, URLs, product implications, and proposed-vs-implemented distinctions are documented in `PRODUCT-RESEARCH.md` and `PRODUCT-METHODOLOGY.md`.
- Corrected the outreach table to show the selected founder saved on a draft, rather than always showing the startup's default founder. The empty-state prompt now appears when all drafts are archived.
- `npm test` in this checkout: **10 passed, 0 failed**.
- `npm run lint`, `npx --no-install next typegen`, `npx --no-install tsc --noEmit --pretty false`, and `npm run build` (Webpack) passed in `/private/tmp/foundr-audit`. Source/test/config/public-file comparison showed only the intentional `src/app/page.tsx` difference; the changed page was copied into the isolated validation tree before checks. Direct lint and route-type/TypeScript commands in the iCloud-backed checkout stalled without diagnostics, so isolated results are reported with that scope. No browser interaction test was run specifically for the two outreach display/empty-state corrections.
