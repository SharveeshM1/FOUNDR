import test from "node:test";
import assert from "node:assert/strict";
import { createTemplateJobDraft, validateJobDraftInput } from "../src/lib/job-draft-core.mjs";
import { matchOpportunity } from "../src/lib/jobs-core.mjs";

const profile = {
  name: "Ananya Rao",
  education: "BSc Computer Science",
  experience: "Built backend services with Python",
  skills: "Python, FastAPI",
  projects: "Created a FastAPI service backed by PostgreSQL",
};
const job = {
  id: "job-1",
  title: "Backend Engineer",
  company: "Example AI",
  location: "Remote",
  description: "Build Python and FastAPI services.",
  listingUrl: "https://jobs.example.com/backend",
  createdAt: "2026-12-01T10:00:00.000Z",
  tags: ["Python", "FastAPI"],
};
const input = {
  type: "application-email",
  profile,
  job,
  recipient: { name: "", role: "" },
  priorContext: "",
};

test("draft input validation bounds text and requires a public HTTPS source", () => {
  assert.equal(validateJobDraftInput(input).ok, true);
  assert.equal(validateJobDraftInput({ ...input, job: { ...job, listingUrl: "javascript:alert(1)" } }).ok, false);
  assert.equal(validateJobDraftInput({ ...input, job: { ...job, tags: "Python" } }).ok, false);
  assert.equal(validateJobDraftInput({ ...input, profile: { ...profile, skills: "x".repeat(2401) } }).ok, false);
});

test("follow-up drafts require a user-provided prior interaction context", () => {
  assert.equal(validateJobDraftInput({ ...input, type: "follow-up" }).ok, false);
  assert.equal(validateJobDraftInput({ ...input, type: "follow-up", priorContext: "I applied through the company careers page last week." }).ok, true);
});

test("template drafts use profile evidence and cite the source listing", () => {
  const checked = validateJobDraftInput(input);
  assert.equal(checked.ok, true);
  const match = matchOpportunity({
    name: profile.name,
    email: "",
    education: profile.education,
    experience: profile.experience,
    skills: profile.skills,
    industries: "",
    locations: "",
    interests: "",
    projects: profile.projects,
  }, job);
  const draft = createTemplateJobDraft(checked.value, match);
  assert.match(draft.body, /Ananya Rao/);
  assert.match(draft.body, /Python, FastAPI/);
  assert.doesNotMatch(draft.body, /I have applied|your recent funding|following your team/i);
  assert.ok(draft.contextUsed.some((source) => source.url === job.listingUrl));
});

test("LinkedIn messages do not invent a subject line", () => {
  const draftInput = { ...input, type: "linkedin-message" };
  const checked = validateJobDraftInput(draftInput);
  assert.equal(checked.ok, true);
  const draft = createTemplateJobDraft(checked.value, { matchedSkills: ["Python"] });
  assert.equal(draft.subject, "");
  assert.match(draft.body, /Backend Engineer/);
});
