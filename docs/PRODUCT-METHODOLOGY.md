# FOUNDR product methodology

**Purpose:** Describe what the submitted application actually does, how public product research informs a responsible next architecture, and how FOUNDR could evolve into a candidate-first job outreach platform. Product capabilities marked **proposed** are not implemented.

## 1. Problem statement

Candidates looking for early-career opportunities often need to piece together company information, job signals, people to contact, and personal context across disconnected sources. They must then judge fit and write a credible introduction without overstating their experience. FOUNDR addresses part of this problem today: it helps a candidate explore a small set of technology startups, understand keyword-based company/person overlap, prepare an editable founder introduction, and manually track what they have done.

FOUNDR now finds a bounded set of real job-board listings and compares them with candidate-entered and reviewed resume evidence. It does not verify that a role remains open or that a candidate is eligible. A startup hiring signal is not proof of a suitable vacancy. The product opportunity is to deepen source-backed fit and candidate-controlled, role-specific outreach—not to turn the prototype into an autonomous bulk sender.

## 2. Target users

**Primary user:** A student, recent graduate, or early-career candidate who wants to explore technology teams and initiate thoughtful conversations with founders or relevant employees.

**Future users:** Candidates applying to early-career jobs and internships who need role/company fit explanations, recruiter or hiring-contact context, and help managing reviewed outreach.

**Not the target today:** Sales teams, recruiters sourcing candidates, or users expecting an exhaustive job board, verified contact database, shared team CRM, automated application submission, or guaranteed interview outcomes.

## 3. Existing FOUNDR workflow (implemented)

1. A candidate enters a profile manually or uploads a text-based PDF. PDF.js extracts text locally in the browser from up to eight pages. Section, skill, and achievement claims retain excerpts and begin pending; the candidate can edit, accept, or dismiss them. Only accepted evidence is used for evidence-based skill matching.
2. The candidate browses 40 bundled startup records, imports a CSV, or requests live discovery. The discovery route searches the public YC OSS company index, requires an India location signal, ranks against profile terms, and returns at most five results per run.
3. The server checks permitted public YC/company pages for founder evidence and public email strings. Source links, timestamps, confidence, and crawl state are retained. MX lookup is only a domain mail-routing check. Inferred email patterns remain explicitly unverified.
4. The candidate requests live job listings through the server route from Remotive and Arbeitnow, then filters AI, ML, software, backend and related engineering roles by location, work mode, employment type and posting freshness. The candidate profile stays in the browser; it is not sent to either job provider.
5. The browser computes explainable startup and job match scores. Job matching considers recognized skill aliases in profile fields and accepted resume evidence, relevant experience/project overlap, and only explicit recognized education requirements. It shows direct matches, missing evidence, transferable-skill suggestions (not counted as direct matches), evidence coverage, freshness and a next step. The deterministic score is not semantic or predictive.
6. For saved opportunities, the candidate can inspect listing-derived responsibilities and qualifications and clearly labeled preparation suggestions. Company facts are not synthesized where none are supplied.
7. The candidate creates and edits job-specific recruiter, hiring-manager, LinkedIn, application-email, cover-letter, and follow-up drafts. Draft context is based on the profile and listing; user-provided recipient details and actual prior-interaction context are optional/context-specific. Sources used are displayed. A deterministic template is available; an optional configured Ollama-compatible endpoint can generate text, which still needs review. No job message is sent.
8. The candidate saves or dismisses opportunities and manually tracks status, applied/follow-up dates, notes, contacts they sourced, and interaction history. Dashboard counts reflect recorded browser-local state only. Profile, evidence, startup records, jobs, drafts and activity persist in browser `localStorage`. An optional SMTP route can send only to one server-configured self-test inbox. FOUNDR does not send job/founder outreach, manage scheduled sequences, discover recruiters automatically, or detect replies.

Company fit is an explainable token-overlap heuristic weighted across skills (35%), industry interests (25%), experience/projects (20%), location (10%), and career interests (10%). Founder matching compares exact meaningful profile terms with an available public biography. Neither score is semantic matching or a hiring-likelihood prediction.

The bundled catalog has 40 records, including 32 inherited records marked `Needs review`; live discovery uses the YC OSS index and bounded robots-aware checks of public pages. Public email strings are sourced, not mailbox-verified. An inferred pattern requires at least two same-domain examples with a consistent pattern and remains low-confidence. MX lookup confirms mail routing for a domain only, not a recipient mailbox.

The current startup discovery path uses no paid search or email-verification provider, so its marginal external data/API fee is **$0 per 1,000 founder-profile records**. This is not a cost per 1,000 verified inboxes, and excludes hosting, bandwidth, compute, human review, engineering, and other operational costs. Job discovery currently has no API key cost, but public access is subject to source-specific limits and terms; "no key" does not establish a right to commercial use. No production cost or mailbox-verification price is claimed.

Implementation details and limits are in [ARCHITECTURE.md](./ARCHITECTURE.md), [README.md](../README.md), and the [QA record](./QA-REPORT.md).

## 4. Mapped workflow understanding

Mapped at [mpped.com](https://mpped.com/) is a candidate-recruiting workflow, not a generic sales engagement tool. Its public landing-page demo depicts resume/profile intake, extracting facts, ranking bankers/analysts by common connections, creating personal first-email drafts, and moving toward scheduled conversations. Its [FAQ](https://mpped.com/faq) describes user approval before sending through a connected Gmail or Outlook account, an outreach pipeline, meeting/calendar support, and follow-up emails presented as drafts after 7, 14, and 21 days while a contact remains in a Contacted state. The FAQ states that Gmail inboxes are not read and Outlook reply reading is optional.

These are public-page and FAQ observations. The demo is illustrative, not independent evidence of backend behavior, profile coverage, deliverability, or results. FOUNDR should adopt the useful workflow principles—shared-context matching, source/profile review, human approval, and relationship tracking—while preserving its own India-focused startup identity and extending toward job/role discovery.

## 5. Competitor analysis

The researched products address different parts of the journey:

- **Mapped:** Candidate-focused people matching, commonality-based introductions, mailbox/calendar workflow, and networking pipeline. It is the closest interaction model for FOUNDR.
- **Instantly:** B2B lead discovery, enrichment/verification, campaigns, warm-up, inbox management, and campaign analytics. This shows the operational breadth required for scaled outbound, not what FOUNDR needs to build first.
- **Smartlead:** Campaign and mailbox infrastructure, lead verification, sender rotation/warm-up, unified inbox, and automation. Its architecture highlights sending limits, mailbox health, and reply attribution as first-class systems.
- **lemlist:** Contact enrichment, email verification, personalized multichannel sequences, conditional follow-up, unified inbox, and deliverability tooling. It demonstrates how channel expansion and workflow branching compound product complexity.

The feature-by-feature evidence and official links are maintained in [PRODUCT-RESEARCH.md](./PRODUCT-RESEARCH.md). Vendor claims are not treated as independently verified performance results.

## 6. Feature comparison

| Capability | FOUNDR today | Mapped public workflow | Sales engagement suites | FOUNDR direction |
| --- | --- | --- | --- | --- |
| Candidate profile | Manual/editable local fields; local PDF text extraction with pending, excerpt-linked review | Resume and profile answers | Usually lead/persona or sales-team profile | Evaluated extraction, user-controlled evidence retention, and deletion |
| Discovery | Remotive/Arbeitnow public job APIs; YC-indexed startups with India signal, up to five per run | Bankers/analysts ranked by background | B2B contacts, accounts, or user-supplied leads | Broader permitted job sources plus relevant companies and people |
| Match reasons | Weighted startup text overlap, exact founder bio terms, and explainable job skills/experience/projects/education overlap using reviewed evidence | Shared school, activities, experience, and other connections | Campaign targeting and personalization data | Evaluated, explainable role fit and contact relevance with source evidence |
| Contacts | Public-page extraction; MX only; no mailbox verification | Professional profile data; user confirms address per FAQ | Enrichment/verification products vary by vendor | First-party/user-supplied or approved provider data with provenance |
| Personalization | Editable founder and job drafts; evidence-linked profile/listing context; optional Ollama | Contextual first email; review before send | AI-assisted personalization at campaign scale | Grounded, source-linked drafts that require user approval |
| Follow-up | User-entered follow-up date and context-based draft; no scheduler | Follow-up drafts and networking stages | Automated sequences and conditional workflows | User-approved reminders/drafts first; automation only with safeguards |
| Email and replies | SMTP self-test only; no user mailbox or reply integration | User mailbox send, optional reply visibility | Multiple mailboxes, warm-up, unified inbox, analytics | OAuth-authorized send/reply loop after privacy and safety work |
| Persistence/analytics | Browser localStorage; manual application/contact history and recorded-state dashboard counts | Account-backed pipeline and meeting workflow per FAQ | Campaign, inbox, and deliverability metrics | Authenticated records and outcome events; no vanity-only metrics |

## 7. Technical architecture

### Current architecture

- Next.js 16 App Router, React, TypeScript, and browser-local workspace state.
- `src/app/api/discover/route.ts`: bounded live discovery and public-page extraction.
- `src/app/api/generate-email/route.ts`: validated context, optional Ollama call, deterministic template fallback.
- `src/app/api/send-test-email/route.ts`: optional Nodemailer route restricted to a server allowlisted self-test inbox.
- `src/lib/discovery-core.mjs` and `generation-core.mjs`: pure ranking, parsing, matching, and validation logic.
- `src/app/api/jobs/discover/route.ts`: server-side public job-source requests, response normalization, source availability reporting, and six-hour Next.js cache revalidation.
- `src/app/api/generate-job-draft/route.ts`: validates profile/listing/recipient context, calls optional Ollama, validates model output, and returns a deterministic editable template if the model is unavailable or unusable.
- `src/lib/jobs-core.mjs`: provider normalization, source-URL allowlisting, role-family filtering, deduplication, freshness labels, persisted-record validation, listing-derived opportunity analysis, evidence-aware explainable profile matching, and stable ranking.
- `src/lib/resume-core.mjs`: bounded local text extraction into editable, excerpt-linked pending evidence.
- `src/lib/job-draft-core.mjs`: job-draft request validation and deterministic context-grounded templates.
- `src/lib/types.ts` and `src/app/page.tsx`: browser-local saved opportunities, manual application history, context source display, and dashboard summaries.
- No login, database, durable worker queue, automatic recruiter discovery, Gmail/Outlook OAuth, mailbox verifier, inbox sync, campaign scheduler, or reply ingestion.

### Proposed architecture

Keep the Next.js application and API together for the next increment. Add a dedicated Python/FastAPI service only if resume parsing, source connectors, or model/ML processing warrant a separate runtime; the current TypeScript routes are adequate for the existing prototype.

For a production candidate product, add:

- **PostgreSQL** for user-scoped candidates, profile versions, opportunities, companies, people, source evidence, contact states, match explanations, drafts, approvals, send/reply events, and notes.
- **One durable background worker/queue** for source refresh, parsing, enrichment, and matching. Redis with a small worker framework is sufficient initially; require idempotent jobs, bounded retries, rate limits, progress state, and dead-letter visibility.
- **Object storage only if needed** for user-approved resume retention; otherwise parse locally or discard source documents after extraction.
- **Provider adapters** for job/company sources, approved contact verification, LLMs, Gmail/Microsoft OAuth, and calendar APIs. Each adapter must have explicit scopes, provenance, provider-specific failure states, and a replaceable interface.
- **A model gateway/orchestrator** for evidence-bounded structured generation, prompt versioning, schema validation, cost/time budgets, and opt-out/provider controls.

Do not add a vector database, event-stream platform, Kubernetes, or separate microservices before measured scale or functionality requires them.

## 8. Data flow

1. PDF text is extracted locally and normalized into pending evidence records with section labels and excerpts. Candidate review edits, accepts, or dismisses claims. Accepted values may be incorporated into their corresponding profile fields and only accepted evidence informs evidence-based skill matching.
2. The browser asks `GET /api/jobs/discover` for listings. The server fetches Remotive's remote-job API and Arbeitnow's job-board API with six-hour cache revalidation, bounded responses, timeouts and redirect rejection. Neither provider receives candidate profile data.
3. `jobs-core.mjs` accepts only supported provider records with source-host URLs and target engineering role titles, normalizes dates and work modes without inferring onsite from a false remote flag, cleans descriptions, and deduplicates by company/title/location while keeping source citations.
4. The browser filters/ranks current returned records against the profile and accepted evidence. Deterministic ranking uses available profile data, then stable tie-breakers. Listing analysis surfaces only text-derived responsibilities and qualifications; preparation items are suggestions, while missing company information remains explicitly unavailable.
5. Saved/dismissed state, status, applied/follow-up dates, notes, user-supplied contact details, interaction history, and editable job drafts remain in localStorage. Dashboard counts are calculated from these explicit records, not inferred email/application events. The source link is retained so users can verify a role and apply at the original listing.
6. A future source connector should fetch job/company records under source terms, rate limits and robots rules. Normalize and deduplicate them; store source URL, observed time, expiry/freshness, and source-specific role status.
6. Future records can map each role to a company and, only when evidence supports it, a recruiter or relevant employee. Store evidence separately from inferred relations.
7. A future persistent product can match candidate-to-role and candidate-to-person; persist reason codes, source evidence IDs, and model/ranker version so displayed explanations can be reproduced.
8. The current drafting layer builds from candidate profile fields and the selected job; recipient information and prior-interaction context are user-supplied. Drafts are editable and unsent. Future versions may add source-backed recipient context.
9. For future sending, obtain mailbox authorization, show the exact recipient/subject/body, require explicit approval, then write an idempotent send event.
10. Process provider delivery/bounce/reply events; pause pending follow-ups on replies, opt-out, bounce, role closure, or manual stop. Keep uncertain classifications reviewable.
11. Report meaningful outcomes such as conversation, meeting, referral, application, and source correction. Do not equate email opens with interest.

## 9. AI and automation strategy

Use deterministic extraction, validation, deduplication, and ranking wherever possible. Resume evidence starts pending and does not participate until accepted. The job matcher recognizes a bounded skill and education vocabulary, normalizes aliases, uses evidence in skills/experience/projects, compares experience/projects to listing language, and only scores education when the listing contains an explicit supported requirement. It does not call an LLM or embedding service; its score indicates available evidence overlap, not hiring probability. Optional Ollama generation applies only to drafts; model output is bounded and shape-checked, with a deterministic fallback. It must not invent qualifications, recipient identity, shared background, company facts, or hiring interest.

Automation should follow confidence and user impact: automatically refresh public sources and prepare drafts; ask a person to confirm uncertain identity/contact and approve every message. Future sequences should begin as reminders/drafts. Any later automated sending should be opt-in, low-volume, bounded by provider limits, pause on reply/bounce/opt-out, and have a global kill switch. No bulk sending is part of the current application.

## 10. Email personalization strategy

Job-specific generated drafts use one or more of:

- candidate facts the candidate reviewed and approved;
- job requirements or company facts with a current source;
- recipient role or biography evidence with a direct source;
- a clearly stated, non-inferred shared context.

The draft should state why this specific role/team is relevant, offer one concise proof point, and make a low-pressure ask. The UI displays the job listing and user-entered recipient provenance where available. Candidate email and discovered contact fields are not sent to Ollama. A weak profile uses neutral phrasing rather than an invented hook. Drafts remain editable; no job draft can be sent from this workflow.

## 11. Scalability considerations

- Replace synchronous multi-site discovery with queued, per-source jobs and cached results; respect provider quotas, robots rules, and backoff.
- Track freshness and record changes for roles/contacts so closed or stale opportunities are not repeatedly recommended.
- Use database uniqueness constraints for normalized source IDs/domains and idempotency keys for imports, jobs, and sends.
- Paginate/filter results server-side when the candidate and source catalog outgrow a browser payload.
- Make background work observable with job status, timing, retries, source error counts, and cost per successful opportunity—not hidden failure or fabricated fallback data.
- Introduce ranking/embeddings only after a reviewed evaluation set shows deterministic terms are inadequate; keep explanations and a rollback path.
- Bound model tokens, request sizes, latency, and per-user usage. Cache reusable public-company context, not private candidate prompts across users.

## 12. Security and privacy

- Move from `localStorage` to authenticated, user-scoped persistence before supporting multiple users or sensitive resumes. Enforce server-side authorization on every read/write and tenant boundary.
- Minimize resume and contact retention, encrypt sensitive data in transit and at rest, support export/deletion, and clearly state what leaves the browser.
- Do not place OAuth tokens or service credentials in client code or `NEXT_PUBLIC_*`; encrypt refresh tokens and request only necessary provider scopes.
- Treat public contact discovery as collection of personal data: use lawful sources, respect site terms/robots and deletion/opt-out requests, retain field-level provenance, and never describe MX as mailbox verification.
- Protect source fetchers against SSRF, unsafe redirects, oversized responses, and excessive request rates. Keep existing same-host, public-address, timeout, response-size, and robots checks under regression tests.
- Require CSRF protection, rate limits, abuse monitoring, explicit recipient confirmation, and auditable approval before enabling any user-mailbox send route.
- Do not share candidate documents or contact data with an LLM provider without clear disclosure and consent; configure retention/training controls where available.

## 13. Technical trade-offs

- **Next.js now vs. FastAPI later:** one runtime is easier to operate and already works. Python is justified if parsing/ML/data tooling becomes valuable enough to pay for a second service and deployment boundary.
- **Keyword matching vs. semantic models:** current scoring is cheap and explainable but misses synonyms/context. Semantic ranking may improve recall but adds evaluation, cost, privacy, and explanation risks.
- **Public pages vs. paid data:** current discovery is no-key and avoids provider fees but is narrow and best-effort. Paid enrichment may improve coverage but brings cost, licensing, accuracy, and personal-data obligations.
- **Browser storage vs. PostgreSQL:** local state is easy for a prototype and keeps data off the server, but is not durable, shared, authenticated, or suitable for production confidentiality.
- **Manual review vs. automation:** human approval slows throughput but fits career outreach, where mistaken identity or tone has personal consequences.
- **More channels vs. focus:** phone/LinkedIn/WhatsApp may raise response opportunities but greatly expand permissions, compliance, and user-expectation surface. Start with email and a manual reminder flow.

## 14. Limitations

- Startup discovery remains limited to the public YC index and at most five India-signal results per request; it does not establish that a vacancy is open.
- Job discovery currently uses only Remotive's public remote-jobs API and Arbeitnow's public board API. Remotive listings can be delayed by 24 hours; Arbeitnow is Europe-focused. Coverage is not exhaustive, availability can change, and results must be verified at the original source.
- Arbeitnow describes its API as free/keyless but asks commercial users to contact the publisher. Remotive requires attribution, direct links, delayed listings, request limits, and disallows using listings to collect signups. Review current source terms before operating or commercializing the integration.
- Job title-family filtering can omit relevant titles and cannot validate eligibility, application status, or whether the role is still open. Posting age is a warning, not a closure signal.
- Resume extraction is heading/keyword based, local, and not OCR. Evidence can be missed or miscategorized; candidate review is required. Accepting a claim is a user decision, not independent verification.
- Job match score uses a fixed recognized skill list and keyword overlap, not semantic relevance, calibrated scores, or an evaluated recommendation model. Unknown profile evidence is not evidence that a skill is absent.
- Existing seed data is small; 32 inherited records are explicitly marked `Needs review`.
- Founder extraction is heuristic and partial. MX confirms domain routing only; individual email existence/deliverability is not verified.
- Profile parsing is local, heading-based, and not OCR. The candidate must review extracted fields.
- Company/person matching uses exact keyword overlap, not semantic relevance or probability of being hired.
- Ollama generation is optional and environment-dependent; deterministic fallback does not verify model output quality.
- Workspace state is browser-local and can be lost; there is no account, database, sync, or cross-device backup.
- Outreach/application statuses are manual. Job drafts are saved but never sent. User-entered follow-up dates do not trigger notifications. The SMTP route is a self-test only; there are no authenticated user mailboxes, founder/job sends, scheduled sequences, reply detection, or delivery analytics. Recruiter discovery is not implemented.
- Competitor descriptions reflect public vendor marketing/help pages consulted on 7 December 2026 and can change. They do not prove comparative outcomes or compliance.

## 15. Future product roadmap

### Stage 1 — Stabilize job discovery and fit

Keep source evidence visible, refresh and report source availability honestly, validate persisted job records, improve role/skill normalization, and evaluate match explanations against reviewed examples. Preserve the existing founder workflow, honest status labels, and manual outreach.

### Stage 2 — Broaden role discovery and source quality

Expand beyond the initial two permitted public sources only after source terms/geographic coverage review. Add source-level correction/closure feedback, freshness checks, search pagination, and a reviewed role-match evaluation. Do not treat a company hiring flag as an actual job opening.

### Stage 3 — Accounts and durable workspace

Add authentication, PostgreSQL persistence, user-scoped profile/draft/saved-role data, encrypted sensitive fields, export/deletion, retention controls, and audit history.

### Stage 4 — Trustworthy contact and drafting

Improve the implemented evidence-review and job-draft workflow with evaluated matching and additional user-tested draft choices. Add recruiter/contact identification only from permitted sources, optional reviewed verification provider, provenance/confidence labels, and consent controls. Until a permitted source is integrated, users may only record contacts they sourced themselves.

### Stage 5 — User-authorized outreach

Add Gmail/Microsoft OAuth, explicit send approval, safe volume limits, idempotent send events, mailbox disconnect/revocation, bounce/reply detection, and a stop/suppression mechanism. Begin with user-created follow-up reminders/drafts; consider automation only after reply, opt-out, and safety behavior is validated.

### Stage 6 — Outcome feedback

Track replies, conversations, referrals, interviews, applications, and user corrections with consent. Use opt-in feedback to improve ranking and source quality; do not train on private candidate data by default.
