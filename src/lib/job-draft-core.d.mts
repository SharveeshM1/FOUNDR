import type { JobDraftType, JobOpportunity, Profile, OpportunityMatch } from "./types";

type JobDraftInput = {
  type: JobDraftType;
  profile: Pick<Profile, "name" | "education" | "experience" | "skills" | "projects">;
  job: Pick<JobOpportunity, "id" | "title" | "company" | "location" | "description" | "listingUrl" | "createdAt" | "tags">;
  recipient: { name: string; role: string };
  priorContext: string;
};

export function validateJobDraftInput(value: unknown):
  | { ok: true; value: JobDraftInput }
  | { ok: false; error: string };
export function createTemplateJobDraft(
  input: JobDraftInput,
  match: OpportunityMatch,
): {
  subject: string;
  body: string;
  contextUsed: Array<{ label: string; url?: string; kind: "candidate-profile" | "job-listing" | "user-provided-recipient" }>;
};
