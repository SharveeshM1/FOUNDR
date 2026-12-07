# FOUNDR

FOUNDR is a browser-first workspace for discovering technology companies, comparing their work with a candidate profile, drafting founder introductions, and tracking outreach. It includes live, India-filtered discovery from the public Y Combinator company index, best-effort source-cited founder profiles from accessible pages, and person-level keyword comparison when a founder biography is available. It has no accounts or shared database, and it never sends outreach to founders. It does not currently discover job postings, provide a company-wide contact database, or automate job applications; those are future product directions, not implemented features.

## Problem and workflow

Candidates often have to search fragmented company information and write each first introduction from scratch. FOUNDR brings a small company list, a transparent profile-based heuristic, editable email drafts, and manual outreach tracking into one local workspace. The intended evolution is a candidate-first job outreach platform: discover actual roles as well as suitable teams, explain why they fit, and help a person prepare and manage careful, reviewed introductions.

1. Add profile details manually or upload a text-based PDF.
2. Review and edit the extracted profile fields.
3. Search and filter company listings, then inspect the score breakdown and source link.
4. Save companies and create, edit, regenerate, copy, and save outreach drafts.
5. Track draft status manually. The optional test-send route is limited to a server-configured test inbox.

## Features

- Searchable startup list with industry/location filters, saved list, and detail view.
- Browser-side score breakdown across five weighted profile categories.
- Person-level founder comparison uses only terms shared with a sourced public biography and shows the matched-term count; absent or generic evidence does not produce a match score.
- Local PDF.js extraction for a possible name/email and text under recognized resume headings; extracted text is editable and should be checked.
- Deterministic, data-based email template fallback when the configured Ollama endpoint is unavailable. Ollama generation is optional.
- Editable, locally saved drafts, copy action, and manual status tracking.
- Quoted-field CSV import/export with multiline cells; incomplete rows and malformed non-empty links are rejected, duplicate company names are skipped, and imports are stored in browser `localStorage`.
- Founder contact details are unknown unless explicitly present. No founder email is included in the seed data.
- Discover up to five live YC-indexed companies with an Indian location signal per run, ranked against profile terms; new records are deduplicated and saved locally.
- Surface a YC listing's hiring signal when present. This is a lead for the candidate to verify, not confirmation of an open role.
- Inspect founder roles and available public biographies, source links, confidence, timestamps, MX lookup results, and explicitly inferred (never verified) email-pattern candidates.
- Selected-founder drafts use a short, normalized excerpt of the candidate and company context; evidence-backed shared terms are used only when exact meaningful terms overlap.

## Screenshots

Screenshots below are captured from a local production build and use the bundled sample data. Profile and outreach state shown is browser-local.

| Workspace overview | Startup discovery |
| --- | --- |
| ![FOUNDR workspace overview](docs/screenshots/workspace.png) | ![FOUNDR startup discovery](docs/screenshots/discover.png) |

| Startup details and match explanation | Draft editor |
| --- | --- |
| ![Startup detail and match breakdown](docs/screenshots/startup-detail.png) | ![FOUNDR draft editor](docs/screenshots/draft-editor.png) |

## Technology

| Area | Implementation |
| --- | --- |
| UI and routes | Next.js 16.5 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4 is loaded through PostCSS; the current interface is primarily authored in `src/app/globals.css` |
| Resume parsing | PDF.js `pdfjs-dist` 5.5.207, with its versioned worker in `public/` |
| Matching | Deterministic client-side token overlap in `src/app/page.tsx` |
| Persistence | Browser `localStorage`; no server database or account system |
| Optional generation | `/api/generate-email` calls an Ollama-compatible `/api/chat` endpoint and falls back to a template |
| Optional test mail | `/api/send-test-email` uses Nodemailer and an SMTP server configuration |
| Deployment target | Vercel instructions below; no deployment has been performed or verified |

The stack supports a small, low-infrastructure prototype: static seed data and browser state avoid a database service, while the optional model and SMTP integrations can remain disabled. Profile data, saved listings, drafts and imported companies use browser `localStorage`; this is not account-backed storage or suitable for shared-device confidentiality. This is an implementation rationale, not a record of historical design decisions.

## Architecture

```mermaid
flowchart LR
  Browser[Browser: Next.js UI] --> Seed[src/lib/startups.ts]
  Browser --> Storage[localStorage: profile, saved, drafts, imports]
  Browser --> PDF[PDF.js in browser]
  Browser -->|profile and company context, without candidate email| Generate[/api/generate-email]
  Generate -->|if configured and reachable| Ollama[Private Ollama endpoint]
  Generate -->|otherwise| Template[Deterministic template]
  Browser -->|profile inbox only| TestMail[/api/send-test-email]
  TestMail -->|SMTP_TEST_RECIPIENT allowlist| SMTP[Configured SMTP server]
```

### Project structure

```text
src/
  app/
    api/generate-email/route.ts
    api/send-test-email/route.ts
    globals.css
    layout.tsx
    page.tsx
  lib/
    startups.ts
    types.ts
public/
  pdf.worker.min.mjs
  PDFJS-LICENSE.txt
data/
  startups.csv
  startup-source-audit.csv
docs/
  ARCHITECTURE.md
  PRODUCT-METHODOLOGY.md
  QA-REPORT.md
  screenshots/
    workspace.png
    discover.png
    startup-detail.png
    draft-editor.png
```

See [Architecture and data flows](docs/ARCHITECTURE.md) for the PDF and CSV pipelines, API behavior, persistence, and failure handling. [Product methodology](docs/PRODUCT-METHODOLOGY.md) records the current implementation and a staged evolution plan. [Product research](docs/PRODUCT-RESEARCH.md) compares Mapped (mpped.com), Instantly, Smartlead, and lemlist using their public pages and documentation, with sources and a clear separation between observed capabilities and FOUNDR proposals. These documents are prepared as repository files; no Google Doc or share link was created.

## Startup sample and sourcing

The current client-side seed contains **40 records**: 32 records inherited from the existing repository and eight added with public references reviewed for this pass. It covers AI, generative AI, developer tools, SaaS, fintech, commerce, consumer technology, marketplace, insurance, mobility, deep tech, health technology, enterprise SaaS, and enterprise automation. The listings span Indian operating locations; Zeta’s listed headquarters is San Ramon, California, and is identified as such.

The inherited 32 records retain their existing `source_url` and are marked `Needs review`; their company/founder fields were not all independently rechecked during this pass. The source audit labels them accordingly. The eight added records have linked primary or reputable company/investor sources; source notes and corroborating URLs are in [`data/startup-source-audit.csv`](data/startup-source-audit.csv). The seed has 40 core-complete listing records (company name, website, industry, description, location, and source link). This completeness definition does not mean that optional founder or careers fields are present or independently verified.

Founder LinkedIn URLs and founder emails are null for all 40 records. Founder names are present for 38; two are unknown. Careers URLs are present for the eight newer entries and null on 32 inherited entries. This is a small sample, not an exhaustive or live database; office locations and source pages can change. The list is intended to surface technically oriented companies, not to imply that any company is hiring or has a suitable opening.

- Dataset export: [`data/startups.csv`](data/startups.csv)
- Source audit: [`data/startup-source-audit.csv`](data/startup-source-audit.csv)
- Runtime data: [`src/lib/startups.ts`](src/lib/startups.ts)

## Matching and personalization

The browser shows five weighted categories: skills 35%, industry interests 25%, experience and projects 20%, location 10%, and career interests 10%. Tokens from the profile are compared with tokens in the company’s industry and description. Category points are the matched input-token share multiplied by its weight; location contributes its full weight on a text match. Empty inputs contribute zero. The total is a heuristic for exploration, not a prediction of hiring likelihood. Token overlap does not understand synonyms or context.

Drafts use profile and startup fields currently in the workspace. The fallback template is deterministic and the draft remains editable. The model prompt instructs Ollama to use only supplied facts, but model output can still be wrong and must be reviewed. Candidate email is removed from generation requests.

## Founder contact and email safety

The seed has no founder email addresses. Unknown founder emails and LinkedIn URLs remain blank. Imported contact values are labeled as unverified until reviewed.

Live discovery uses the community-maintained `yc-oss/api` mirror of the public YC directory; it is not comprehensive web search. Founder names can come from robots-permitted YC company profiles and company-owned pages. Email addresses are extracted only from robots-permitted company pages. Inference is attempted only when multiple public addresses on one domain support a pattern. MX records indicate domain mail routing only, not mailbox existence or deliverability. Review all evidence; no inferred address is verified.

The test-send UI sends to the candidate profile address, never to a founder-contact field. The API additionally requires `to`, `profileEmail`, and the server-side `SMTP_TEST_RECIPIENT` allowlist to match. Configure that allowlist only with an inbox you control. This is not account-level identity verification; anyone who can access an unprotected deployment may be able to use the configured test inbox. Do not set it to a founder address. Outreach status values such as `Contacted` and `Replied` are manual notes; FOUNDR does not send outreach or track replies.

## Local setup

Requirements: Node.js 20.19 or newer and npm.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Ollama and SMTP are optional. Do not commit `.env.local` or expose private integration credentials using `NEXT_PUBLIC_*` variables.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `OLLAMA_BASE_URL` | No | Private Ollama-compatible endpoint; defaults to `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | No | Model name; defaults to `llama3.1` |
| `SMTP_HOST` | Only for test email | SMTP server hostname |
| `SMTP_PORT` | Only for test email | SMTP server port |
| `SMTP_USER` | Only for test email | SMTP username |
| `SMTP_PASSWORD` | Only for test email | SMTP password |
| `SMTP_FROM` | Only for test email | Configured sender address |
| `SMTP_TEST_RECIPIENT` | Only for test email | The one inbox the server permits as the test recipient; use an inbox you control |

Discovery requires no API key. The server must be able to reach `https://yc-oss.github.io/api/companies/all.json`, public company websites, and DNS. Network failures are surfaced; no fallback or fabricated startup records are returned.

### Ollama

1. Install and start [Ollama](https://ollama.com/download).
2. Pull a model, for example `ollama pull llama3.1`.
3. Set `OLLAMA_BASE_URL` and `OLLAMA_MODEL` in `.env.local`, then restart Next.js.
4. Regenerate a draft and check the status shown by FOUNDR. When Ollama is unreachable or returns an unusable result, the route returns its template fallback.

No model response was verified during this repository review. In hosted deployments, `127.0.0.1` refers to the application container; configure a private reachable endpoint and network controls.

## CSV format

Imports require `company_name` (or `name`), `industry`, `description`, and `location`. Optional columns are `website`, `founder_name`, `founder_linkedin`, `founder_email`, `careers_url`, `funding_stage`, and `source_url`. Quoted commas, escaped quotes, and quoted newlines are supported. Missing founder/contact values stay unknown; malformed non-empty URL fields are rejected. Repeated company names are skipped with a visible count. Imported rows are marked `Needs review` and persisted in this browser. Export includes the current browser dataset; test export/reimport skips duplicates.

## Run checks

```bash
npm run lint
npm test
npx next typegen
npx tsc --noEmit --pretty false
npm run build
```

**Latest verified results (7 December 2026):** `npm test` passed **10 tests, 0 failed** in this checkout. ESLint, Next route type generation, TypeScript (`tsc --noEmit`), and the Webpack production build passed in `/private/tmp/foundr-audit`. Before those checks, source, tests, dependencies, configuration, and public assets were compared against this checkout; the only difference was the updated `src/app/page.tsx`, which was copied into the isolated validation copy. Direct lint and TypeScript-generation/check commands in the iCloud-backed checkout stalled without diagnostics. The default Turbopack build has a separate runner process/port restriction recorded in [`docs/QA-REPORT.md`](docs/QA-REPORT.md). A successful local build does not verify deployment.

Discovery parsing, ranking, validation, robots, and email-pattern rules have automated Node tests. The UI/API checks and their limits are recorded in [`docs/QA-REPORT.md`](docs/QA-REPORT.md).

## GitHub and deployment

The source is hosted at [github.com/SharveeshM1/FOUNDR](https://github.com/SharveeshM1/FOUNDR). **Vercel deployment is NOT VERIFIED:** no preview or production deployment has been performed. To create a Vercel preview from the repository:

```bash
npx vercel login
npx vercel link
npx vercel deploy
```

Ollama settings are optional; leave them unset to use template generation. If configured, the endpoint must be private and reachable from the Vercel function; `127.0.0.1` points to that function's container. Do not configure SMTP on a public deployment until authentication, rate limits and account ownership checks are implemented. Review the preview, then deploy production only after approval with `npx vercel deploy --prod`.

## License

No license file is included. The repository is public, but publication alone does not grant permission to reuse or redistribute its code. Choose a license only after deciding what reuse terms you want.

## Known limitations

- No account system, server database, cross-device sync, or server-side profile persistence.
- No live job-board or applicant-tracking-system integrations, job-posting ingestion, recruiter discovery workflow, or role-specific opportunity matching. The current finder searches a bounded set of YC-listed startups, not open jobs.
- The 32 inherited company records have not all had their founder and description fields re-audited in this pass.
- Live discovery is limited to YC-indexed startups; it is not a general-purpose web search engine.
- Company site parsing is best effort, can miss founder identity and contact facts, and may surface ambiguous text. Accessible pages are subject to robots.txt, timeouts, size limits, and same-host-only link crawling.
- **Individual mailbox verification is NOT VERIFIED.** MX checks confirm domain mail routing only, not mailbox existence or delivery. Publicly disclosed email addresses can be stale; inferred patterns are low-confidence candidates and are never marked verified.
- PDF extraction is heading-based and may not work on image-only/scanned resumes. Review the result.
- Match scoring is keyword overlap, not semantic or hiring-probability scoring.
- **Ollama inference is NOT VERIFIED.** The deterministic template fallback returned a synthetic response; generated text needs human review.
- **SMTP email delivery is NOT VERIFIED.** With a synthetic allowlisted inbox and no credentials, unauthorized, mismatched and invalid recipients were rejected; the matching inbox was refused because SMTP credentials were absent. No email was sent. The allowlist does not provide authentication or rate limiting.
- Latest checks: 10 tests passed, 0 failed; ESLint, route type generation, TypeScript, and the Webpack production build passed in an isolated copy verified against this checkout. Direct checks in the iCloud-backed checkout stalled on file reads; the default Turbopack build hit a runner process/port permission error. See the QA report for details.
- Browser checks covered text-PDF extraction for name/education, empty/broken PDF errors, profile persistence, quoted/multiline CSV import, duplicate/invalid/missing-column handling, export/reimport, save/remove, draft edit/copy/save, outreach status persistence, and discovery overflow at 390/768/1024/1440 px. Large PDFs, all extracted sections, all-screen visual review, and every responsive modal/table state remain unverified.
- Source links and company details may change; the audit records which sources were newly reviewed and which are inherited.

## Future improvements

Add job and startup sources with role-level evidence; improve resume parsing and matching with a reviewed evaluation set; add per-source freshness checks; and support authenticated, privacy-reviewed persistence. Only after those foundations should FOUNDR consider consent-aware contact verification, user-authorized Gmail/Outlook integration, reply detection, and opt-in follow-up scheduling. The roadmap and architecture boundaries are in [Product methodology](docs/PRODUCT-METHODOLOGY.md) and [Product research](docs/PRODUCT-RESEARCH.md).
