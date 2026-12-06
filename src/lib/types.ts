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
  source_url: string;
  verification_status: "Public source" | "Needs review";
};

export type OutreachStatus = "Draft" | "Ready" | "Test sent" | "Contacted" | "Replied" | "Archived";
export type Draft = { id: string; startupId: string; subject: string; body: string; status: OutreachStatus; updatedAt: string };
export type AppState = { profile: Profile; saved: string[]; drafts: Draft[]; activity: string[] };

export const emptyProfile: Profile = {
  name: "", email: "", education: "", experience: "", skills: "", industries: "", locations: "", interests: "", projects: "",
};
