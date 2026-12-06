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
export type AppState = { profile: Profile; saved: string[]; drafts: Draft[]; activity: string[] };

export const emptyProfile: Profile = {
  name: "", email: "", education: "", experience: "", skills: "", industries: "", locations: "", interests: "", projects: "",
};
