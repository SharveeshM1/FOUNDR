import type { JobOpportunity, Profile, OpportunityMatch, SavedJob } from "./types";

export function htmlToText(value: unknown): string;
export function isSavedJob(value: unknown): value is SavedJob;
export function isRelevantRoleTitle(title: unknown): boolean;
export function normalizeRemotiveJobs(payload: unknown): JobOpportunity[];
export function normalizeArbeitnowJobs(payload: unknown): JobOpportunity[];
export function deduplicateJobs(jobs: JobOpportunity[]): JobOpportunity[];
export function getJobFreshness(createdAt: string | null, now?: string): { state: "recent" | "aging" | "stale" | "unknown"; ageDays: number | null };
export function matchOpportunity(profile: Profile, job: JobOpportunity, now?: string): OpportunityMatch;
