# FOUNDR startup data validation

**Checked:** 6 December 2026
**Artifacts:** `src/lib/startups.ts`, `data/startups.csv`, `data/startup-source-audit.csv`

## Results

- 40 runtime records, 40 CSV records and 40 audit rows; IDs match across all three artifacts.
- 40 unique IDs and 40 unique company names (case-insensitive comparison).
- All 40 records have the six required listing fields: company name, website, industry, description, location and source URL.
- 88 non-empty URLs across website, source, careers and founder LinkedIn fields passed an HTTP(S) scheme and hostname syntax check. This is syntax validation; it does not establish that every destination is live or supports the associated claim.
- 38 records list a founder name; two leave it unknown. Founder email and LinkedIn fields are blank for all 40. Eight records have a careers URL.

## Verification status

| Status | Count | Meaning |
| --- | ---: | --- |
| Public source | 8 | Added during this review with source notes and public company/investor references checked. The evidence notes identify which fields were sourced; this does not imply a verified founder email. |
| Needs review | 32 | Inherited records retained with their existing source URL; company, founder and location fields were not all revalidated individually in this pass. |

**Fully field-verified records:** 0 claimed. The 8 source-reviewed additions are not represented as exhaustive independent verification of every field. **Core-field incomplete records:** 0. **Records with unknown founder contact details:** 40.

The source audit records evidence and remaining verification gaps per row. Unknown information remains blank; no founder email or LinkedIn URL was inferred. A syntactically valid URL is not proof of current availability or source quality.

## Reproduction

The dataset consistency checks were run with Python's standard `csv` and `urllib.parse` modules against the committed CSV artifacts and the TypeScript runtime dataset. Browser checks are recorded below and use synthetic data only.

## Browser import/export checks

Using synthetic browser data, a quoted company name and multiline description imported as one record. Reimporting it skipped the duplicate without changing the count. Missing required columns and an invalid `javascript:` URL produced visible errors and did not add a record. Export produced `foundr-startups.csv`; reimporting its 41 rows into the same browser skipped all duplicates and preserved the record count. Empty CSV and every optional URL field were not separately exercised.
