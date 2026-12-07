export type Profile = {
  name: string;
  email: string;
  education: string;
  experience: string;
  skills: string;
  industries: string;
  locations: string;
  interests: string;
  projects: string;
};

export type FounderEvidence = { name: string; role: string; bio?: string; sourceUrl: string; confidence: string; discoveredAt: string; evidence: string; matchScore?: number | null; matchReasons?: string[]; commonTerms?: string[] };

export type Startup = {
  id: string;
  company_name: string;
  website: string;
  industry: string;
  description: string;
  location: string;
  founder_name: string | null;
  founder_linkedin: string | null;
  founder_email: string | null;
  careers_url: string | null;
  funding_stage: string | null;
  hiring_signal?: boolean | null;
  source_url: string;
  verification_status: "Public source" | "Needs review";
  discovery?: {
    source: string;
    companySourceUrl: string;
    discoveredAt: string;
    matchTerms: string[];
    matchScore: number;
    founders: FounderEvidence[];
    contacts: Array<{ email: string; kind: "publicly_disclosed" | "inferred"; status: string; confidence: string; sourceUrl: string; sourceUrls?: string[]; discoveredAt: string; mxStatus: string; pattern?: string; evidence?: string }>;
    sourceUrls: string[];
    crawlStatus: string;
  };
};

export type OutreachStatus = "Draft" | "Ready" | "Test sent" | "Contacted" | "Replied" | "Archived";
export type Draft = { id: string; startupId: string; founderName?: string; subject: string; body: string; status: OutreachStatus; updatedAt: string };
export type JobOpportunity = {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  listingUrl: string;
  sources: Array<{ name: "Remotive" | "Arbeitnow"; url: string }>;
  createdAt: string | null;
  employmentType: "internship" | "full-time" | "part-time" | "contract" | "unspecified";
  workMode: "remote" | "hybrid" | "onsite" | "unspecified";
  tags: string[];
  salary: string | null;
};
export type SavedJobStatus = "Shortlisted" | "Applied" | "Contacted" | "Interviewing" | "Rejected" | "Archived";
export type SavedJob = { opportunity: JobOpportunity; status: SavedJobStatus; savedAt: string; notes: string; lastInteractionAt: string };
export type OpportunityMatch = {
  score: number | null;
  coverage: number;
  dimensions: Record<"skills" | "experience" | "projects" | "education", { score: number | null; matched: string[]; terms: string[] }>;
  jobSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  concerns: string[];
  freshness: { state: "recent" | "aging" | "stale" | "unknown"; ageDays: number | null };
  recommendedAction: string;
};
export type AppState = { profile: Profile; saved: string[]; drafts: Draft[]; activity: string[]; savedJobs: SavedJob[]; dismissedJobIds: string[] };

export const emptyProfile: Profile = {
  name: "", email: "", education: "", experience: "", skills: "", industries: "", locations: "", interests: "", projects: "",
};
