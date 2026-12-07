import type { JobOpportunity, Profile, OpportunityMatch, ResumeEvidence, SavedJob } from "./types";

export function htmlToText(value: unknown): string;
export function isSavedJob(value: unknown): value is SavedJob;
export function normalizeSavedJob(value: unknown): SavedJob | null;
export function findSkillMentions(value: unknown, skillList?: boolean): Array<{ name: string; alias: string; index: number; length: number }>;
export function extractJobRequirements(job: Pick<JobOpportunity, "title" | "description" | "tags">): Array<{ skill: string; priority: "required" | "preferred" | "mentioned"; evidence: string }>;
export function analyzeOpportunity(job: JobOpportunity): {
  sourceUrl: string;
  publishedAt: string | null;
  roleSummary: string;
  responsibilities: string[];
  requiredQualifications: string[];
  preferredQualifications: string[];
  requirements: Array<{ skill: string; priority: "required" | "preferred" | "mentioned"; evidence: string }>;
  companyOverview: null;
  companyOverviewNotice: string;
  interviewPreparation: string[];
};
export function isRelevantRoleTitle(title: unknown): boolean;
export function normalizeRemotiveJobs(payload: unknown): JobOpportunity[];
export function normalizeArbeitnowJobs(payload: unknown): JobOpportunity[];
export function deduplicateJobs(jobs: JobOpportunity[]): JobOpportunity[];
export function getJobFreshness(createdAt: string | null, now?: string): { state: "recent" | "aging" | "stale" | "unknown"; ageDays: number | null };
export function matchOpportunity(profile: Profile, job: Pick<JobOpportunity, "title" | "description" | "tags" | "createdAt">, now?: string, resumeEvidence?: ResumeEvidence[]): OpportunityMatch;
export function rankOpportunities(opportunities: JobOpportunity[], profile: Profile, resumeEvidence?: ResumeEvidence[], now?: string): Array<{ opportunity: JobOpportunity; match: OpportunityMatch }>;
