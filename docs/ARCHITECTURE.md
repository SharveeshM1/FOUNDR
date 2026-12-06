# FOUNDR architecture and data flows

FOUNDR is a single-user, browser-first prototype built with the Next.js App Router. This document describes only components present in the repository; it does not imply accounts, server-side user storage, live startup feeds, or automatic founder outreach.

## Components

```mermaid
flowchart LR
  B[Browser: React workspace] -->|load| S[Typed startup seed]
  B -->|profile, saved IDs, drafts, activity, imported rows| L[Browser localStorage]
  B -->|resume PDF bytes| P[PDF.js and public worker]
  B -->|profile without email + startup context| G[POST /api/generate-email]
  G -->|optional configured endpoint| O[Ollama /api/chat]
  G -->|error, timeout, invalid response| T[Deterministic template]
  B -->|test inbox request| M[POST /api/send-test-email]
  M -->|fixed allowlisted recipient| SMTP[Configured SMTP]
```

### Frontend

- `src/app/page.tsx` implements the landing page, workspace views, profile form, startup discovery/details, matching explanation, draft editor, and outreach status table in a client component.
- `src/lib/startups.ts` supplies the bundled typed seed dataset; `src/lib/types.ts` defines profile, startup, draft, and workspace types.
- `src/app/globals.css` contains the interface styles and responsive breakpoints. The project imports Tailwind CSS 4 through PostCSS, though the interface is primarily custom CSS.
- Navigation between landing and workspace views is in-memory UI state; there are no separate page URLs for each workspace screen.

## Data storage

The profile, saved startup IDs, drafts, activity items, and user-imported startup rows are stored in browser `localStorage`. The bundled seed is imported from TypeScript. Custom startup imports are persisted separately and combined with the seed at runtime.

There is no account system, database, cross-device sync, server-side profile persistence, or encryption layer. Browser storage can be cleared and is readable by scripts executing in the same origin. Treat this as a local prototype, not confidential multi-user storage.

## PDF extraction pipeline

1. The profile form accepts a PDF file and reads its bytes in the browser.
2. PDF.js loads its worker from `public/pdf.worker.min.mjs` and extracts text from at most the first eight pages. Text line breaks are reconstructed using text item vertical coordinates as well as PDF.js end-of-line hints.
3. Heading patterns identify education, experience, projects, skills, and interests sections. A first-line name and email-like string are also detected; a small known technology list can fill skills when no skills heading was found.
4. Extracted values are merged into profile state. Existing name/email values are preserved; section fields may be appended. The candidate can review and edit before the browser saves the profile.

Empty text PDFs and parsing failures show a user-facing message. This is text extraction, not OCR: scanned/image-only resumes and unusual layouts may need manual entry. The full file is loaded into memory even though only eight pages are read; very large PDFs have not been bounded or tested.

## CSV import and export pipeline

1. Import reads the selected CSV in the browser and parses quoted values, escaped quotes, and newlines inside quoted cells.
2. `company_name` (or `name`), `industry`, `description`, and `location` are required. Non-empty website/profile/careers/source URL fields must parse as HTTP or HTTPS; malformed values reject the import rather than being silently dropped.
3. Imported rows receive generated local IDs, unknown optional founder data stays blank, and rows are marked `Needs review`. Case-insensitive duplicate company names are skipped with a visible count.
4. New rows are added to runtime data and persisted in localStorage. Export serializes the current combined startup list as CSV and triggers a browser download. Reimport into that browser skips matching names.

This is client-side processing only. Imported data is not uploaded to a server, verified, or synchronized.

## Matching and draft generation

Matching tokenizes profile skills, interests, experience/projects, and locations against startup industry and description text. The visible weights are 35% skills, 25% industry interests, 20% experience/projects, 10% location, and 10% career interests. It is a deterministic keyword heuristic, not semantic matching or a hiring prediction.

The first editable draft is composed locally from profile and startup fields. Regeneration posts profile fields except the candidate email plus startup context to `/api/generate-email`. The route calls `${OLLAMA_BASE_URL}/api/chat` (default loopback endpoint), requests a non-streaming JSON response, and aborts after nine seconds. A network error, non-success response, invalid JSON, or unusable generated body returns a deterministic template instead. The route does not authenticate callers or enforce a rate limit. The configured Ollama endpoint must be trusted and reachable from the server.

## Test-email integration

`POST /api/send-test-email` is a separate Nodemailer route. It requires a configured `SMTP_TEST_RECIPIENT`, exact normalized equality between that value, the profile address, and the recipient, a valid email format, a subject/body, and all SMTP settings. It sends only to the fixed configured inbox; it does not use founder contact fields.

The route has no authentication or rate limiting. If enabled on a public deployment, a visitor could repeatedly send test messages to that configured inbox. Keep the allowlist unset on public deployments until access controls and abuse limits exist. Live SMTP delivery has not been verified.

## Error handling and external boundaries

- PDF parse and no-text errors are surfaced in the profile UI.
- CSV structural, required-field, duplicate, and invalid URL outcomes are surfaced to the user; failed imports do not append partial rows.
- Generation API validates required startup context and falls back on model/network/response errors. A successful Ollama inference has not been verified.
- The SMTP route returns disabled, validation, configuration, and delivery error responses without exposing credential values. A live send has not been attempted.
- External services are limited to an optional Ollama-compatible API and optional SMTP provider. No contact-enrichment, search, database, analytics, or reply-tracking integration is present.
