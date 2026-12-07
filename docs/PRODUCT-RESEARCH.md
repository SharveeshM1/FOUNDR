# FOUNDR product research

**Research date:** 7 December 2026
**Scope:** Public landing pages, product demonstrations, and official help/documentation pages. No account was created, access restriction bypassed, or product purchased. Competitor claims below describe what the vendors say their products do; they are not independent performance validation.

## Executive summary

FOUNDR now provides a small, explainable discovery workflow spanning two public job APIs and an India-focused startup/founder path. Resume evidence can be reviewed and accepted before matching; job-specific drafts and application history are editable and browser-local. It is not a comprehensive job-search platform, recruiter database, or sending CRM. Its strongest strategic opening is not to imitate high-volume sales engagement suites. It is to connect a candidate's evidence-backed profile to real job opportunities and relevant people, then help that candidate prepare a specific, reviewable introduction and keep track of the relationship.

Mapped (the product at mpped.com) is the closest workflow reference: resume/profile ingestion, people ranked by shared context, personalized first drafts, user-reviewed email scheduling from a personal mailbox, and relationship/meeting tracking. Instantly, Smartlead, and lemlist demonstrate what mature outbound infrastructure adds—contact data, enrichment/verification, sequences, mailbox operations, inboxes, follow-up automation, and analytics. Those layers are expensive, consent-sensitive, and operationally distinct from FOUNDR's existing discovery prototype. They should be staged behind a user-owned, human-reviewed workflow rather than bolted onto the current localStorage app.

## Public job-source review for the FOUNDR implementation

The current job-discovery increment uses two public APIs that do not require application credentials:

| Source | Verified public capability and constraints | FOUNDR implementation decision |
| --- | --- | --- |
| [Remotive remote jobs API](https://remotive.com/remote-jobs/api) and its [API documentation](https://github.com/remotive-com/remote-jobs-api) | Public remote job listings. Remotive says API data is delayed by 24 hours, requests that each listing link back to its Remotive URL and identify Remotive as a source, and says not to use listings to collect signup/email addresses. It recommends no more than four requests per day. | Fetch only from the server with six-hour cache revalidation (at most four cache refreshes per day under normal operation); attribute each listing, retain direct source links, do not require signup or upload profile data. Coverage is remote roles, not a complete job market. |
| [Arbeitnow public job-board API](https://www.arbeitnow.com/api/job-board-api), [API guide](https://www.arbeitnow.com/blog/job-board-api), and [terms](https://www.arbeitnow.com/terms) | Its publisher describes a keyless API with normalized jobs from multiple sources and says it includes European listings. The guide says commercial API use should be discussed with the publisher; the site terms limit general website-material use. | Fetch the published API from the server, cite the source listing, label missing/uncertain work mode accurately, and document commercial-use review as a release gate. The source's public/keyless availability does not itself establish a commercial license. |

These are API/data-source claims from the providers, not an independent coverage or quality audit. FOUNDR also constrains response size/time, rejects redirects, permits only known provider hosts in listing links, filters for relevant engineering title families, deduplicates overlapping company/title/location records, and retains per-provider failures. Remotive's API may lag the underlying posting; Arbeitnow is geographically weighted toward Europe. Both are currently fetched as bounded public feeds, then profile matching and filters run in the browser. The candidate profile is not sent to either provider. No credentials or signup are required by the current implementation.

**Architecture implication:** start with a small server-side adapter boundary and preserve provider/source provenance, rather than scraping job sites or building a generic crawler. Public APIs give FOUNDR real listings without exposing a candidate's profile, but they do not establish completeness, current availability, eligibility, or permission for future commercial service. Broader sources should be added only after reviewing terms, geography, rate limits, attribution and data-retention requirements. Adzuna was not selected: its [API terms](https://developer.adzuna.com/docs/terms_of_service) require a key, constrain use to personal job search/publishing/research absent written agreement, and specify prominent attribution for displayed listings; its commercial terms require written permission beyond a limited trial.

## Mapped (mpped.com): public workflow observations

The public [landing page](https://mpped.com/) includes an embedded hero demo. Its accessible description frames the demo as turning a resume into ranked bankers, drafted/scheduled emails, and coffee chats. The illustrated flow and page copy show:

1. **Build a profile:** upload a resume and answer prompts about background and activities; the product displays extracted facts alongside answers for review.
2. **Rank people, not companies:** show investment bankers/analysts with role, firm, location, rank, and an identified common connection such as school or activity. The landing page advertises 20,000+ profiles; this is a vendor statement, not an independently measured directory size.
3. **Prepare personal drafts:** generate introductions around a real shared connection and the target's professional profile. The public demo shows an example draft and a review/schedule action.
4. **Use the candidate's mailbox:** Mapped's [FAQ](https://mpped.com/faq) says users connect Gmail or Outlook when scheduling their first emails and approve each email before sending. The FAQ states it does not read Gmail; Outlook inbox reading is optional for reply detection.
5. **Manage the relationship:** the FAQ describes a pipeline from first email to coffee chat, calendar/meeting support, and notes. Follow-ups are created as drafts after 7, 14, and 21 days in Contacted; the user must review/send or dismiss them. They are not sent automatically.
6. **Keep the person in control:** its FAQ says users can review/edit drafts and confirm addresses; replies and next steps can be tracked, with differences in reply visibility between Gmail and Outlook.

**Interpretation:** Mapped's key product idea is a ranked person graph and a credible shared-context explanation—not bulk prospecting. Its visible examples emphasize resume details and personal/common connections. The landing demo is illustrative product material; it does not establish backend implementation, source quality, deliverability, or real-world conversion rates. The public FAQ is the source for stated connection, approval, follow-up, and inbox behavior.

## Competitor comparison

| Workflow capability | Mapped (mpped.com) | Instantly | Smartlead | lemlist | FOUNDR today |
| --- | --- | --- | --- | --- | --- |
| Primary workflow | Candidate networking for investment-banking recruiting; rank people by commonality | Broad B2B prospect discovery and sales outreach | Cold-email infrastructure, prospecting and campaign operations | Multichannel outbound prospecting and sales engagement | Public job discovery plus India-focused startup discovery and founder introductions |
| Discovery | Resume/profile-based banker directory; landing page advertises 20,000+ profiles | Lead Finder and vendor-described large B2B contact database, with filters and enrichment | SmartProspect and prospecting/lead workflows marketed with intent signals | People Database, AI contact sourcing, signals and connected lead sources ([lemlist overview](https://www.lemlist.com/ai-info)) | Remotive remote-jobs API + Arbeitnow public job-board API; YC index mirror for startup discovery |
| Enrichment and email verification | FAQ says user confirms each address; public sources/data providers described. No comparable verifier workflow established by reviewed sources | Built-in bulk email verification and lead enrichment are described in [official product/help pages](https://instantly.ai/email-verification) and [Lead Finder documentation](https://help.instantly.ai/en/articles/11364248-lead-finder-formerly-supersearch) | Built-in verifier labels contacts; the [official verifier page](https://www.smartlead.ai/tools/email-verifier) describes safe/risky/invalid/unknown outcomes | Email Finder & Verifier and multi-provider waterfall described in [help docs](https://help.lemlist.com/en/articles/7939921-enrich-leads-with-finder-verifier-and-phone) and [product page](https://www.lemlist.com/product/email-finder-and-verifier?lang=en) | Extracts explicitly public addresses; MX records only indicate domain mail routing. Pattern candidates remain inferred/unknown; no mailbox verification |
| Personalization | Resume/profile plus shared education, activities, and professional background; drafts reviewed by user | AI campaign/copy generation and personalization marketed on [Instantly's product page](https://instantly.ai/) | SmartAgents are marketed to research leads and write personalized email; exact behavior depends on configuration | AI personalization based on lead/company context ([lemlist overview](https://www.lemlist.com/ai-info)); multichannel sequence generation advertised on [lemlist's product page](https://www.lemlist.com/product/multichannel-prospecting) | Editable founder and job drafts use candidate profile plus the specific job listing; optional Ollama generation has a deterministic template fallback. Drafts remain unsent and cite the listing/context used. |
| Sequences and follow-ups | FAQ describes follow-up drafts at days 7/14/21 while Contacted; user sends or dismisses | Campaign sequences, automated workflows and reply-triggered subsequences in [official help](https://help.instantly.ai/en/articles/7251329-subsequences) | Campaign sequences, automated follow-ups and SmartAgents promoted on [Smartlead](https://www.smartlead.ai/) and its [API docs](https://api.smartlead.ai/introduction) | Conditional email/LinkedIn/phone/WhatsApp steps and follow-ups promoted on [lemlist](https://www.lemlist.com/product/multichannel-prospecting) | Manual follow-up dates and editable follow-up drafts; no notification scheduler or automatic sequence |
| Mailbox and inbox | Gmail/Outlook sending after approval; Gmail inbox is not read, Outlook reply reading is opt-in per FAQ; calendar connection is separate | Mailbox campaigns, Unibox and reply workflows documented by [Instantly Help](https://help.instantly.ai/en/articles/6576561-how-to-manage-unibox-best-practices-for-replying-to-leads) | Multiple mailboxes, rotation and a master inbox are part of the [Smartlead API/product docs](https://api.smartlead.ai/introduction) | Unified inbox across campaign channels; official [multichannel page](https://www.lemlist.com/product/multichannel-prospecting) describes it | Optional SMTP route can send only to one server-configured self-test address; no OAuth, inbox sync, or reply ingestion |
| Deliverability and warm-up | No warm-up feature established in the reviewed landing page/FAQ | Warm-up and deliverability tools documented in [Instantly Help](https://help.instantly.ai/en/articles/5975329-how-warm-up-works-and-why-it-s-important) | Warm-up, DNS and sender rotation promoted on [Smartlead](https://www.smartlead.ai/) | lemwarm and mailbox setup described on [lemlist's deliverability page](https://www.lemlist.com/product/deliverability-setup) | None. No sending infrastructure or deliverability claims |
| Analytics and reply/meeting tracking | FAQ says send/reply/coffee-chat analytics and a relationship pipeline | Campaign analytics include sends/replies and other activity per [official help](https://help.instantly.ai/en/articles/18710513-campaign-analytics) | Campaign metrics and inbox management described in [API docs](https://api.smartlead.ai/introduction) | Campaign statistics and reporting covered by the [official help collection](https://help.lemlist.com/en/collections/17109726-analytics-reporting) | Counts recorded application statuses, drafts, and manual interactions in local storage; no server event analytics or reply detection |

### What this means for FOUNDR

- **Keep discovery domain-specific.** Mapped shows the value of connecting a candidate to a person through an explainable commonality. FOUNDR should keep its founder context but add job and recruiter context; it should not treat a generic lead database as equivalent to a relevant opportunity.
- **Model evidence separately from conclusions.** FOUNDR's existing citations and contact evidence labels are a differentiator worth preserving. Every opportunity, role, person, and contact should have source, timestamp, and confidence; an MX result must never become a mailbox-verification claim.
- **Separate writing from sending.** Mapped's review-before-send pattern suits sensitive job outreach. FOUNDR can improve draft generation now without sending to third parties. Email account integration should arrive only after authentication, consent, explicit approval, reply handling, and safe stop controls exist.
- **Do not copy sales-scale infrastructure by default.** Instantly, Smartlead, and lemlist optimize campaigns, sender health, mailbox rotation, and multi-channel sequences. Those capabilities add cost and abuse risk and do not solve the first FOUNDR problem: finding a relevant role/person and writing a grounded, truthful note.
- **Measure useful outcomes, not vanity volume.** FOUNDR should prioritize match review, source freshness/correction, human-approved drafts, positive replies, conversations, referrals, and applications—not just messages sent or opens.

## Product opportunities: implemented increment and remaining work

1. **Broader job coverage and availability (remaining):** expand beyond the current Remotive and Arbeitnow feeds only with permitted sources; add source-level closure/freshness signals and employer-side confirmation. Keep a company hiring signal distinct from a verified open role.
2. **Candidate evidence profile (implemented foundation):** local PDF extraction now creates editable excerpt-linked pending claims; candidates accept or dismiss them, and accepted evidence contributes to matching. Remaining work includes extraction evaluation, more formats, and authenticated retention/deletion controls.
3. **Opportunity-to-person graph (future):** connect each job to its company, recruiter/hiring contact, and sourced founder/employee only where evidence exists. Explain both role fit and contact relevance; never infer that a founder is the hiring manager. Automatic recruiter discovery is not implemented.
4. **Verified contact workflow (future):** contacts are currently user-supplied in job tracking, or evidence extracted from permitted founder/company sources. No mailbox verifier exists. Any future provider needs provenance, verification method, timestamp, user consent, and unknown/risky states.
5. **Grounded drafting (implemented foundation):** editable job drafts use candidate profile and listing context, display context sources, support user-entered recipient details, and require no send action. Optional Ollama output is not treated as verified fact. Better role-specific strategies and evaluation remain future work.
6. **User-controlled follow-up (partial):** users can record follow-up dates and generate a draft only after entering prior-interaction context. No reminders, scheduler, OAuth, or automatic sending exist. A later sender integration must be low-volume and explicit, not bulk auto-send.
7. **Useful tracking (implemented manually):** saved status, applied/follow-up dates, notes, user-entered contacts, and interaction history are stored locally; dashboard counts use recorded data. Actual send, bounce, reply, meeting, and outcome events require future authenticated integrations.

## Proposed architecture and data flow

```mermaid
flowchart LR
  UI[Existing Next.js candidate workspace] --> API[Authenticated application API]
  API --> PG[(PostgreSQL: candidates, roles, people, evidence, drafts, events)]
  API --> Q[Durable background-job queue]
  Q --> Connectors[Job/company source connectors]
  Connectors --> Evidence[Normalize, deduplicate, cite, timestamp]
  Evidence --> PG
  Q --> Parse[Resume parsing and profile review]
  Parse --> PG
  Q --> Match[Explainable opportunity and person matching]
  Match --> PG
  API --> LLM[LLM adapter: structured, evidence-bounded drafts]
  LLM --> Review[Human review and explicit approval]
  Review --> OAuth[OAuth Gmail/Outlook send adapter]
  OAuth --> Mail[User's mailbox]
  Mail --> Ingest[Reply/bounce event ingestion]
  Ingest --> PG
  PG --> Analytics[Candidate-controlled pipeline analytics]
```

### Current implementation versus target

| Component | Current FOUNDR | Future design |
| --- | --- | --- |
| Candidate UI | Next.js 16 App Router, React, TypeScript; one client-heavy workspace | Keep the UI and evolve incrementally. Retain the current app until server-side accounts, durable data, or workload boundaries justify splitting services. |
| API | Next.js route handlers for discovery, generation, and restricted test email | Authenticated API boundary; FastAPI is an option if Python parsing, ML, or connector workloads become substantial. Do not add a second API stack without a concrete need. |
| Job/company discovery | Remotive and Arbeitnow public APIs for role listings; YC OSS index mirror, India signal, at most five startup matches per request | Broader source adapters for opted-in job boards, company career pages, and approved APIs; scheduled refresh, freshness state, deduplication, source terms, and closed-role handling. |
| Candidate profile/resume | PDF.js extracts text locally from up to eight pages; browser-local editable profile | Consentful extraction and review, versioned normalized profile, bounded parsing worker/OCR only if needed, retention/deletion policy. Keep local parsing where it meets accuracy and privacy needs. |
| People/contact data | YC/company-site founder extraction under robots checks; public email extraction and MX lookup; no mailbox verifier | Separate person/contact and evidence records; use first-party/public sources and approved providers, evidence-level provenance, contact status, suppression, correction, and deletion. |
| Matching | Deterministic token overlap in the browser and exact bio-term overlap; explainable but shallow | Role-skill/entity normalization and weighted ranking with reason codes. Evaluate against reviewed examples before adopting embeddings or learned ranking. |
| Generation | Optional Ollama-compatible endpoint; allow-listed context and deterministic template fallback; candidate email excluded | Provider-neutral server orchestration, typed schema, prompt/version logging, evidence IDs, output checks, cost/time budgets, human edits. Do not train on candidate data without explicit consent. |
| Persistence | `localStorage`; no account or shared database | PostgreSQL for durable relational records and audit events. Encrypt sensitive fields, isolate users/tenants, retention and deletion workflows. Object storage only if retained resume originals are genuinely required. |
| Background processing | Synchronous streamed discovery route with bounded work; no worker queue | Start with one durable queue/worker for ingestion and enrichment, idempotent jobs, retry/dead-letter handling, rate limits, and progress persisted for restart-safe UI. Redis plus a small worker library is enough initially. |
| Email integration | SMTP test send to a single configured inbox, no identity/authentication | Gmail/Microsoft OAuth with least-privilege scopes, per-user sender connection, approved message/send event, provider quotas, stop/suppression, and audited refresh-token handling. No shared SMTP credentials for user sending. |
| Replies/analytics | Manual statuses and browser activity only | Gmail/Outlook provider notifications or polling with user permission; link threads to sends, classify only with user-approved logic, track delivery/reply/meeting outcomes. Keep uncertain classifications reviewable. |

### Suggested implementation sequence

1. **Keep the Next.js monolith for the next product increment.** Add tests and source adapters around existing discovery before building another service.
2. **Add role ingestion and evidence contracts.** Define a normalized opportunity schema and source freshness/closure rules; start with one permitted public/official source.
3. **Add authenticated persistence.** Move profile, saved opportunities, and drafts from browser-only storage to a user-scoped database with export/deletion and retention.
4. **Improve matching and grounded drafts.** Keep explanations, evaluate with a small human-reviewed set, and cite the exact evidence used.
5. **Add contact consent and verification.** Select a provider only after source, geography, terms, privacy, accuracy, and per-lookup cost review.
6. **Integrate email as an explicit user action.** Add OAuth send only with account authorization, recipient/source confirmation, rate limits, an approval screen, idempotency, and a global stop. Add reply tracking and follow-ups after the basic send/reply loop is tested.

## FOUNDR differentiation

FOUNDR is candidate-first rather than sales-team-first. Its potential differentiation is an evidence trail from role → company/person → candidate fit → personalized reason → reviewed message → conversation outcome. This increment adds reviewed resume evidence, stable explainable ranking, listing-derived opportunity context, editable job-specific drafts, and manual application history alongside the original founder workflow. Role freshness, source transparency, honest confidence labels, accurate recipient targeting, and candidate control remain foundational. Recruiter discovery, authenticated storage, OAuth mail, sequence scheduling, reply detection, and event-backed analytics are still future capabilities.
