import test from "node:test";
import assert from "node:assert/strict";
import { extractResumeContent, isResumeEvidence } from "../src/lib/resume-core.mjs";

test("resume extraction keeps source excerpts and leaves evidence pending review", () => {
  const result = extractResumeContent(`Ananya Rao
ananya@example.test

EDUCATION
BSc Computer Science, Example University

EXPERIENCE
Improved API response time by 25% using Python and FastAPI.

PROJECTS
Built a task service with PostgreSQL and React.

SKILLS
Python, FastAPI, Go`);

  assert.deepEqual(result.profile, { name: "Ananya Rao", email: "ananya@example.test" });
  const education = result.evidence.find((item) => item.kind === "section" && item.field === "education");
  assert.match(education.value, /Example University/);
  const fastApi = result.evidence.find((item) => item.kind === "skill" && item.value === "FastAPI");
  assert.equal(fastApi.status, "pending");
  assert.equal(fastApi.section, "Experience");
  assert.match(fastApi.excerpt, /Python and FastAPI/);
  assert.ok(result.evidence.some((item) => item.kind === "skill" && item.value === "Go"));
  const achievement = result.evidence.find((item) => item.kind === "achievement");
  assert.equal(achievement.value, "Improved API response time by 25% using Python and FastAPI.");
  assert.ok(result.evidence.every(isResumeEvidence));
});

test("resume extraction handles unstructured or blank input without inventing fields", () => {
  assert.deepEqual(extractResumeContent(""), { profile: {}, evidence: [] });
  const result = extractResumeContent("Worked on several internal tools for the team.");
  assert.deepEqual(result.profile, {});
  assert.deepEqual(result.evidence, []);
});

test("resume evidence validation rejects malformed or oversized persisted values", () => {
  const [evidence] = extractResumeContent("SKILLS\nPython").evidence;
  assert.equal(isResumeEvidence(evidence), true);
  assert.equal(isResumeEvidence({ ...evidence, status: "confirmed" }), false);
  assert.equal(isResumeEvidence({ ...evidence, value: "x".repeat(1801) }), false);
});
