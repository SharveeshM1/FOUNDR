import test from "node:test";
import assert from "node:assert/strict";
import {
  deduplicateJobs,
  analyzeOpportunity,
  extractJobRequirements,
  getJobFreshness,
  htmlToText,
  isSavedJob,
  isRelevantRoleTitle,
  matchOpportunity,
  normalizeSavedJob,
  normalizeArbeitnowJobs,
  normalizeRemotiveJobs,
  rankOpportunities,
} from "../src/lib/jobs-core.mjs";

const remotiveJob = {
  id: 12,
  title: "Backend Software Engineer",
  company_name: "Example AI",
  candidate_required_location: "Worldwide",
  description: "<p>Build <strong>Python</strong> services with FastAPI, PostgreSQL, and Kubernetes.</p>",
  url: "https://remotive.com/remote-jobs/software-dev/backend-software-engineer-12",
  publication_date: "2026-12-01T10:00:00Z",
  job_type: "full_time",
  category: "Software Development",
};

test("Remotive records are normalized with source, date, work mode, type, and safe listing URLs", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  assert.equal(job.id, "remotive-12");
  assert.equal(job.workMode, "remote");
  assert.equal(job.employmentType, "full-time");
  assert.equal(job.createdAt, "2026-12-01T10:00:00.000Z");
  assert.match(job.description, /Python services with FastAPI/);
  assert.deepEqual(job.sources, [{ name: "Remotive", url: remotiveJob.url }]);
  const [bounded] = normalizeRemotiveJobs({ jobs: [{ ...remotiveJob, category: "x".repeat(200) }] });
  assert.equal(bounded.tags[0].length, 120);
  const [boundedDescription] = normalizeRemotiveJobs({ jobs: [{ ...remotiveJob, description: `<p>${"x".repeat(8000)}</p>` }] });
  assert.equal(boundedDescription.description.length, 6000);
  assert.deepEqual(normalizeRemotiveJobs({ jobs: [{ ...remotiveJob, url: "https://example.com/job" }] }), []);
  assert.deepEqual(normalizeRemotiveJobs({ jobs: [{ ...remotiveJob, url: "https://user@remotive.com/job" }] }), []);
  assert.deepEqual(normalizeRemotiveJobs({ jobs: [{ ...remotiveJob, url: `https://remotive.com/${"x".repeat(2048)}` }] }), []);
});

test("Arbeitnow records use the supplied date and do not infer onsite from remote=false", () => {
  const [job] = normalizeArbeitnowJobs({
    data: [{
      slug: "backend-engineer",
      title: "Backend Engineer Internship",
      company_name: "Example",
      location: "Berlin",
      description: "&lt;p&gt;Python and FastAPI.&lt;/p&gt;",
      url: "https://www.arbeitnow.com/jobs/companies/example/backend-engineer",
      created_at: 1796112000,
      job_types: ["Internship"],
      remote: false,
      tags: ["Python"],
    }],
  });
  assert.equal(job.employmentType, "internship");
  assert.equal(job.workMode, "unspecified");
  assert.equal(job.createdAt, new Date(1796112000 * 1000).toISOString());
  assert.equal(job.description, "Python and FastAPI.");
  assert.equal(normalizeArbeitnowJobs({ data: [{ title: "Accountant", company_name: "Example" }] }).length, 0);
});

test("role selection accepts target engineering families and excludes unrelated listings", () => {
  assert.equal(isRelevantRoleTitle("Machine Learning Engineer"), true);
  assert.equal(isRelevantRoleTitle("Backend Developer"), true);
  assert.equal(isRelevantRoleTitle("Sales Manager"), false);
});

test("job deduplication combines source citations but keeps distinct locations", () => {
  const [remotive] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  const [arbeitnow] = normalizeArbeitnowJobs({
    data: [{
      slug: "same-role",
      title: remotive.title,
      company_name: remotive.company,
      location: remotive.location,
      description: "Python and FastAPI",
      url: "https://www.arbeitnow.com/jobs/companies/example/same-role",
      created_at: 1796112000,
      remote: true,
    }],
  });
  const deduped = deduplicateJobs([remotive, arbeitnow]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].sources.length, 2);
  assert.equal(deduplicateJobs([{ ...arbeitnow, location: "Berlin" }, remotive]).length, 2);
});

test("match scoring uses available profile and listing evidence and explains skill gaps", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  const match = matchOpportunity({
    name: "Candidate",
    email: "private@example.test",
    education: "BSc Computer Science",
    experience: "Built backend services in Python",
    projects: "FastAPI service backed by PostgreSQL",
    skills: "Python, React",
    industries: "",
    locations: "",
    interests: "",
  }, job, "2026-12-07T10:00:00Z");
  assert.notEqual(match.score, null);
  assert.equal(match.coverage, 90);
  assert.deepEqual(match.matchedSkills, ["Python", "FastAPI", "PostgreSQL"]);
  assert.deepEqual(match.missingSkills, ["Kubernetes"]);
  assert.ok(match.strengths.some((reason) => /fastapi/i.test(reason)));
  assert.ok(match.concerns.some((reason) => reason.includes("not confirmation")));
  assert.equal(match.requirements.find((requirement) => requirement.skill === "Kubernetes").status, "not_evidenced");
  assert.equal(match.freshness.state, "recent");
});

test("skills in experience and projects count as evidence; absent profile data remains unassessed", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  const match = matchOpportunity({
    name: "", email: "", education: "", experience: "Used Python and FastAPI",
    projects: "Built an API with PostgreSQL", skills: "", industries: "", locations: "", interests: "",
  }, job);
  assert.deepEqual(match.matchedSkills, ["Python", "FastAPI", "PostgreSQL"]);
  const emptyMatch = matchOpportunity({
    name: "", email: "", education: "", experience: "", projects: "",
    skills: "", industries: "", locations: "", interests: "",
  }, job);
  assert.equal(emptyMatch.score, null);
  assert.ok(emptyMatch.requirements.every((requirement) => requirement.status === "not_assessed"));
});

test("transferable skills are suggestions and are not counted as direct matches", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [{
    ...remotiveJob,
    title: "JavaScript Software Engineer",
    description: "<p>JavaScript required for this role.</p>",
  }] });
  const match = matchOpportunity({
    name: "", email: "", education: "", experience: "", projects: "",
    skills: "TypeScript", industries: "", locations: "", interests: "",
  }, job);
  assert.deepEqual(match.matchedSkills, []);
  assert.deepEqual(match.transferableSkills.map((item) => [item.relatedSkill, item.requestedSkill]), [["TypeScript", "JavaScript"]]);
});

test("accepted resume evidence participates in skill matching and remains source-linked", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  const evidence = [{
    id: "resume-skills-1",
    field: "skills",
    kind: "skill",
    section: "Projects",
    value: "FastAPI",
    excerpt: "Built an API using FastAPI.",
    status: "accepted",
  }];
  const match = matchOpportunity({
    name: "", email: "", education: "", experience: "", projects: "",
    skills: "", industries: "", locations: "", interests: "",
  }, job, "2026-12-07T10:00:00Z", evidence);
  assert.ok(match.matchedSkills.includes("FastAPI"));
  assert.ok(match.evidenceMatches.some((item) => item.skill === "FastAPI" && item.section === "Projects"));
});

test("job intelligence quotes source facts and labels preparation ideas as suggestions", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [{
    ...remotiveJob,
    description: "<p>Build Python services. Python is required. Kubernetes is preferred but not required.</p>",
  }] });
  const requirements = extractJobRequirements(job);
  assert.equal(requirements.find((item) => item.skill === "Python").priority, "required");
  assert.equal(requirements.find((item) => item.skill === "Kubernetes").priority, "preferred");
  const intelligence = analyzeOpportunity(job);
  assert.equal(intelligence.sourceUrl, job.listingUrl);
  assert.equal(intelligence.companyOverview, null);
  assert.match(intelligence.companyOverviewNotice, /verified company overview/i);
  assert.ok(intelligence.interviewPreparation.every((item) => /suggestion/i.test(item)));
});

test("opportunity ranking is deterministic with stable tie-breakers", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  const older = { ...job, id: "older", createdAt: "2026-11-01T10:00:00.000Z" };
  const newer = { ...job, id: "newer", createdAt: "2026-12-01T10:00:00.000Z" };
  const profile = {
    name: "", email: "", education: "", experience: "Python",
    projects: "", skills: "Python", industries: "", locations: "", interests: "",
  };
  const first = rankOpportunities([older, newer], profile, [], "2026-12-07T10:00:00Z");
  const second = rankOpportunities([older, newer], profile, [], "2026-12-07T10:00:00Z");
  assert.deepEqual(first.map((entry) => entry.opportunity.id), ["newer", "older"]);
  assert.deepEqual(second.map((entry) => entry.opportunity.id), first.map((entry) => entry.opportunity.id));
});

test("education is not scored unless a qualification is explicitly mentioned", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  const match = matchOpportunity({
    name: "", email: "", education: "BSc Computer Science", experience: "", projects: "",
    skills: "Python, FastAPI, PostgreSQL", industries: "", locations: "", interests: "",
  }, job);
  assert.equal(match.dimensions.education.score, null);
});

test("unrecognized listing skills are excluded instead of creating a zero match", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [{
    ...remotiveJob,
    description: "<p>Collaborate with a distributed product team.</p>",
  }] });
  const match = matchOpportunity({
    name: "", email: "", education: "", experience: "", projects: "",
    skills: "Python", industries: "", locations: "", interests: "",
  }, job);
  assert.equal(match.dimensions.skills.score, null);
  assert.equal(match.score, null);
});

test("education matching only scores explicit degree and field requirements", () => {
  const [job] = normalizeRemotiveJobs({ jobs: [{
    ...remotiveJob,
    description: "<p>A bachelor's degree in Computer Science is required for this role.</p>",
  }] });
  const profile = {
    name: "", email: "", education: "BSc Computer Science", experience: "", projects: "",
    skills: "", industries: "", locations: "", interests: "",
  };
  const match = matchOpportunity(profile, job);
  assert.equal(match.dimensions.education.score, 100);
  assert.deepEqual(match.dimensions.education.terms, ["Bachelor's degree", "Computer science"]);
});

test("freshness labels stale and undated records without inventing a posting date", () => {
  assert.deepEqual(getJobFreshness("2026-10-01T00:00:00Z", "2026-12-07T00:00:00Z"), { state: "stale", ageDays: 67 });
  assert.deepEqual(getJobFreshness(null, "2026-12-07T00:00:00Z"), { state: "unknown", ageDays: null });
});

test("encoded descriptions strip markup and active content before display", () => {
  assert.equal(htmlToText("&lt;p&gt;Role &amp; team&lt;/p&gt;&lt;script&gt;bad()&lt;/script&gt;"), "Role & team");
});

test("saved job validation rejects unsafe links and malformed persisted records", () => {
  const [opportunity] = normalizeRemotiveJobs({ jobs: [remotiveJob] });
  const saved = {
    opportunity,
    status: "Shortlisted",
    savedAt: "2026-12-07T10:00:00.000Z",
    lastInteractionAt: "2026-12-07T10:00:00.000Z",
    notes: "",
  };
  assert.equal(isSavedJob(saved), true);
  assert.equal(isSavedJob({ ...saved, opportunity: { ...opportunity, listingUrl: "javascript:alert(1)" } }), false);
  assert.equal(isSavedJob({ ...saved, opportunity: { ...opportunity, sources: null } }), false);
  assert.equal(isSavedJob({ ...saved, status: "Sent" }), false);
  assert.equal(isSavedJob({ ...saved, status: "Offer" }), true);
  assert.equal(isSavedJob({ ...saved, followUpAt: "not-a-date" }), false);
  assert.equal(isSavedJob({ ...saved, interactions: [{ id: "x", type: "email_sent", at: saved.savedAt, detail: "Sent" }] }), false);
  assert.equal(isSavedJob({ ...saved, contacts: [{
    id: "contact-1", name: "Rao", title: "Recruiter",
    profileUrl: "https://linkedin.example/in/rao", sourceUrl: "https://company.example/team",
    addedAt: saved.savedAt, verificationStatus: "user-supplied",
  }] }), true);
  assert.equal(isSavedJob({ ...saved, contacts: [{
    id: "contact-1", name: "Rao", title: "Recruiter",
    profileUrl: "http://linkedin.example/in/rao", sourceUrl: "https://company.example/team",
    addedAt: saved.savedAt, verificationStatus: "user-supplied",
  }] }), false);
  const migrated = normalizeSavedJob(saved);
  assert.deepEqual(migrated.interactions, []);
  assert.deepEqual(migrated.contacts, []);
});
