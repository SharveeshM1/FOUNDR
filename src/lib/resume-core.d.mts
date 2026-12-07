import type { Profile, ResumeEvidence } from "./types";

export function extractResumeContent(text: unknown, idPrefix?: string): {
  profile: Partial<Pick<Profile, "name" | "email">>;
  evidence: ResumeEvidence[];
};
export function isResumeEvidence(value: unknown): value is ResumeEvidence;
