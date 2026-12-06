# FOUNDR — Product and Engineering Methodology

**Review date:** 6 December 2026
**Scope:** Current repository implementation; no deployment or live account integrations were performed.

## 1. Product approach

FOUNDR is a startup discovery and personalized founder-outreach workspace. The repository does not contain the original Proofr assignment, so this report does not infer its requirements. The current product flow is visible in the application:

1. A candidate opens the landing page and workspace.
2. The candidate enters a profile or uploads a PDF; PDF.js extracts a possible name/email and text under recognized headings in the browser.
3. A local company list is searchable and filterable; score categories and company sources are visible.
4. A draft uses candidate profile and company listing data. The draft can be edited, regenerated, copied and saved.
5. Drafts have manual outreach states; profile, saved IDs, drafts, activity and imports live in browser storage.

The core workflow is implemented in `src/app/page.tsx`. Email generation and SMTP test sending are separate API routes. This architecture is a product prototype, not a multi-user deployment. The initial minimal brief is not checked in, so mapping to undocumented acceptance criteria cannot be independently reconstructed.

## 2. Dataset sourcing and coverage

The runtime list and static export each contain **40 records**. Thirty-two were present in the repository before this pass; eight were added with public sources reviewed during this pass. The inherited source URLs were retained, but this pass did not independently validate every inherited founder, company-description or location claim. Their audit rows explicitly record that gap. Newly added source notes link to the sources used for product description, location, founder name and careers URL where available.

### Observable distribution

- **Industry labels:** AI (5), Generative AI (2), developer tools (3), SaaS (7), enterprise SaaS (1), enterprise automation (1), FinTech (11), commerce tech (1), consumer tech (1), marketplace (1), InsurTech (1), mobility tech (2), deep tech (2), health tech (2).
- **Locations in the records:** Bengaluru (27), Mumbai (3), Chennai (4), Delhi NCR (2), Hyderabad (2), Gurugram (1), and San Ramon, USA (1). San Ramon is Zeta's headquarters; the database is India-focused, but not every listed company is headquartered in India.
- **Core fields:** all 40 have company name, website, industry, description, location and source URL.
- **Founder name:** present on 38; unknown on two.
- **Founder LinkedIn and email:** unknown on all 40; these fields are null.
- **Careers URL:** present on eight newly added records; absent on 32 inherited records.

“Complete” here means the six core listing fields above are populated. It does not mean optional contact data is present or that every inherited field was independently reverified. Details are in `data/startup-source-audit.csv`; the matching static CSV is `data/startups.csv`.

### Selection and cleaning

The inherited list has no recorded selection rubric, so I cannot claim that all 32 were selected under a documented process. The eight additions focus on payment infrastructure, HR software, customer engagement, cloud communications, merchant software, electric mobility, and banking technology. These products offer technical domains relevant to software and AI candidates; that is not evidence that a specific team is hiring.

The app keeps unknown founder contact fields null. Imported rows require company name, industry, description and location; URLs are constrained to HTTP(S), imported listings are labeled `Needs review`, and import does not invent defaults. The source audit differentiates inherited links from newly reviewed evidence.

## 3. Founder-email discovery method and cost

FOUNDR does **not** find, infer, validate or store seed founder email addresses. No email pattern should be guessed from a person's name and company domain. A responsible future process would be:

1. Confirm company identity and domain from its official website.
2. Confirm the founder's name and role from a company leadership page or a reputable company/investor source.
3. Check the official contact page for a published business contact. Prefer a general company channel when no founder contact is published.
4. Record the exact source and access date for each field. A domain match alone does not prove an address belongs to a founder.
5. Use a verification provider only after a candidate address was obtained lawfully. Store the provider's result and timestamp, and recheck before use.
6. Do not send outreach automatically. Respect consent, applicable privacy rules, provider terms and unsubscribe requests.

Suggested result labels are operational descriptions, not claims FOUNDR currently calculates:

- **Valid:** provider reports the address as deliverable at check time; this is not a guarantee of inbox ownership or future delivery.
- **Invalid:** provider reports the mailbox/domain/address as undeliverable.
- **Catch-all:** domain accepts arbitrary recipient probes, so the individual mailbox cannot be confirmed.
- **Unknown:** provider cannot reach a useful conclusion.
- **Risky:** provider flags a disposable, role-based, toxic, or otherwise risky destination. Preserve the provider's specific reason rather than collapsing it into “valid.”

**Free/manual:** public-site research has no direct vendor fee, but staff time and usage constraints are not measured. This prototype has no email discovery workflow.
**Paid verification reference:** ZeroBounce's public service page lists a minimum pay-as-you-go purchase of **$39 for 2,000 verification credits**. That is an effective allocation of $19.50 per 1,000 credits if the full minimum pack is used; the cash outlay is still $39, before tax. This is verification only, not contact discovery, outreach sending or labor. Pricing can change. See [ZeroBounce services and pricing](https://www.zerobounce.net/services) and [ZeroBounce pricing](https://www.zerobounce.net/pricing). Hunter's plans and credit rules are published at [Hunter pricing](https://hunter.io/pricing); no fixed per-1,000 estimate is included because credit use and billing vary by plan.

## 4. Matching and personalization

The score is implemented as token overlap between candidate fields and each company's industry plus description. For each category, the app divides matched candidate tokens by the unique candidate tokens supplied, then multiplies by the category weight (rounded to integer points). Location contributes ten points when a selected location token occurs in the company's location. Empty profile categories contribute zero.

| Category | Weight |
| --- | ---: |
| Skills | 35% |
| Industry interests | 25% |
| Experience and projects | 20% |
| Location | 10% |
| Career interests | 10% |

It is transparent but shallow: token overlap misses synonyms, negation, seniority, actual role availability and context. It must not be interpreted as hiring likelihood.

The draft template uses candidate name, education, experience, skills and projects when present, along with the selected company's name, founder name, industry and description. The optional model prompt instructs Ollama not to add facts and the result stays editable. This instruction reduces but cannot eliminate model hallucinations. Candidate email is excluded from the generation request. No Ollama response was observed in QA, so model quality is unverified.

## 5. Tools and AI

| Tool | Evidence in this repository/review |
| --- | --- |
| Next.js, React, TypeScript | Installed dependencies and `src/app` implementation |
| Tailwind CSS | Tailwind 4 imported through the PostCSS setup; most UI styles are explicit CSS in `globals.css` |
| PDF.js | Pinned `pdfjs-dist` 5.5.207 and matching public worker/license |
| Matching engine | Local token-overlap function in `src/app/page.tsx` |
| OpenAI Codex | Used to inspect and edit this repository during this work |
| VS Code | No repository evidence; use is not claimed |
| Ollama / language model | Optional API integration, default model string `llama3.1`; no successful inference was verified |
| Vercel | Deployment target documented only; no Vercel deployment was made |

## 6. Stack and architecture

```mermaid
flowchart LR
  U[Candidate browser] --> N[Next.js App Router]
  N --> S[Local seed: TypeScript]
  U --> L[localStorage]
  U --> P[PDF.js browser parser]
  U --> G[Email generation API]
  G --> O[Optional private Ollama]
  G --> F[Deterministic local template fallback]
  U --> M[SMTP test API]
  M --> A[SMTP_TEST_RECIPIENT allowlist]
  A --> E[SMTP provider]
```

The repository uses an App Router client workspace, typed local seed records, browser storage and two server API routes. The style system is mostly custom CSS; Tailwind's PostCSS import is configured. No database, authentication, external search index, verification vendor, or reply integration is present.

The stack minimizes external services for the current prototype and makes the candidate workflow usable without AI or mail configuration. Those are current properties; no historical decision log or measured cost comparison exists.

## 7. Cost record

These are observed configuration facts, not a production quote:

| Cost area | Current prototype | What is unknown |
| --- | --- | --- |
| Development | No timesheet or labor-cost record in the repo; cost not quantified | Engineering/design hours and rates |
| Hosting | No Vercel project or bill verified; Vercel currently lists Hobby at $0/month for personal, non-commercial projects and Pro at $20/month plus usage (USD, before tax). This is reference pricing, not a selected plan or project estimate. See [Vercel pricing](https://vercel.com/pricing). | Plan, bandwidth, functions and region |
| Database | No external database in the implementation | Future persistence provider and usage |
| AI inference | Optional Ollama endpoint; no inference result verified | Hardware/hosting and token-equivalent cost |
| Email sending | SMTP optional and unconfigured in `.env.example` | Provider, volume, domain reputation, per-message cost |
| Email verification | Not integrated. ZeroBounce smallest listed pay-as-you-go pack: $39 / 2,000 credits | Taxes, future vendor prices and contact discovery spend |
| Manual sourcing | No direct vendor fee assumed for public pages | Labor time; not measured |

Do not describe the prototype as “free to operate” in production: that cannot be established from the repository. Local software and hardware, bandwidth, provider charges and staff time are separate.

## 8. Limitations and trade-offs

- A 40-company static list is limited and partly inherited; 32 rows were not fully re-audited in this pass.
- Public company pages may change and may omit founder, careers or location details.
- The seed contains no founder emails or LinkedIn URLs; the app does not enrich contacts.
- PDF extraction reads at most eight pages, is heading-based, and is not OCR; image-only or unusual resume layouts may need manual entry.
- Keyword matching is not semantic and has no job-opening data.
- Browser storage is local to one browser and can be cleared; there is no user account or synchronization.
- The generate-email route returned a synthetic template fallback response and validates missing startup context. Ollama inference, timeout, invalid-model and empty-response cases were not exercised. SMTP allowlist mismatch/invalid cases returned 400; a matching synthetic test inbox without SMTP credentials returned 503. No email was sent.
- SMTP allows only the server-configured test inbox, but there is no authentication or rate limiting. A public deployment should not enable SMTP until those controls exist.
- Lint, TypeScript checking and a Webpack production build passed in an isolated local copy. The package build script now selects Webpack so CI/Vercel use the verified bundler. In this runner, Turbopack's CSS worker could not create a process or bind a port; this is documented as an environment restriction, not a successful Turbopack build.
- Browser smoke checks used synthetic data to verify basic PDF extraction, empty/broken PDF errors, profile save/reload, CSV import/export/duplicate handling, save/remove, draft edit/copy/save, outreach status persistence, and horizontal overflow at 390/768/1024/1440 px on discovery. Large PDFs, all screens at every width, and exhaustive edge cases remain unverified.

These limits fit a demonstration workflow but must be addressed before a public multi-user product.

## 9. Product evolution

A credible next version could add a provenance-backed, periodically refreshed company directory; field-level verification history; role and internship detection; semantic matching with candidate feedback; account-backed encrypted persistence; permissioned contact enrichment; consent-based reply tracking; human-approved follow-up recommendations; and ranking analytics. Each should have clear data sources and privacy controls before automation is introduced.
