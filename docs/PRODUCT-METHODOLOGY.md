# FOUNDR — Proofr internship methodology

*Google Docs–ready submission document. This text describes the repository implementation and checks completed in this workspace; it is not a claim of a deployed service or mailbox verification.*

## Approach

FOUNDR is a browser-first prototype for helping a candidate turn a resume/profile into a shortlist of Indian startups and evidence-backed founder introductions. The workflow is: profile or resume → India-focused startup discovery → source-cited founder evidence → company and person-level keyword matching → editable outreach draft → manual pipeline tracking.

The product aims to make relevance explainable. It does not automate outreach, claim hiring intent, or claim a founder email is deliverable. A candidate should review sources and each draft before taking any action.

## Data sourcing

The bundled dataset is a small starting catalog. The live discovery route consumes the public YC OSS JSON mirror (`https://yc-oss.github.io/api/companies/all.json`), filters to active records with an India location signal (India or a recognized Indian city), matches candidate terms against listed company text, removes duplicate domains/names, and ranks a bounded result set. It can return fewer than five companies or none when the index has no matching India-based results.

For each ranked company, FOUNDR reads the linked public YC profile and attempts a limited, same-host crawl of the company website. It checks `robots.txt` first and fails closed when robots cannot be fetched, respects disallow rules, limits response time and body size, and only follows a small number of relevant same-host links. Public founder names, roles, biographies, and email strings are retained with source URLs and discovery timestamps. Extraction is best effort; missing evidence means “not found in checked pages,” not that the information does not exist.

The YC index is not a comprehensive Indian startup directory. It is the current accessible, no-key source. It can include international listings; the application deliberately excludes listings without an India location signal. When the index marks a company as hiring, FOUNDR shows that as a source signal only; it does not confirm an open internship or current vacancy. Each listed page remains the authority for the details FOUNDR shows.

## Email-finding method

FOUNDR applies the following evidence labels:

1. **Publicly disclosed:** an email string appears in visible page text or a `mailto:` link on a checked source. The source URL and time are retained. This does not prove the address belongs to a founder unless the page explicitly says so.
2. **Inferred:** a possible address is constructed only when at least two public addresses at the same domain show the same first.last, first_last, or first-last local-part pattern. It is always marked low confidence and inferred, never verified.
3. **Domain mail routing:** DNS MX lookup checks whether the domain advertises inbound mail routing. MX success says nothing about whether a specific mailbox exists or accepts messages. No MX record is recorded as such; transient lookup errors are not treated as proof that an address is invalid.
4. **Mailbox verification:** not implemented. FOUNDR does not send SMTP `RCPT TO` probes, send messages to founders, or label a public/inferred address as verified or deliverable.

Accordingly, public and inferred addresses remain **deliverability unknown**. This distinction is shown in the UI with provenance, confidence and timestamp. A true mailbox-level result would require an explicit, lawful verification provider or consent-based confirmation; neither is integrated.

## Matching and personalisation

Company fit is an explainable token-overlap heuristic. It compares the candidate’s skills (35 points), industry interests (25), experience/projects (20), chosen location (10), and career interests (10) with company listing text and location. Missing fields contribute no points. It is not semantic matching, job matching, or a prediction of hiring likelihood.

For a founder with a public biography, person-level matching compares meaningful exact terms in the candidate’s skills, experience, projects and interests with terms in that biography. The UI displays the matched-term count over the number of distinct profile terms (and the matching terms), rather than implying a hiring-fit percentage. If no usable biography or overlap exists, the UI says so and does not fabricate a score. This is a lightweight text comparison, not a judgement about personal fit.

The draft addresses the selected founder by name when evidence is available. It may mention only an exact shared profile/bio term, otherwise it falls back to candidate and company context. The draft remains editable. Optional Ollama generation receives the selected founder evidence and source URL, but generated prose still needs human review; deterministic template generation remains the fallback. Candidate email is excluded from model requests. No founder email is used as a recipient.

## Tools and AI used

- Next.js App Router, React and TypeScript for the web application and server routes.
- `pdfjs-dist` for browser-side PDF text extraction; the parser is heading-based, bounded to a limited number of pages, and does not perform OCR.
- A local CSV parser/exporter for startup records, with quoted field and multiline support.
- Node built-in `fetch`, URL handling and DNS lookup for bounded public-source discovery and MX checks.
- Optional Ollama chat endpoint for draft regeneration, configured with environment variables; deterministic local template fallback is used when the service errors or is unavailable. Model inference is not claimed without a successful configured runtime response.
- Node’s built-in test runner for discovery parsing, India filtering, deduplication, person-level matching, robots rules, email evidence and URL safety.
- Codex assisted with repository review and implementation. No other AI provider is required by the source code.

## Tech stack and architecture

The candidate workspace is a Next.js App Router client page. Static company seed records and the current user’s profile, saved IDs, drafts, activity and imported companies are held in browser `localStorage`; there is no account, server database, cross-device sync or shared tenant boundary.

Server routes provide three functions: bounded startup discovery (`/api/discover`), draft generation (`/api/generate-email`), and a restricted test email (`/api/send-test-email`). Discovery streams progress and results as server-sent events, validates profile input, fetches the public index, filters/ranks India-based matches, extracts public evidence, observes robots rules, and performs MX lookup. Discovery failures return errors rather than synthetic companies. The email route has a deterministic template fallback around optional Ollama. The test email route is restricted to a server-configured test recipient; it is not an outreach route.

PDF text is extracted in the browser, mapped into recognized resume sections, reviewed/edited by the candidate, and saved locally. CSV import parses quoted and multiline values, validates required fields and HTTP(S) URLs, and does not fill missing values with invented facts; export can be reimported. Browser storage is convenient for a single-user demo but is not durable production persistence.

## Costs

**Marginal discovery/enrichment provider fee: $0 per 1,000 founder-profile records in the current implementation**, because it uses the public YC OSS mirror, public web requests and DNS lookups without a paid search or email-verification API. Each discovery run returns at most five matched companies. If each company yields one founder, 1,000 founder records require at least 200 full batches (and more if a run returns fewer than five); multiple founders per company can reduce the number of company fetches. The same index is fetched per run.

This figure is **not** a cost per 1,000 verified mailboxes. No mailbox verifier is integrated, so FOUNDR cannot provide a truthful price for 1,000 verified founder emails. The $0 figure excludes engineering/manual review time, hosting, compute, bandwidth, DNS-provider charges (if any), taxes, and opportunity costs. No deployed usage or invoice was available to measure these. Real operating cost is therefore `$0 external data/API fees + hosting/traffic + human review`; no production total is claimed.

## Limitations and trade-offs

- The live pool is limited to active, India-located companies represented in the YC public index and matching the candidate’s terms. It is not a general search engine, a complete India database, or proof that a company is hiring.
- Founder identity/profile extraction depends on the public YC profile and accessible company pages. Some founders have no biography, and source markup can change. Person scores are unavailable without biography evidence.
- Email pattern inference is speculative and can point to a nonexistent or unrelated inbox. No address is mailbox-verified. Do not use inferred emails for unsolicited contact.
- Crawling is bounded and robots-aware, but a public page’s terms and applicable law still need review for any scaled or commercial use.
- Resume parsing is not OCR and may miss content in image-only, unusually formatted, or unsupported PDFs. Candidate review is required.
- CSV validation checks structure and URL syntax, not factual truth or link reachability.
- Browser localStorage can be cleared and is accessible to scripts running in the same origin; do not enter sensitive personal data into an untrusted hosted instance.
- Optional AI and email infrastructure depend on environment configuration. A working fallback does not mean Ollama inference or SMTP delivery was tested.
- A Google Docs share link could not be produced in this workspace because no Docs session is connected and the Google Drive connector is disabled by the workspace administrator. This file is prepared for pasting into a shareable Google Doc; it is not itself a Google Doc link.

## Beyond the product (brownie points)

A responsible next step is a small, human-reviewed Indian startup set with documented inclusion criteria and per-field citations, then measure source coverage and correction rates before expanding. For contact enrichment, compare consented mailbox confirmation and transparent provider results instead of treating MX as verification. Candidate feedback could improve matching only after opt-in, with clear deletion and retention controls. The current prototype intentionally does not send messages or automate follow-ups.
