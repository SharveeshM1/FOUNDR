# FOUNDR architecture and data flows

FOUNDR is a single-user, browser-first prototype built with the Next.js App Router. It includes live job listings from two public APIs, a YC-index startup discovery endpoint, and best-effort source-cited company-page extraction; it does not imply complete job/startup coverage, verified inboxes, accounts, server-side user storage, or automatic outreach.

## Components

```mermaid
flowchart LR
  B[Browser: React workspace] -->|load| S[Typed startup seed]
  B -->|profile, saved IDs, drafts, activity, imported rows| L[Browser localStorage]
  B -->|resume PDF bytes| P[PDF.js and public worker]
  P -->|pending excerpt-linked evidence| B
  B -->|profile without email + startup context| G[POST /api/generate-email]
  G -->|optional configured endpoint| O[Ollama /api/chat]
  G -->|error, timeout, invalid response| T[Deterministic template]
  B -->|test inbox request| M[POST /api/send-test-email]
  M -->|fixed allowlisted recipient| SMTP[Configured SMTP]
  B -->|profile terms| D[POST /api/discover]
  D -->|public JSON company index| YC[yc-oss/api mirror]
  D -->|robots-checked company pages| W[Company home, About and Team pages]
  D -->|public MX lookup| DNS[DNS resolver]
  B -->|GET; candidate profile is not included| J[GET /api/jobs/discover]
  J -->|six-hour cache revalidation| R[Remotive public jobs API]
  J -->|six-hour cache revalidation| A[Arbeitnow public jobs API]
  J -->|normalized, source-cited listings| B
  B -->|profile evidence + job listing| M[Local deterministic job matcher]
  B -->|profile + job context; no send action| GD[POST /api/generate-job-draft]
  GD -->|optional Ollama| O
  GD -->|validated draft or template fallback| B
  M -->|save/dismiss/status/dates/notes/history/drafts| L
```

### Frontend

- `src/app/page.tsx` implements the landing page, workspace views, profile form, startup discovery/details, matching explanation, draft editor, and outreach status table in a client component.
- `src/lib/startups.ts` supplies the bundled typed seed dataset; `src/lib/types.ts` defines profile, startup, draft, and workspace types.
- `src/app/globals.css` contains the interface styles and responsive breakpoints. The project imports Tailwind CSS 4 through PostCSS, though the interface is primarily custom CSS.
- The Discover view calls `/api/discover`, reports loading/completion/errors, merges unique results into browser storage, and shows evidence in the startup detail view.
- The Job matches view calls `/api/jobs/discover` without sending candidate profile data. It reports per-source availability and partial failures, filters normalized listings, and computes match details locally.
- Resume extraction creates editable pending evidence with section excerpts. Accepting evidence can update the candidate profile; only accepted evidence contributes to job skill matching.
- Saved jobs use browser-local status, applied/follow-up dates, notes, user-entered contacts, interaction history, and local timestamps. Job-specific drafts are editable, source-labeled, and stored locally.
- `/api/generate-job-draft` validates bounded profile and listing context, uses optional Ollama with structured output validation, and returns a deterministic template if model generation fails. This endpoint produces a draft only; it does not send email.
- Invalid persisted opportunity records are skipped; listing and source links are restricted to known HTTPS provider hosts before they can render.
- Navigation between landing and workspace views is in-memory UI state; there are no separate page URLs for each workspace screen.

## Data storage

The profile, saved startup IDs, drafts, activity items, and user-imported startup rows are stored in browser `localStorage`. The bundled seed is imported from TypeScript. Custom startup imports are persisted separately and combined with the seed at runtime.

Saved jobs and dismissed job IDs also use browser `localStorage`. Each saved job stores a snapshot of the normalized listing, provider sources, manual status, notes, applied/follow-up dates, user-supplied contacts, interaction history, and local timestamps. Job drafts and reviewed resume evidence are stored in the same browser workspace. Records loaded from storage are checked for supported fields, status values, valid dates, and HTTPS links on the Remotive/Arbeitnow host allowlist. Job listings are fetched again on demand; saved records are not synchronized or server-refreshed. Dashboard counts summarize explicit local records; FOUNDR does not infer a sent message, application, or reply.

There is no account system, database, cross-device sync, server-side profile persistence, or encryption layer. Browser storage can be cleared and is readable by scripts executing in the same origin. Treat this as a local prototype, not confidential multi-user storage.

## PDF extraction pipeline

1. The profile form accepts a PDF file and reads its bytes in the browser.
2. PDF.js loads its worker from `public/pdf.worker.min.mjs` and extracts text from at most the first eight pages. Text line breaks are reconstructed using text item vertical coordinates as well as PDF.js end-of-line hints.
3. Heading patterns identify education, experience, projects, skills, and interests sections. A first-line name and email-like string are also detected; a small known technology list can fill skills when no skills heading was found.
4. Text is mapped to bounded section, skill, and achievement evidence records with a source excerpt. Each record starts `pending` and remains editable. Candidates accept or dismiss individual items; accepted evidence may be merged into the corresponding profile field and becomes eligible for evidence-based job matching.

Empty text PDFs and parsing failures show a user-facing message. This is text extraction, not OCR: scanned/image-only resumes and unusual layouts may need manual entry. The full file is loaded into memory even though only eight pages are read; very large PDFs have not been bounded or tested.

## CSV import and export pipeline

1. Import reads the selected CSV in the browser and parses quoted values, escaped quotes, and newlines inside quoted cells.
2. `company_name` (or `name`), `industry`, `description`, and `location` are required. Non-empty website/profile/careers/source URL fields must parse as HTTP or HTTPS; malformed values reject the import rather than being silently dropped.
3. Imported rows receive generated local IDs, unknown optional founder data stays blank, and rows are marked `Needs review`. Case-insensitive duplicate company names are skipped with a visible count.
4. New rows are added to runtime data and persisted in localStorage. Export serializes the current combined startup list as CSV and triggers a browser download. Reimport into that browser skips matching names.

This is client-side processing only. Imported data is not uploaded to a server, verified, or synchronized.

## Job source and discovery pipeline

1. The browser issues `GET /api/jobs/discover`; the route does not accept or forward the candidate profile.
2. The server concurrently requests `https://remotive.com/api/remote-jobs?limit=100` and `https://www.arbeitnow.com/api/job-board-api?page=1`. Both use a 10-second timeout, redirect rejection, JSON validation, and an 8 MB response cap. Remotive uses six-hour fetch revalidation. Arbeitnow's raw response can exceed Next.js's 2 MB fetch-cache limit, so its request uses `no-store`; normalized results are cached with `unstable_cache` for six hours instead.
3. Remotive and Arbeitnow records are normalized into `JobOpportunity` values. Only listings with supported source-host HTTPS URLs and target engineering role titles are retained. HTML descriptions are cleaned and bounded. Arbeitnow's cached output is capped at 50 relevant records to keep the serialized cache value bounded. Unsupported or incomplete data is not replaced with sample listings.
4. Results from both sources are deduplicated by normalized company, title, and location; source citations are merged. A failed provider is reported while successful-provider results remain available. If both fail, the route returns 503.
5. The browser shows provider availability and result freshness, and links users to the original listing. Remotive's documentation states that its jobs are delayed by 24 hours and requires Remotive attribution and direct listing links. Arbeitnow's publisher describes a keyless public API and asks commercial users to contact it; verify current terms before commercial use.

The route calls two hard-coded external providers; it is not a generalized connector framework. There is no API key configuration. Work mode is only labeled remote when the source explicitly marks it remote or provides the remote-job feed; `remote: false` is not treated as onsite evidence. Missing dates remain unknown, and an old listing is flagged for verification rather than declared closed.

## Job profile matching

The browser uses `src/lib/jobs-core.mjs` to match returned job data with the profile and accepted resume evidence. A bounded skill vocabulary/alias map extracts skills from Skills, Experience, Projects, Education, and accepted evidence. Transferable-skill relationships are reported separately and do not count as direct matches. Experience and project dimensions compare normalized meaningful tokens with listing text; education is scored only when the listing contains an explicit supported education requirement.

The four weights are skills 45%, experience 25%, projects 20%, and education 10%. Dimensions without sufficient data are omitted and the remaining weights normalized; the UI also shows scoring coverage. The result includes direct matches, missing evidence (not a confirmed skills gap), transferable skills, relevant projects, strengths, concerns, freshness and a suggested next step. Ranking is deterministic with stable tie-breakers. No LLM, embedding model, recruiter data, external profile enrichment or hiring-probability model is used. This explainable term-overlap score can miss synonyms and context.

## Opportunity analysis and job drafts

`analyzeOpportunity` extracts responsibilities and qualification statements from the listing description, retaining the source listing link and publication date. Interview-preparation topics are labeled as suggestions, not known interview questions. Company overviews remain unavailable unless supplied by an actual source; the feature does not invent company facts.

Job draft types include recruiter introduction, hiring-manager message, LinkedIn message, application email, cover letter, and follow-up. The API validates candidate/listing fields, public HTTPS listing URL, recipient bounds, and required user-provided prior-interaction context for a follow-up. The deterministic fallback uses available profile evidence and the selected role; optional Ollama must return bounded structured subject/body content. Drafts remain editable and saved in localStorage. They are never sent through this route. Recruiters are not automatically discovered; the application only permits manually entered, user-supplied professional contacts.

## Matching and draft generation

Matching tokenizes profile skills, interests, experience/projects, and locations against startup industry and description text. The visible weights are 35% skills, 25% industry interests, 20% experience/projects, 10% location, and 10% career interests. It is a deterministic keyword heuristic, not semantic matching or a hiring prediction.

The first editable draft is composed locally from bounded, whitespace-normalized profile and company excerpts, and can target a founder selected from sourced founder evidence. When a public founder biography exists, person matching compares meaningful exact terms from the biography and candidate profile, exposes a matched-term count, and suppresses the score if no biography/overlap exists. This is a keyword heuristic, not a suitability score. Regeneration posts only allow-listed profile text (never the candidate email), minimal company context (never discovered contact addresses), and selected sourced founder name/role/bio/source to `/api/generate-email`. The route bounds and validates these inputs. It calls `${OLLAMA_BASE_URL}/api/chat` (default loopback endpoint), requests a non-streaming JSON response, and aborts after nine seconds. A network error, non-success response, invalid JSON, or unusable generated body returns a concise deterministic template instead. The route does not authenticate callers or enforce a rate limit. The configured Ollama endpoint must be trusted and reachable from the server.

## Live startup and founder/contact discovery

1. The browser sends bounded skills, industries, interests, experience, projects, and location fields to `POST /api/discover`.
2. The Node.js route fetches `yc-oss/api`'s public `companies/all.json`, keeps records marked Active when status is present, requires an India/Indian-city location signal, ranks records by profile term overlap and selected location, deduplicates website domains/names, and returns at most five. When the source has an `isHiring` flag, the UI labels it as a YC listing signal and tells users to verify current openings. This is a community-maintained daily mirror of YC's public directory, not general web search; the source describes using YC's Algolia index rather than scraping directory pages.
3. Each result also links to the public YC company profile. The route checks YC's `robots.txt` before fetching a company profile and extracts structured founder names/roles from that profile when available.
4. Candidate company websites are normalized and DNS-checked against local/private address ranges. The route checks each site's `robots.txt` before requesting its homepage and at most two same-host links suggesting About, Team, Founder, People, Company, or Leadership. A missing robots file (404) permits requests; inaccessible robots fails closed; same-host redirects, 5-second timeouts, 1.5 MB caps, and a short delay constrain crawling.
5. Email-like text and founder-role statements are extracted from permitted pages. Each result keeps its source URL, evidence excerpt, confidence label, and discovery timestamp. These heuristics are incomplete and can miss information or misread ambiguous text.
6. Public email candidates receive an MX lookup. Inference is attempted only when at least two same-domain public addresses support a recognizable pattern. MX presence confirms only that a domain publishes mail routing; it cannot confirm an individual mailbox. Public email status is deliverability-unknown; inferred contacts are always marked inferred and unverified.
7. The UI shows source and crawl status, available founder biographies, person-level keyword overlap with its reasons, and stores unique results in localStorage. Users can save results and create a draft to a selected evidenced founder through the existing flows. FOUNDR does not send founder emails.

`src/lib/discovery-core.mjs` contains pure validation, ranking, source parsing, pattern inference, robots, and URL normalization helpers. `npm test` covers these helpers. Live network responses and every company-specific extraction remain variable.

## Test-email integration

`POST /api/send-test-email` is a separate Nodemailer route. It requires a configured `SMTP_TEST_RECIPIENT`, exact normalized equality between that value, the profile address, and the recipient, a valid email format, a subject/body, and all SMTP settings. It sends only to the fixed configured inbox; it does not use founder contact fields.

The route has no authentication or rate limiting. If enabled on a public deployment, a visitor could repeatedly send test messages to that configured inbox. Keep the allowlist unset on public deployments until access controls and abuse limits exist. Live SMTP delivery has not been verified.

## Error handling and external boundaries

- PDF parse and no-text errors are surfaced in the profile UI.
- CSV structural, required-field, duplicate, and invalid URL outcomes are surfaced to the user; failed imports do not append partial rows.
- Generation API validates required startup context and falls back on model/network/response errors. A successful Ollama inference has not been verified.
- Discovery validates bounded profile text and emits explicit index errors; site crawl failures are retained as status values instead of replaced with synthetic founder/contact data. Robots restrictions are respected.
- Job discovery validates each provider response and listing URL, limits requests and payload size, returns partial-source warnings, and fails with 503 if both providers fail. The browser keeps the candidate profile local and displays loading, empty, stale/undated and error states.
- Resume evidence validation bounds persisted content; extraction errors and empty text PDFs are surfaced. Review status is explicit, and pending/dismissed evidence is excluded from matching.
- Job-draft input/output is validated; invalid or unavailable model output falls back to a deterministic editable template. This is not a sending integration.
- The SMTP route returns disabled, validation, configuration, and delivery error responses without exposing credential values. A live send has not been attempted.
- External services are the public YC mirror, Remotive and Arbeitnow job APIs, robots-permitted company sites, DNS, optional Ollama, and optional SMTP. There is no paid contact provider, database, automatic recruiter discovery, user mailbox OAuth, actual send/reply tracking, or background scheduler.
