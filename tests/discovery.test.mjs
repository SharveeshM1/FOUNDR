import test from "node:test";
import assert from "node:assert/strict";
import { inferPattern, normalizeWebsite, parsePublicEvidence, parseYcFounderEvidence, publicContact, rankCompanies, robotsAllows, scoreFounder, validateDiscoveryInput } from "../src/lib/discovery-core.mjs";
import { cleanExcerpt } from "../src/lib/text-utils.mjs";
import { validateGenerationInput } from "../src/lib/generation-core.mjs";

test("discovery requires useful, bounded candidate profile text", () => {
  assert.equal(validateDiscoveryInput({ profile: { skills: "" } }).ok, false);
  assert.equal(validateDiscoveryInput({ profile: { skills: 23 } }).ok, false);
  assert.equal(validateDiscoveryInput({ profile: { skills: "TypeScript, React" } }).ok, true);
});

test("startup ranking matches profile terms, removes duplicate company domains, and ignores unsafe URLs", () => {
  const companies = [
    { id: 1, name: "A", website: "https://a.example", all_locations: "Bengaluru, India", industry: "Developer tools", one_liner: "TypeScript APIs", isHiring: true },
    { id: 2, name: "A clone", website: "https://www.a.example/about", all_locations: "Mumbai, India", industry: "SaaS", one_liner: "TypeScript" },
    { id: 3, name: "Bad", website: "javascript:alert(1)", one_liner: "TypeScript" },
    { id: 4, name: "B", website: "https://b.example", all_locations: "Pune, India", one_liner: "React and Python" },
    { id: 5, name: "B", website: "https://duplicate-name.example", all_locations: "Chennai, India", one_liner: "React and Python" },
    { id: 6, name: "Retail Systems", website: "https://retail.example", all_locations: "Delhi, India", one_liner: "retail software" },
    { id: 7, name: "Closed React", website: "https://closed.example", all_locations: "Hyderabad, India", one_liner: "React tools", status: "Acquired" },
    { id: 8, name: "US React", website: "https://us.example", all_locations: "New York, USA", one_liner: "React tools" },
  ];
  const results = rankCompanies(companies, ["typescript", "react"]);
  assert.deepEqual(results.map((result) => result.row.name), ["A", "B"]);
  assert.equal(results[0].row.isHiring, true);
  assert.equal(results.some((result) => result.row.name === "Retail Systems"), false);
  assert.equal(results.some((result) => result.row.name === "Closed React"), false);
  assert.equal(results.some((result) => result.row.name === "US React"), false);
});

test("public source parser returns cited founder statements and disclosed email only", () => {
  const source = "https://company.example/team";
  const result = parsePublicEvidence('<h1>Team</h1><p>Alex Morgan is the co-founder of Example.</p><a href="mailto:alex@company.example">Email Alex</a><a href="/about">About</a>', source, "2026-01-01T00:00:00.000Z");
  assert.equal(result.founders[0].name, "Alex Morgan");
  assert.equal(result.founders[0].sourceUrl, source);
  assert.deepEqual(result.emails, ["alex@company.example"]);
  assert.ok(result.links.includes("https://company.example/about"));
});

test("YC founder records are extracted with a direct profile citation", () => {
  const url = "https://www.ycombinator.com/companies/example";
  const page = JSON.stringify({ props: { company: { founders: [{ full_name: "Riya Shah", title: "Co-Founder", founder_bio: "Built Python developer infrastructure before this company." }] } } }).replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const records = parseYcFounderEvidence(`<div data-page="${page}"></div>`, url);
  assert.equal(records.length, 1);
  assert.equal(records[0].name, "Riya Shah");
  assert.equal(records[0].sourceUrl, url);
  assert.equal(records[0].confidence, "high");
  assert.match(records[0].bio, /Python developer infrastructure/);
});

test("person matching uses only public biography overlap and explains unavailable evidence", () => {
  const profile = { skills: "Python React", experience: "backend APIs", projects: "data pipelines" };
  const match = scoreFounder(profile, { bio: "Riya built Python data pipelines for backend APIs", role: "Co-Founder" });
  assert.equal(match.score, 83);
  assert.deepEqual(match.commonTerms, ["python", "backend", "apis", "data", "pipelines"]);
  assert.equal(match.matchedTermCount, 5);
  assert.equal(match.profileTermCount, 6);
  assert.equal(scoreFounder(profile, { bio: "", role: "Founder" }).score, null);
  assert.equal(scoreFounder({}, { bio: "Built Python APIs" }).score, null);
  assert.equal(scoreFounder({ experience: "CEO" }, { bio: "Former CEO" }).score, null);
});

test("draft excerpts normalize layout and stay inside the configured length", () => {
  assert.equal(cleanExcerpt("  one\n\t two  ", 20), "one two");
  const excerpt = cleanExcerpt("word ".repeat(30), 30);
  assert.ok(excerpt.length <= 31);
  assert.ok(excerpt.endsWith("…"));
  assert.equal(cleanExcerpt(null, 30), "");
});

test("generation input validation bounds text and drops unrelated contact evidence", () => {
  const input = {
    profile: { name: "Candidate", skills: "Python", email: "private@example.test" },
    startup: { company_name: "Example", industry: "Tools", description: "Builds useful software", website: "https://example.in", founder_email: "founder@example.in" },
    founder: { name: "Riya Shah", role: "Co-Founder", bio: "Built Python tools", sourceUrl: "https://www.ycombinator.com/companies/example" },
  };
  const result = validateGenerationInput(input);
  assert.equal(result.ok, true);
  assert.equal("email" in result.value.profile, false);
  assert.equal("founder_email" in result.value.startup, false);
  assert.equal(validateGenerationInput({ ...input, profile: { skills: 42 } }).ok, false);
  assert.equal(validateGenerationInput({ ...input, startup: { ...input.startup, website: "javascript:alert(1)" } }).ok, false);
  assert.equal(validateGenerationInput({ ...input, founder: { ...input.founder, sourceUrl: "http://example.com" } }).ok, false);
});

test("email patterns require multiple public examples and remain explicitly inferred", () => {
  assert.deepEqual(inferPattern(["one@example.org"], [{ name: "Sam Lee" }], "example.org", "https://example.org"), []);
  assert.deepEqual(inferPattern(["info@example.org", "support@example.org"], [{ name: "Sam Lee" }], "example.org", "https://example.org"), []);
  assert.deepEqual(inferPattern(["alex.morgan@example.org", "jane_lee@example.org"], [{ name: "Sam Taylor" }], "example.org", "https://example.org"), []);
  const [candidate] = inferPattern(["alex.morgan@example.org", "jane.lee@example.org"], [{ name: "Sam Taylor" }], "example.org", "https://example.org");
  assert.equal(candidate.email, "sam.taylor@example.org");
  assert.equal(candidate.kind, "inferred");
  assert.equal(candidate.status, "deliverability_unknown");
  assert.equal("verified" in candidate, false);
  const known = publicContact("contact@example.org", "https://example.org/contact");
  assert.equal(known.status, "deliverability_unknown");
});

test("robots parser blocks disallowed paths and honors narrower allow rules", () => {
  const robots = "User-agent: *\nDisallow: /team\nAllow: /team/public";
  assert.equal(robotsAllows(robots, "/team"), false);
  assert.equal(robotsAllows(robots, "/team/public"), true);
});

test("website normalizer rejects local, IP, and non-HTTP targets", () => {
  assert.equal(normalizeWebsite("file:///etc/passwd"), null);
  assert.equal(normalizeWebsite("http://127.0.0.1/admin"), null);
  assert.equal(normalizeWebsite("https://company.example").hostname, "company.example");
});
