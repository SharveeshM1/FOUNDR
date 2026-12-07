"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Bookmark, Building2, ChartNoAxesColumnIncreasing, Check, Clock3, Download, ExternalLink, ListFilter, Mail, MapPin, Menu, MoreHorizontal, Plus, Search, Sparkles, Upload, UserRound, X, Zap, LayoutGrid, type LucideIcon } from "lucide-react";
import { startups as seed } from "@/lib/startups";
import { emptyProfile, type AppState, type Draft, type JobOpportunity, type OpportunityMatch, type OutreachStatus, type Profile, type SavedJob, type SavedJobStatus, type Startup, type FounderEvidence } from "@/lib/types";
import { scoreFounder } from "@/lib/discovery-core.mjs";
import { getJobFreshness, isSavedJob, matchOpportunity } from "@/lib/jobs-core.mjs";
import { cleanExcerpt } from "@/lib/text-utils.mjs";

type View = "Overview" | "Discover" | "Job matches" | "Saved jobs" | "Saved founders" | "Outreach" | "My profile";
const STORE = "foundr.v1";
const COMPANY_STORE = "foundr.companies.v1";
const initial: AppState = { profile: emptyProfile, saved: [], drafts: [], activity: [], savedJobs: [], dismissedJobIds: [] };
const jobStatuses: SavedJobStatus[] = ["Shortlisted", "Applied", "Contacted", "Interviewing", "Rejected", "Archived"];
const tokens = (value: string) => value.toLowerCase().split(/[^a-z0-9+#.]+/).filter((x) => x.length > 1);
const resumeHeadings = [
  { field: "education", label: "education|academic background|academics|qualifications" },
  { field: "experience", label: "professional experience|work experience|employment history|experience|employment|internships?" },
  { field: "projects", label: "selected projects|academic projects|personal projects|projects" },
  { field: "skills", label: "technical skills|skills|competencies|technologies" },
  { field: "interests", label: "career interests|areas of interest|interests" },
] as const;

function resumeSections(text: string) {
  const normalized = text.replace(/[\t\f\v ]+/g, " ").replace(/\n+/g, "\n").trim();
  const matches = resumeHeadings.flatMap(({ field, label }) => {
    const match = new RegExp(`(?:^|\\n)\\s*(?:${label})\\s*[:\\-–—]?\\s*`, "im").exec(normalized);
    return match ? [{ field, start: match.index, end: match.index + match[0].length }] : [];
  }).sort((a, b) => a.start - b.start);
  const sections = Object.fromEntries(matches.map((match, index) => {
    const end = matches[index + 1]?.start ?? Math.min(normalized.length, match.end + 500);
    return [match.field, normalized.slice(match.end, end).trim().slice(0, 500)];
  })) as Partial<Pick<Profile, "education" | "experience" | "projects" | "skills" | "interests">>;
  const firstLine = normalized.split("\n")[0]?.trim() ?? "";
  const excludedName = /^(resume|curriculum vitae|cv)$/i.test(firstLine);
  const possibleName = /^[\p{L}][\p{L}'’.\- ]{1,79}$/u.test(firstLine) && firstLine.split(/\s+/).length <= 5;
  const name = possibleName && !excludedName ? firstLine : undefined;
  const email = normalized.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  return { ...sections, ...(name ? { name } : {}), ...(email ? { email } : {}) } as Partial<Pick<Profile, "name" | "email" | "education" | "experience" | "projects" | "skills" | "interests">>;
}

function scoreStartup(profile: Profile, startup: Startup) {
  const skills = [...new Set(tokens(profile.skills))];
  const interests = [...new Set(tokens(profile.industries))];
  const careerInterests = [...new Set(tokens(profile.interests))];
  const experience = [...new Set([...tokens(profile.experience), ...tokens(profile.projects)])];
  const locationPrefs = [...new Set(tokens(profile.locations))];
  const companyWords = new Set(tokens(`${startup.industry} ${startup.description}`));
  const skillHits = skills.filter((s) => companyWords.has(s));
  const industryHits = interests.filter((s) => companyWords.has(s) || startup.industry.toLowerCase().includes(s));
  const experienceHits = experience.filter((s) => companyWords.has(s));
  const locationHit = locationPrefs.some((s) => startup.location.toLowerCase().includes(s));
  const careerHits = careerInterests.filter((s) => companyWords.has(s));
  const skillScore = skills.length ? skillHits.length / skills.length : 0;
  const industryScore = interests.length ? industryHits.length / interests.length : 0;
  const experienceScore = experience.length ? experienceHits.length / experience.length : 0;
  const careerScore = careerInterests.length ? careerHits.length / careerInterests.length : 0;
  const points = { skills: Math.round(skillScore * 35), industry: Math.round(industryScore * 25), experience: Math.round(experienceScore * 20), location: locationHit ? 10 : 0, career: Math.round(careerScore * 10) };
  const raw = points.skills + points.industry + points.experience + points.location + points.career;
  const hasProfile = Boolean(profile.skills || profile.industries || profile.experience || profile.locations || profile.interests || profile.projects);
  const normalized = hasProfile ? Math.round(Math.min(100, raw)) : 0;
  const reasons = [
    skillHits.length ? `Your ${skillHits.slice(0, 3).join(", ")} skills overlap with their work` : skills.length ? "None of your listed skills matched this company description" : "Add skills to see specific overlaps",
    industryHits.length ? `${industryHits.slice(0, 3).join(", ")} aligns with this company’s industry` : interests.length ? `None of your stated industries matched ${startup.industry}` : `Explore ${startup.industry} companies by adding industry interests`,
    experienceHits.length ? `Your experience or projects mention ${experienceHits.slice(0, 3).join(", ")}` : experience.length ? "No listed experience or project terms matched this description" : "Add experience or projects for a more specific comparison",
    careerHits.length ? `Your career interests overlap on ${careerHits.slice(0, 3).join(", ")}` : careerInterests.length ? "No career interest terms matched this company description" : "Add career interests to refine the match",
    locationHit ? `${startup.location} matches a location you selected` : locationPrefs.length ? `${startup.location} does not match your selected locations` : "No location preference provided",
  ];
  return { score: normalized, skillHits, industryHits, experienceHits, careerHits, locationHit, points, reasons };
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted && char === '"' && input[i + 1] === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === ",") { row.push(cell); cell = ""; }
    else if (!quoted && (char === "\n" || char === "\r")) { if (char === "\r" && input[i + 1] === "\n") i++; row.push(cell); if (row.some((x) => x.trim())) rows.push(row); row = []; cell = ""; }
    else cell += char;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field");
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

function safeHttpUrl(value: string) {
  try { const parsed = new URL(value); return ["http:", "https:"].includes(parsed.protocol) ? parsed.toString() : ""; } catch { return ""; }
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const icons: Record<string, LucideIcon> = { grid: LayoutGrid, search: Search, bookmark: Bookmark, mail: Mail, user: UserRound, arrow: ArrowRight, plus: Plus, filter: ListFilter, upload: Upload, download: Download, spark: Sparkles, close: X, external: ExternalLink, check: Check, clock: Clock3, menu: Menu, building: Building2, location: MapPin, bolt: Zap, chart: ChartNoAxesColumnIncreasing, dots: MoreHorizontal };
  const Component = icons[name] ?? Sparkles;
  return <Component size={size} strokeWidth={1.7} aria-hidden="true"/>;
}

function Button({ children, onClick, kind = "primary", disabled, className = "", type = "button" }: { children: React.ReactNode; onClick?: () => void; kind?: "primary" | "secondary" | "ghost" | "outline"; disabled?: boolean; className?: string; type?: "button" | "submit" }) {
  return <button type={type} disabled={disabled} className={`button button-${kind} ${className}`} onClick={onClick}>{children}</button>;
}

function Field({ label, value, onChange, placeholder, multiline = false, type = "text", hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; type?: string; hint?: string }) {
  return <label className="field"><span className="field-label">{label}</span>{multiline ? <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3}/> : <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type={type}/ >}{hint && <small>{hint}</small>}</label>;
}

function Mark({ name }: { name: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return <div className="company-mark" style={{ "--mark-hue": hue } as React.CSSProperties}>{initials}</div>;
}

function Landing({ onStart }: { onStart: () => void }) {
  return <div className="landing">
    <header className="landing-nav"><a className="brand" href="#top"><span className="brand-mark">f</span>foundr<span className="brand-period">.</span></a><nav><a href="#how">How it works</a><a href="#features">For candidates</a><Button kind="outline" onClick={onStart}>Open workspace <Icon name="arrow" size={15}/></Button></nav></header>
    <main id="top"><section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="live-dot"/> A more thoughtful way to find your next team</div><h1>Find founders worth <span>reaching out to.</span></h1><p>Discover Indian startups that fit your skills and ambitions. Understand the match, meet the people building them, and write an introduction that sounds like you.</p><div className="hero-actions"><Button onClick={onStart}>Get started <Icon name="arrow" size={16}/></Button><a className="text-link" href="#how">See how it works <span>↓</span></a></div><div className="hero-proof"><div className="avatar-stack"><i>AR</i><i>SK</i><i>PM</i><i>+</i></div><span>Built for curious people who make things</span></div></div>
      <div className="hero-visual"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="visual-top"><span>ILLUSTRATIVE PREVIEW</span><span className="tiny-chip"><i/> Personalized</span></div><div className="visual-profile"><div className="founder-avatar">EF</div><div><strong>Example founder</strong><small>Founder · example listing</small></div><span className="match-badge">Example match</span></div><div className="visual-divider"/><div className="match-label"><Icon name="spark" size={15}/> WHY THIS MATCHES</div><div className="skill-pills"><span>React</span><span>TypeScript</span><span>AI tooling</span></div><p className="visual-note">A preview of how profile details can be connected to a company listing.</p><div className="email-preview"><div className="email-preview-head"><span><Icon name="mail" size={14}/> Personalized draft preview</span><span>Draft ready</span></div><strong>Example subject: Building tools developers love</strong><p>Hi — I’ve been following your team’s work on…</p></div><div className="floating-tag floating-tag-top"><span className="tag-icon"><Icon name="chart" size={15}/></span><span><b>Clear, explainable matches</b><small>Know exactly why</small></span></div><div className="floating-tag floating-tag-bottom"><span className="tag-check"><Icon name="check" size={14}/></span><span><b>Your story, not a template</b><small>Personalized outreach</small></span></div></div></section>
      <div className="trust-row"><span>MADE FOR THE NEXT GENERATION OF BUILDERS</span><div><b>AI & data</b><b>Developer tools</b><b>Fintech</b><b>Enterprise SaaS</b><b>Deep tech</b></div></div>
      <section className="feature-section" id="features"><div className="section-intro"><span className="section-kicker">A better way to get noticed</span><h2>Move from searching to <em>starting a conversation.</em></h2><p>Everything you need to find a team where your work can matter.</p></div><div className="feature-grid"><Feature icon="search" number="01" title="Discover with intent" body="Find startups by what you can do, the problems you care about, and where you want to work."/><Feature icon="chart" number="02" title="See the real fit" body="Every match shows its working: skills, interests, experience and location, scored transparently."/><Feature icon="mail" number="03" title="Reach out like yourself" body="Turn the things that make you relevant into a concise, genuine introduction to a founder."/></div></section>
      <section className="how-section" id="how"><div className="how-copy"><span className="section-kicker">Simple by design</span><h2>Your next opportunity starts with <em>one good introduction.</em></h2><p>No mass applications. No mystery scores. Just useful context for making the first move.</p><Button onClick={onStart}>Build your profile <Icon name="arrow" size={16}/></Button></div><div className="steps"><Step n="01" title="Tell us what you bring" body="Add your experience, skills, projects and what kind of work gives you energy."/><Step n="02" title="Meet your matches" body="Explore teams ranked against your profile, with the reasoning right there."/><Step n="03" title="Start a real conversation" body="Write a grounded first note, edit it, and keep your outreach organized."/></div></section>
      <section className="cta-band"><div><span>GOOD WORK STARTS WITH GOOD PEOPLE</span><h2>Go find the people building your kind of future.</h2></div><Button onClick={onStart}>Get started <Icon name="arrow" size={16}/></Button></section></main><footer className="landing-footer"><a className="brand" href="#top"><span className="brand-mark">f</span>foundr<span className="brand-period">.</span></a><span>Thoughtful outreach for the next generation of builders.</span><small>© 2026 FOUNDR · Built for the next move.</small></footer>
  </div>;
}

function Feature({ icon, number, title, body }: { icon: string; number: string; title: string; body: string }) { return <article className="feature-card"><div className="feature-head"><span><Icon name={icon}/></span><small>{number}</small></div><h3>{title}</h3><p>{body}</p><a href="#how">Explore the workflow <Icon name="arrow" size={14}/></a></article>; }
function Step({ n, title, body }: { n: string; title: string; body: string }) { return <article className="step"><span>{n}</span><div><h3>{title}</h3><p>{body}</p></div><Icon name="arrow" size={18}/></article>; }

export default function Home() {
  const [page, setPage] = useState<"landing" | "workspace">("landing");
  const [view, setView] = useState<View>("Overview");
  const [state, setState] = useState<AppState>(initial);
  const [companies, setCompanies] = useState<Startup[]>(seed);
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("All industries");
  const [location, setLocation] = useState("All locations");
  const [selected, setSelected] = useState<Startup | null>(null);
  const [toast, setToast] = useState("");
  const [showCompose, setShowCompose] = useState(false);
  const [activeDraft, setActiveDraft] = useState<Draft | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileTab, setProfileTab] = useState("About you");
  const [searchOpen, setSearchOpen] = useState(false);
  const [testSending, setTestSending] = useState(false);
  const [aiStatus, setAiStatus] = useState("");
  const [discoveryStatus, setDiscoveryStatus] = useState("");
  const [discoveryError, setDiscoveryError] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [jobs, setJobs] = useState<JobOpportunity[]>([]);
  const [jobsFetchedAt, setJobsFetchedAt] = useState("");
  const [jobsSources, setJobsSources] = useState<Record<string, { available: boolean; error: string | null }> | null>(null);
  const [jobsWarning, setJobsWarning] = useState("");
  const [jobsError, setJobsError] = useState("");
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobQuery, setJobQuery] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jobWorkMode, setJobWorkMode] = useState("All work modes");
  const [jobType, setJobType] = useState("All types");
  const [jobFreshnessFilter, setJobFreshnessFilter] = useState("All dates");
  const [showArchivedJobs, setShowArchivedJobs] = useState(false);

  useEffect(() => {
    const hydration = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORE);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<AppState>;
          const storedJobs = Array.isArray(parsed.savedJobs) ? parsed.savedJobs : [];
          const savedJobs = storedJobs.filter(isSavedJob);
          if (savedJobs.length < storedJobs.length) setToast("Some saved opportunities were invalid and have been skipped.");
          setState({
            ...initial,
            ...parsed,
            profile: { ...emptyProfile, ...parsed.profile },
            savedJobs,
            dismissedJobIds: Array.isArray(parsed.dismissedJobIds) ? parsed.dismissedJobIds.filter((id): id is string => typeof id === "string") : [],
          });
        }
        const savedCompanies = localStorage.getItem(COMPANY_STORE);
        if (savedCompanies) {
          const imported = JSON.parse(savedCompanies) as Startup[];
          const seedIds = new Set(seed.map((startup) => startup.id));
          if (Array.isArray(imported)) setCompanies([...imported.filter((startup) => startup && typeof startup.id === "string" && !seedIds.has(startup.id)), ...seed]);
        }
      } catch { setToast("Could not load saved workspace data."); }
      finally { setCompaniesLoaded(true); }
    }, 0);
    return () => window.clearTimeout(hydration);
  }, []);
  useEffect(() => { if (state !== initial) localStorage.setItem(STORE, JSON.stringify(state)); }, [state]);
  useEffect(() => { if (companiesLoaded) localStorage.setItem(COMPANY_STORE, JSON.stringify(companies.filter((startup) => !seed.some((s) => s.id === startup.id)))); }, [companies, companiesLoaded]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 3200); return () => window.clearTimeout(timer); }, [toast]);
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const industries = useMemo(() => ["All industries", ...Array.from(new Set(companies.map((s) => s.industry))).sort()], [companies]);
  const locations = useMemo(() => ["All locations", ...Array.from(new Set(companies.map((s) => s.location))).sort()], [companies]);
  const ranked = useMemo(() => companies.map((startup) => ({ startup, match: scoreStartup(state.profile, startup) })).sort((a, b) => b.match.score - a.match.score), [companies, state.profile]);
  const filtered = useMemo(() => ranked.filter(({ startup }) => (view !== "Saved founders" || state.saved.includes(startup.id)) && (view !== "Outreach" || state.drafts.some((d) => d.startupId === startup.id)) && (startup.company_name + " " + startup.industry + " " + startup.description + " " + startup.location + " " + (startup.founder_name ?? "")).toLowerCase().includes(query.toLowerCase()) && (industry === "All industries" || startup.industry === industry) && (location === "All locations" || startup.location === location)), [ranked, view, state.saved, state.drafts, query, industry, location]);
  const rankedJobs = useMemo(() => jobs
    .map((opportunity) => ({ opportunity, match: matchOpportunity(state.profile, opportunity) }))
    .sort((a, b) => (b.match.score ?? -1) - (a.match.score ?? -1) ||
      (b.opportunity.createdAt ?? "").localeCompare(a.opportunity.createdAt ?? "")), [jobs, state.profile]);
  const filteredJobs = useMemo(() => rankedJobs.filter(({ opportunity }) => {
    const text = `${opportunity.title} ${opportunity.company} ${opportunity.location} ${opportunity.description} ${opportunity.tags.join(" ")}`.toLowerCase();
    const freshness = getJobFreshness(opportunity.createdAt).state;
    return !state.dismissedJobIds.includes(opportunity.id) &&
      (!jobQuery || text.includes(jobQuery.toLowerCase())) &&
      (!jobLocation || opportunity.location.toLowerCase().includes(jobLocation.toLowerCase())) &&
      (jobWorkMode === "All work modes" || opportunity.workMode === jobWorkMode) &&
      (jobType === "All types" || opportunity.employmentType === jobType) &&
      (jobFreshnessFilter === "All dates" || freshness === jobFreshnessFilter);
  }), [rankedJobs, state.dismissedJobIds, jobQuery, jobLocation, jobWorkMode, jobType, jobFreshnessFilter]);
  const visibleSavedJobs = useMemo(() => state.savedJobs.filter((entry) => showArchivedJobs || entry.status !== "Archived")
    .filter(({ opportunity }) => {
      const text = `${opportunity.title} ${opportunity.company} ${opportunity.location} ${opportunity.description}`.toLowerCase();
      return (!jobQuery || text.includes(jobQuery.toLowerCase())) &&
        (!jobLocation || opportunity.location.toLowerCase().includes(jobLocation.toLowerCase()));
    })
    .map((entry) => ({ entry, match: matchOpportunity(state.profile, entry.opportunity) }))
    .sort((a, b) => (b.match.score ?? -1) - (a.match.score ?? -1)), [state.savedJobs, state.profile, showArchivedJobs, jobQuery, jobLocation]);
  const profileCompletion = Math.round(Object.values(state.profile).filter((v) => v.trim()).length / Object.keys(state.profile).length * 100);
  const updateProfile = (key: keyof Profile, value: string) => setState((s) => ({ ...s, profile: { ...s.profile, [key]: value } }));
  const activity = (line: string) => setState((s) => ({ ...s, activity: [line, ...s.activity].slice(0, 12) }));
  const notify = (line: string) => { setToast(line); };
  const toggleSave = (startup: Startup) => {
    const exists = state.saved.includes(startup.id);
    setState((s) => ({ ...s, saved: exists ? s.saved.filter((id) => id !== startup.id) : [startup.id, ...s.saved] }));
    activity(`${exists ? "Removed" : "Saved"} ${startup.company_name}`); notify(exists ? "Removed from saved founders" : "Founder saved to your list");
  };
  const saveJob = (opportunity: JobOpportunity) => {
    const existing = state.savedJobs.find((entry) => entry.opportunity.id === opportunity.id);
    if (existing) {
      setState((s) => ({ ...s, savedJobs: s.savedJobs.filter((entry) => entry.opportunity.id !== opportunity.id) }));
      activity(`Removed ${opportunity.title} at ${opportunity.company} from saved jobs`);
      notify("Opportunity removed from saved jobs");
      return;
    }
    const now = new Date().toISOString();
    const entry: SavedJob = { opportunity, status: "Shortlisted", savedAt: now, lastInteractionAt: now, notes: "" };
    setState((s) => ({ ...s, savedJobs: [entry, ...s.savedJobs] }));
    activity(`Saved ${opportunity.title} at ${opportunity.company}`);
    notify("Opportunity saved");
  };
  const dismissJob = (opportunity: JobOpportunity) => {
    setState((s) => ({ ...s, dismissedJobIds: [...new Set([opportunity.id, ...s.dismissedJobIds])] }));
    activity(`Dismissed ${opportunity.title} at ${opportunity.company}`);
    notify("Opportunity dismissed");
  };
  const updateSavedJob = (id: string, update: Partial<Pick<SavedJob, "status" | "notes">>) => {
    setState((s) => ({
      ...s,
      savedJobs: s.savedJobs.map((entry) => entry.opportunity.id === id
        ? { ...entry, ...update, lastInteractionAt: new Date().toISOString() }
        : entry),
    }));
  };
  const upsertDraft = (draft: Draft) => setState((s) => ({ ...s, drafts: [draft, ...s.drafts.filter((d) => d.id !== draft.id)] }));
  const createDraft = (startup: Startup, founder?: FounderEvidence) => {
    const founderName = founder?.name ?? startup.founder_name?.split(/[&,]/)[0]?.trim();
    const existing = state.drafts.find((d) => d.startupId === startup.id && d.founderName === founderName && d.status !== "Archived");
    if (existing) { setActiveDraft(existing); setShowCompose(true); return; }
    const matched = scoreStartup(state.profile, startup);
    const skill = matched.skillHits[0];
    const personMatch = founder ? scoreFounder(state.profile, founder) : { commonTerms: [] as string[] };
    const sharedContext = personMatch.commonTerms?.[0];
    const experience = cleanExcerpt(state.profile.experience, 220);
    const projects = cleanExcerpt(state.profile.projects, 180);
    const companyContext = cleanExcerpt(startup.description, 300);
    const subject = `Exploring opportunities at ${startup.company_name}`;
    const intro = `I’m ${state.profile.name || "a candidate"}${state.profile.education ? `, studying ${state.profile.education}` : ""}.`;
    const body = `Hi ${founderName ?? "there"},\n\n${intro}${experience ? ` My experience includes ${experience.replace(/[.\s]+$/, "")}.` : ""}${sharedContext ? ` Your public founder bio mentions ${sharedContext}, which is also part of my background.` : skill ? ` I’ve been building with ${skill}, and your team’s work in ${startup.industry.toLowerCase()} caught my attention.` : ` I’m exploring teams working in ${startup.industry.toLowerCase()}, and ${startup.company_name} stood out to me.`}\n\n${companyContext}${projects ? ` My project work includes ${projects.replace(/[.\s]+$/, "")}.` : ""}\n\nWould you be open to a brief conversation about where someone with my background could contribute?\n\nBest,\n${state.profile.name || "Your name"}`;
    const draft: Draft = { id: crypto.randomUUID(), startupId: startup.id, ...(founderName ? { founderName } : {}), subject, body, status: "Draft", updatedAt: new Date().toISOString() };
    setActiveDraft(draft); upsertDraft(draft); setSelected(null); setShowCompose(true); activity(`Started an email to ${startup.company_name}`);
  };
  const generateWithAI = async () => {
    if (!activeDraft) return;
    const company = companies.find((s) => s.id === activeDraft.startupId); if (!company) return;
    setAiStatus("Asking your configured model…");
    try {
      const selectedFounder = company.discovery?.founders.find((founder) => founder.name === activeDraft.founderName);
      const response = await fetch("/api/generate-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile: Object.fromEntries(Object.entries(state.profile).filter(([key]) => key !== "email")), startup: { company_name: company.company_name, industry: company.industry, description: company.description, founder_name: activeDraft.founderName ?? company.founder_name ?? "", website: company.website }, founder: selectedFounder ? { name: selectedFounder.name, role: selectedFounder.role, bio: selectedFounder.bio ?? "", sourceUrl: selectedFounder.sourceUrl } : undefined }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Email generation failed");
      const next = { ...activeDraft, subject: data.subject, body: data.body, updatedAt: new Date().toISOString() };
      setActiveDraft(next); upsertDraft(next); setAiStatus(data.source === "ollama" ? `Generated with ${data.model}` : "Refreshed using FOUNDR’s local template");
    } catch { setAiStatus("Could not reach the local model. Your draft is unchanged."); }
  };
  const saveDraft = () => { if (!activeDraft) return; const next = { ...activeDraft, updatedAt: new Date().toISOString() }; upsertDraft(next); setActiveDraft(next); activity(`Saved draft to ${companies.find((c) => c.id === next.startupId)?.company_name ?? "startup"}`); notify("Draft saved"); };
  const copyDraft = async () => { if (!activeDraft) return; try { await navigator.clipboard.writeText(`Subject: ${activeDraft.subject}\n\n${activeDraft.body}`); notify("Email copied to clipboard"); } catch { notify("Clipboard access failed. Select and copy the draft manually."); } };
  const sendTest = async () => {
    if (!activeDraft || !state.profile.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.profile.email)) { notify("Add a valid email to your profile first"); return; }
    setTestSending(true);
    try {
      const res = await fetch("/api/send-test-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: state.profile.email, profileEmail: state.profile.email, subject: activeDraft.subject, body: activeDraft.body }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || "Could not send test email");
      const next = { ...activeDraft, status: "Test sent" as const, updatedAt: new Date().toISOString() }; setActiveDraft(next); upsertDraft(next); activity(`Sent a test email to yourself (${state.profile.email})`); notify("Test email sent to your own address");
    } catch (error) { notify(error instanceof Error ? error.message : "Test email could not be sent"); }
    finally { setTestSending(false); }
  };
  const importCsv = async (file?: File) => {
    if (!file) return;
    try {
      const rows = parseCsv(await file.text());
      const headers = rows.shift()?.map((x) => x.trim().toLowerCase().replaceAll(" ", "_")) ?? [];
      const nameColumn = headers.indexOf("company_name") >= 0 ? headers.indexOf("company_name") : headers.indexOf("name");
      const required = [nameColumn, headers.indexOf("industry"), headers.indexOf("description"), headers.indexOf("location")];
      if (required.some((x) => x < 0)) throw new Error("CSV needs company_name (or name), industry, description, and location columns");
      const imported: Startup[] = rows.map((values, index) => {
        const row = Object.fromEntries(headers.map((h, i) => [h, values[i]?.trim() ?? ""]));
        const companyName = (nameColumn === headers.indexOf("name") && !row.company_name ? row.name : row.company_name)?.trim();
        if (!companyName || !row.industry?.trim() || !row.description?.trim() || !row.location?.trim()) throw new Error(`Row ${index + 2} is missing company name, industry, description, or location`);
        for (const key of ["website", "founder_linkedin", "careers_url", "source_url"]) {
          if (row[key] && !safeHttpUrl(row[key])) throw new Error(`Row ${index + 2} has an invalid ${key} URL; use HTTP or HTTPS`);
        }
        return { id: `import-${Date.now()}-${index}`, company_name: companyName, website: safeHttpUrl(row.website), industry: row.industry.trim(), description: row.description.trim(), location: row.location.trim(), founder_name: row.founder_name || null, founder_linkedin: safeHttpUrl(row.founder_linkedin) || null, founder_email: row.founder_email || null, careers_url: safeHttpUrl(row.careers_url) || null, funding_stage: row.funding_stage || null, source_url: safeHttpUrl(row.source_url) || safeHttpUrl(row.website), verification_status: "Needs review" as const };
      });
      if (!imported.length) throw new Error("CSV has no startup rows to import");
      const known = new Set(companies.map((company) => company.company_name.trim().toLowerCase()));
      const unique = imported.filter((company) => { const key = company.company_name.trim().toLowerCase(); if (known.has(key)) return false; known.add(key); return true; });
      if (unique.length) { setCompanies((all) => [...unique, ...all]); activity(`Imported ${unique.length} startup records from CSV`); }
      notify(unique.length ? `${unique.length} startup${unique.length === 1 ? "" : "s"} imported for review${unique.length < imported.length ? `; ${imported.length - unique.length} duplicate${imported.length - unique.length === 1 ? "" : "s"} skipped` : ""}` : `All ${imported.length} startup${imported.length === 1 ? "" : "s"} already exist; duplicates skipped`);
    } catch (error) { notify(error instanceof Error ? error.message : "Could not read this CSV"); }
  };
  const exportCsv = () => {
    const headers = ["id","company_name","website","industry","description","location","founder_name","founder_linkedin","founder_email","careers_url","funding_stage","source_url","verification_status"];
    const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const content = [headers.join(","), ...companies.map((s) => headers.map((key) => quote(s[key as keyof Startup])).join(","))].join("\n");
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" })); link.download = "foundr-startups.csv"; link.click(); window.setTimeout(() => URL.revokeObjectURL(link.href), 1000); notify("Startup database exported");
  };
  const onResume = async (file?: File) => {
    if (!file) return;
    if (file.type !== "application/pdf") { notify("Please upload a PDF file"); return; }
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const data = new Uint8Array(await file.arrayBuffer()); const pdf = await pdfjs.getDocument({ data }).promise;
      let text = ""; for (let i = 1; i <= Math.min(pdf.numPages, 8); i++) {
        const page = await pdf.getPage(i); const content = await page.getTextContent(); let previousY: number | undefined;
        for (const item of content.items) {
          if (!("str" in item) || !item.str) continue;
          const y = item.transform[5];
          if (previousY !== undefined && Math.abs(y - previousY) > 2) text += "\n";
          text += item.str + (item.hasEOL ? "\n" : " "); previousY = y;
        }
        text += "\n";
      }
      if (!text.trim()) { notify("No selectable text was found in this PDF. Try a text-based PDF or enter details manually."); return; }
      const skillTerms = ["JavaScript","TypeScript","Python","React","Node.js","SQL","Java","C++","AWS","Docker","Machine Learning","AI","Next.js","Figma","Product Management","Data Analysis","Go","Kubernetes","PostgreSQL"];
      const foundSkills = skillTerms.filter((skill) => text.toLowerCase().includes(skill.toLowerCase()));
      const sections = resumeSections(text);
      const updates: Partial<Profile> = { ...sections };
      if (!sections.skills && foundSkills.length) updates.skills = [...new Set([...state.profile.skills.split(/[,\n]/).map((x) => x.trim()).filter(Boolean), ...foundSkills])].join(", ");
      for (const [field, value] of Object.entries(updates) as [keyof Profile, string][]) {
        if (!value.trim()) continue;
        if (field === "name" || field === "email") {
          if (!state.profile[field].trim()) updateProfile(field, value.trim());
        } else {
          updateProfile(field, state.profile[field] ? `${state.profile[field]}\n${value}` : value);
        }
      }
      notify("Resume parsed. Review and edit the extracted details before saving.");
    } catch { notify("Could not parse this PDF. Try a text-based PDF or enter details manually."); }
  };

  const runDiscovery = async () => {
    setDiscoveryError("");
    const profile = state.profile;
    if (![profile.skills, profile.experience, profile.projects, profile.industries, profile.interests].some((value) => value.trim())) {
      setDiscoveryError("Add skills, experience, projects, or interests to your profile before discovering startups.");
      setView("My profile");
      return;
    }
    setDiscovering(true);
    setDiscoveryStatus("Searching public startup listings for India-based companies and ranking them against your profile…");
    try {
      const discoveryProfile = { skills: profile.skills, industries: profile.industries, interests: profile.interests, experience: profile.experience, projects: profile.projects, locations: profile.locations };
      const response = await fetch("/api/discover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile: discoveryProfile }) });
      if (!response.ok) { const error = await response.json(); throw new Error(error.error || "Startup discovery failed."); }
      if (!response.body) throw new Error("Discovery returned no progress stream.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let data: { results: Startup[]; count: number } | null = null;
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n"); buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "progress") setDiscoveryStatus(event.message);
          else if (event.type === "error") throw new Error(event.error);
          else if (event.type === "done") data = event;
        }
        if (done) break;
      }
      if (!data) throw new Error("Discovery ended before returning results.");
      const existingIds = new Set(companies.map((company) => company.id));
      const existingNames = new Set(companies.map((company) => company.company_name.trim().toLowerCase()));
      const existingDomains = new Set(companies.flatMap((company) => { try { return [new URL(company.website).hostname.replace(/^www\./, "").toLowerCase()]; } catch { return []; } }));
      const additions = data.results.filter((company) => {
        let domain = ""; try { domain = new URL(company.website).hostname.replace(/^www\./, "").toLowerCase(); } catch { /* malformed sources are rejected by the API */ }
        const name = company.company_name.trim().toLowerCase();
        if (existingIds.has(company.id) || existingNames.has(name) || (domain && existingDomains.has(domain))) return false;
        existingIds.add(company.id); existingNames.add(name); if (domain) existingDomains.add(domain);
        return true;
      });
      if (additions.length) setCompanies((current) => [...additions, ...current]);
      setDiscoveryStatus(`${data.results.length} source-backed result${data.results.length === 1 ? "" : "s"} checked. ${additions.length} new; ${data.results.length - additions.length} already in your workspace.`);
      if (additions.length) activity(`Discovered ${additions.length} startups from the public YC index`);
    } catch (error) {
      setDiscoveryError(error instanceof Error ? error.message : "Startup discovery failed. No results were added.");
      setDiscoveryStatus("");
    } finally { setDiscovering(false); }
  };
  const runJobDiscovery = async () => {
    setJobsLoading(true);
    setJobsError("");
    setJobsWarning("");
    try {
      const response = await fetch("/api/jobs/discover", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Job discovery failed.");
      if (!Array.isArray(data.jobs) || typeof data.fetchedAt !== "string") {
        throw new Error("Job discovery returned an invalid response.");
      }
      setJobs(data.jobs as JobOpportunity[]);
      setJobsFetchedAt(data.fetchedAt);
      setJobsSources(data.sources ?? null);
      setJobsWarning(Array.isArray(data.warnings) ? data.warnings.join(" ") : "");
      if (data.jobs.length) activity(`Found ${data.jobs.length} job opportunities from public listings`);
    } catch (error) {
      setJobsError(error instanceof Error ? error.message : "Job discovery failed. Existing results were kept.");
    } finally {
      setJobsLoading(false);
    }
  };

  if (page === "landing") return <><Landing onStart={() => setPage("workspace")}/>{toast && <div className="toast"><Icon name="check" size={16}/>{toast}</div>}</>;
  const firstName = state.profile.name.split(" ")[0] || "there";
  const navItems: { name: View; icon: string }[] = [{ name:"Overview",icon:"grid" },{ name:"Job matches",icon:"search" },{ name:"Saved jobs",icon:"bookmark" },{ name:"Discover",icon:"building" },{ name:"Saved founders",icon:"user" },{ name:"Outreach",icon:"mail" },{ name:"My profile",icon:"user" }];
  const statusOptions: OutreachStatus[] = ["Draft","Ready","Test sent","Contacted","Replied","Archived"];
  const availableJobSources = Object.entries(jobsSources ?? {}).filter(([, source]) => source.available).map(([name]) => name);
  const profileHasJobEvidence = Boolean(state.profile.skills.trim() || state.profile.experience.trim() || state.profile.projects.trim() || state.profile.education.trim());

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}><a className="brand" href="#" onClick={(e) => { e.preventDefault(); setPage("landing"); }}><span className="brand-mark">f</span>foundr<span className="brand-period">.</span></a><div className="workspace-label">WORKSPACE</div><nav className="side-nav">{navItems.map((item) => <button key={item.name} className={`nav-item ${view === item.name ? "nav-active" : ""}`} onClick={() => { setView(item.name); setMenuOpen(false); setSelected(null); }}><Icon name={item.icon}/><span>{item.name}</span>{item.name === "Saved founders" && state.saved.length > 0 && <small>{state.saved.length}</small>}{item.name === "Saved jobs" && state.savedJobs.filter((entry) => entry.status !== "Archived").length > 0 && <small>{state.savedJobs.filter((entry) => entry.status !== "Archived").length}</small>}{item.name === "Outreach" && state.drafts.length > 0 && <small>{state.drafts.length}</small>}</button>)}</nav><div className="sidebar-bottom"><div className="profile-mini"><div className="mini-avatar">{state.profile.name ? state.profile.name.split(" ").map((x) => x[0]).slice(0,2).join("").toUpperCase() : "Y"}</div><div><b>{state.profile.name || "Your profile"}</b><small>{state.profile.email || "Complete your profile"}</small></div><button aria-label="Edit profile" onClick={() => setView("My profile")}><Icon name="dots"/></button></div><button className="sidebar-help" onClick={() => notify("Your profile, saved opportunities and drafts stay in this browser. Job listings come from the linked public sources.")}><span className="help-icon">?</span>How FOUNDR works</button></div></aside>
    <main className="main-area"><header className="topbar"><button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => setMenuOpen(!menuOpen)}><Icon name="menu"/></button><div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{view}</strong></div><div className="topbar-actions"><button className="top-search" onClick={() => setSearchOpen(true)}><Icon name="search" size={15}/><span>Search startups...</span><kbd>⌘ K</kbd></button><span className="topbar-divider"/><button className="top-profile" onClick={() => setView("My profile")}><span>{state.profile.name ? state.profile.name.split(" ").map((x) => x[0]).slice(0,2).join("").toUpperCase() : "Y"}</span><Icon name="dots" size={16}/></button></div></header>
      <div className="content-wrap">
        {view === "Overview" && <section className="dashboard-page"><div className="welcome-row"><div><div className="section-kicker">YOUR NEXT MOVE STARTS HERE</div><h1>Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, {firstName}<span className="wave">✳</span></h1><p>Find roles that connect with what you’ve built and what you want to do next.</p></div><Button onClick={() => setView("Job matches")}><Icon name="search" size={16}/> Explore job matches</Button></div>
          {profileCompletion < 70 && <div className="profile-nudge"><div className="nudge-icon"><Icon name="user"/></div><div className="nudge-copy"><strong>Make your matches more personal</strong><span>Add your skills and interests to see a clearer picture of where you fit.</span></div><div className="nudge-progress"><span>{profileCompletion}%</span><div><i style={{ width: `${profileCompletion}%` }}/></div></div><button onClick={() => setView("My profile")}>Complete profile <Icon name="arrow" size={14}/></button></div>}
          <div className="stat-grid"><Stat label="Job opportunities found" value={jobs.length.toString()} detail="From linked public sources" icon="search"/><Stat label="Saved opportunities" value={state.savedJobs.filter((entry) => entry.status !== "Archived").length.toString()} detail="Tracked in this browser" icon="bookmark"/><Stat label="Saved founders" value={state.saved.length.toString()} detail="People to follow up with" icon="user"/><Stat label="Email drafts" value={state.drafts.filter((d) => d.status !== "Archived").length.toString()} detail="Founder drafts; not sent" icon="mail"/></div>
          <div className="dashboard-grid"><section className="panel matches-panel"><div className="panel-heading"><div><span className="panel-eyebrow">CURATED FOR YOU</span><h2>Recommended startups</h2><p>Teams that line up with your experience and interests.</p></div><button className="inline-link" onClick={() => setView("Discover")}>View all <Icon name="arrow" size={14}/></button></div>{ranked.slice(0, 4).map(({ startup, match }) => <StartupRow key={startup.id} startup={startup} score={match.score} onOpen={() => setSelected(startup)}/>)}</section><section className="panel activity-panel"><div className="panel-heading"><div><span className="panel-eyebrow">YOUR WORKSPACE</span><h2>Recent activity</h2><p>A little progress goes a long way.</p></div><Icon name="clock" size={17}/></div>{state.activity.length ? <div className="activity-list">{state.activity.slice(0, 5).map((item, i) => <div className="activity-item" key={`${item}-${i}`}><span className="activity-dot"><Icon name={item.toLowerCase().includes("email") || item.toLowerCase().includes("draft") ? "mail" : "spark"} size={13}/></span><span>{item}</span><small>{i === 0 ? "Just now" : `${i + 1}h ago`}</small></div>)}</div> : <div className="empty-activity"><span className="empty-icon"><Icon name="spark" size={21}/></span><strong>Your next move starts here</strong><p>Explore a few teams and your recent activity will show up here.</p><button className="inline-link" onClick={() => setView("Discover")}>Explore startups <Icon name="arrow" size={14}/></button></div>}<button className="activity-footer" onClick={() => setView("Outreach")}>View outreach pipeline <Icon name="arrow" size={14}/></button></section></div>
          <section className="bottom-banner"><span className="banner-icon"><Icon name="spark"/></span><div><b>A good introduction is a great place to start.</b><span>Write an email that leads with what genuinely makes you relevant.</span></div><Button kind="secondary" onClick={() => setView("Discover")}>Find a founder <Icon name="arrow" size={15}/></Button></section></section>}

        {view === "Discover" && <section className="browse-page"><div className="page-title-row"><div><div className="section-kicker">THE STARTUP LANDSCAPE</div><h1>Discover your next team</h1><p>Explore companies by fit, focus, and the people building them.</p></div><div className="import-controls"><Button onClick={runDiscovery} disabled={discovering}><Icon name="spark" size={16}/>{discovering ? "Discovering…" : "Find new startups"}</Button><label className="button button-secondary file-button"><Icon name="upload" size={16}/> Import CSV<input type="file" accept=".csv,text/csv" onChange={(e) => importCsv(e.target.files?.[0])}/></label><Button kind="outline" onClick={exportCsv}><Icon name="download" size={15}/> Export</Button></div></div>{(discoveryStatus || discoveryError) && <div role="status" aria-live="polite" className="profile-nudge" style={{ marginBottom: 18 }}><div className="nudge-icon"><Icon name={discoveryError ? "close" : "spark"}/></div><div className="nudge-copy"><strong>{discovering ? "Discovery in progress" : discoveryError ? "Discovery needs attention" : "Discovery complete"}</strong><span>{discoveryError || discoveryStatus}</span>{!discoveryError && !discovering && <small>India-only results from the YC OSS public company index. Startup profiles and company websites are fetched live; accessible pages are checked under their robots.txt rules.</small>}</div></div>}<div className="search-filter-bar"><label className="browse-search"><Icon name="search"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search companies, founders, skills..."/><kbd>⌘ K</kbd></label><div className="filters"><Icon name="filter" size={16}/><select value={industry} onChange={(e) => setIndustry(e.target.value)}>{industries.map((x) => <option key={x}>{x}</option>)}</select><span/><select value={location} onChange={(e) => setLocation(e.target.value)}>{locations.map((x) => <option key={x}>{x}</option>)}</select></div></div><div className="result-meta"><span><b>{filtered.length}</b> startups <span>·</span> Sorted by best fit</span><span className="source-indicator"><i/> Bundled and discovered · {companies.length} companies</span></div><div className="startup-grid">{filtered.map(({ startup, match }) => <StartupCard key={startup.id} startup={startup} score={match.score} saved={state.saved.includes(startup.id)} onOpen={() => setSelected(startup)} onSave={() => toggleSave(startup)}/>)}</div>{filtered.length === 0 && <Empty title="No startups found" text="Try a different search or clear one of your filters." action="Clear filters" onAction={() => { setQuery(""); setIndustry("All industries"); setLocation("All locations"); }}/>}</section>}

        {view === "Saved founders" && <section className="browse-page"><div className="page-title-row"><div><div className="section-kicker">YOUR SHORTLIST</div><h1>Saved founders</h1><p>People and teams you want to learn more about.</p></div><Button onClick={() => setView("Discover")}><Icon name="plus" size={16}/> Discover founders</Button></div><div className="search-filter-bar"><label className="browse-search"><Icon name="search"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your saved list..."/></label><div className="filters"><Icon name="filter" size={16}/><select value={industry} onChange={(e) => setIndustry(e.target.value)}>{industries.map((x) => <option key={x}>{x}</option>)}</select><span/><select value={location} onChange={(e) => setLocation(e.target.value)}>{locations.map((x) => <option key={x}>{x}</option>)}</select></div></div><div className="result-meta"><span><b>{filtered.length}</b> saved startups</span></div><div className="startup-grid">{filtered.map(({ startup, match }) => <StartupCard key={startup.id} startup={startup} score={match.score} saved onOpen={() => setSelected(startup)} onSave={() => toggleSave(startup)}/>)}</div>{filtered.length === 0 && <Empty title="Your shortlist is still open" text="Save interesting founders and their teams to build a shortlist here." action="Discover startups" onAction={() => setView("Discover")}/>}</section>}

        {view === "Outreach" && <section className="outreach-page"><div className="page-title-row"><div><div className="section-kicker">THE RELATIONSHIP, NOT JUST THE EMAIL</div><h1>Your outreach</h1><p>Keep track of thoughtful first steps and what comes next.</p></div><Button onClick={() => setView("Discover")}><Icon name="plus" size={16}/> Start an introduction</Button></div><div className="pipeline-stats">{statusOptions.slice(0, 5).map((status) => <div key={status}><span>{status}</span><b>{state.drafts.filter((d) => d.status === status).length}</b></div>)}</div><div className="panel outreach-table"><div className="table-head"><span>FOUNDER / COMPANY</span><span>INDUSTRY</span><span>STATUS</span><span>LAST UPDATED</span><span/></div>{state.drafts.some((draft) => draft.status !== "Archived") ? state.drafts.filter((d) => d.status !== "Archived").map((draft) => { const startup = companies.find((x) => x.id === draft.startupId); if (!startup) return null; return <div className="table-row" key={draft.id}><button className="table-company" onClick={() => { setActiveDraft(draft); setShowCompose(true); }}><Mark name={startup.company_name}/><span><b>{draft.founderName || startup.founder_name || "Founder unknown"}</b><small>{startup.company_name}</small></span></button><span className="table-industry">{startup.industry}</span><select className={`status-select status-${draft.status.toLowerCase().replaceAll(" ", "-")}`} value={draft.status} onChange={(e) => { const next = { ...draft, status: e.target.value as OutreachStatus, updatedAt: new Date().toISOString() }; upsertDraft(next); activity(`${startup.company_name} marked ${next.status.toLowerCase()}`); }} aria-label={`Status for ${startup.company_name}`}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select><span className="table-date">{new Date(draft.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span><button className="row-open" onClick={() => { setActiveDraft(draft); setShowCompose(true); }} aria-label="Open draft"><Icon name="arrow" size={15}/></button></div>; }) : <div className="table-empty"><span className="empty-icon"><Icon name="mail" size={21}/></span><strong>Your outreach pipeline is ready</strong><p>Start by finding a founder whose work connects with yours.</p><Button kind="secondary" onClick={() => setView("Discover")}>Explore founders <Icon name="arrow" size={14}/></Button></div>}</div><p className="outreach-footnote"><Icon name="clock" size={14}/> A test email is only sent to the email address on your profile. Contacted and Replied are manual tracking statuses.</p></section>}

        {view === "My profile" && <section className="profile-page"><div className="page-title-row"><div><div className="section-kicker">A LITTLE CONTEXT GOES A LONG WAY</div><h1>Your profile</h1><p>Share what you’ve worked on and what you want to work on next.</p></div><Button onClick={() => { activity("Updated your candidate profile"); notify("Profile saved in this browser"); }}><Icon name="check" size={15}/> Save profile</Button></div><div className="profile-layout"><aside className="profile-menu"><span className="profile-avatar-large">{state.profile.name ? state.profile.name.split(" ").map((x) => x[0]).slice(0,2).join("").toUpperCase() : "Y"}</span><strong>{state.profile.name || "Your name"}</strong><span>{state.profile.email || "Add an email address"}</span><div className="completion-box"><div><span>Profile strength</span><b>{profileCompletion}%</b></div><div className="progress-track"><i style={{ width: `${profileCompletion}%` }}/></div><small>A more complete profile gives you more useful matches.</small></div><div className="profile-tabs">{["About you","Your experience","What you’re looking for"].map((x) => <button key={x} className={profileTab === x ? "profile-tab active" : "profile-tab"} onClick={() => setProfileTab(x)}>{x}<Icon name="arrow" size={14}/></button>)}</div></aside><div className="panel profile-form"><div className="form-section-heading"><div><h2>{profileTab}</h2><p>{profileTab === "About you" ? "A few basics help founders understand who you are." : profileTab === "Your experience" ? "Highlight the skills and work you’d like to bring to a team." : "Tell us what kinds of problems and places interest you."}</p></div><span className="private-note"><Icon name="check" size={13}/> Private to you</span></div><label className="resume-drop"><span className="resume-icon"><Icon name="upload" size={19}/></span><span><b>Have a resume? Add it as a starting point.</b><small>PDF only · We extract text locally in your browser. Review everything before saving.</small></span><span className="button button-outline">Upload PDF<input type="file" accept="application/pdf" onChange={(e) => onResume(e.target.files?.[0])}/></span></label><div className="form-grid">{profileTab === "About you" && <><Field label="Full name" value={state.profile.name} onChange={(v) => updateProfile("name",v)} placeholder="e.g. Ananya Rao"/><Field label="Email address" value={state.profile.email} onChange={(v) => updateProfile("email",v)} placeholder="you@example.com" type="email"/><Field label="Education" value={state.profile.education} onChange={(v) => updateProfile("education",v)} placeholder="Degree, institution, graduation year"/><Field label="Preferred locations" value={state.profile.locations} onChange={(v) => updateProfile("locations",v)} placeholder="Bengaluru, Mumbai, Remote" hint="Separate multiple locations with commas."/></>}{profileTab === "Your experience" && <><Field label="Skills" value={state.profile.skills} onChange={(v) => updateProfile("skills",v)} placeholder="React, TypeScript, Python, SQL" multiline hint="Add skills you can confidently discuss."/><Field label="Experience" value={state.profile.experience} onChange={(v) => updateProfile("experience",v)} placeholder="Internships, roles, or relevant experience" multiline/><Field label="Projects" value={state.profile.projects} onChange={(v) => updateProfile("projects",v)} placeholder="What did you build? What was your contribution?" multiline/></>}{profileTab === "What you’re looking for" && <><Field label="Preferred industries" value={state.profile.industries} onChange={(v) => updateProfile("industries",v)} placeholder="AI, developer tools, fintech" multiline hint="Separate multiple industries with commas."/><Field label="Career interests" value={state.profile.interests} onChange={(v) => updateProfile("interests",v)} placeholder="The problems, roles, and domains you care about" multiline/><div className="match-explainer"><span className="nudge-icon"><Icon name="chart"/></span><div><b>How your match score works</b><p>Skill overlap 35% · Industry interest 25% · Experience relevance 20% · Location 10% · Career interest 10%. Empty profile sections contribute zero until you add information.</p></div></div></>}</div><div className="form-footer"><span>Changes save automatically in this browser.</span><Button kind="secondary" onClick={() => { setProfileTab(profileTab === "About you" ? "Your experience" : profileTab === "Your experience" ? "What you’re looking for" : "About you"); }}>Continue <Icon name="arrow" size={14}/></Button></div></div></div></section>}
      </div>
      {(view === "Job matches" || view === "Saved jobs") && <div className="content-wrap jobs-content">
        {view === "Job matches" && <section className="browse-page jobs-page">
          <div className="page-title-row"><div><div className="section-kicker">ROLES, NOT JUST COMPANIES</div><h1>Find your next opportunity</h1><p>Real job listings ranked against your profile, with the evidence behind every match.</p></div><Button onClick={runJobDiscovery} disabled={jobsLoading}><Icon name="search" size={16}/>{jobsLoading ? "Checking listings…" : "Refresh opportunities"}</Button></div>
          {!profileHasJobEvidence && <div className="profile-nudge"><div className="nudge-icon"><Icon name="user"/></div><div className="nudge-copy"><strong>Add profile evidence for meaningful matches</strong><span>Jobs can be browsed now; scores become useful when you add skills, experience, projects, or education.</span></div><button onClick={() => setView("My profile")}>Edit profile <Icon name="arrow" size={14}/></button></div>}
          {jobsError && <div role="alert" className="job-message jobs-error"><strong>Could not load opportunities</strong><span>{jobsError}</span><button className="inline-link" onClick={runJobDiscovery}>Try again <Icon name="arrow" size={14}/></button></div>}
          {jobsWarning && <div role="status" className="job-message jobs-warning"><strong>Some sources did not respond</strong><span>{jobsWarning} Results from available sources are still shown.</span></div>}
          <div className="search-filter-bar job-filter-bar">
            <label className="browse-search"><Icon name="search"/><input value={jobQuery} onChange={(event) => setJobQuery(event.target.value)} placeholder="Search role, company, skills..."/></label>
            <label className="job-location-filter"><Icon name="location" size={15}/><input value={jobLocation} onChange={(event) => setJobLocation(event.target.value)} placeholder="Filter by location" aria-label="Filter jobs by location"/></label>
            <div className="filters"><Icon name="filter" size={16}/><select value={jobWorkMode} onChange={(event) => setJobWorkMode(event.target.value)} aria-label="Filter by work mode"><option>All work modes</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option><option value="unspecified">Not specified</option></select><span/><select value={jobType} onChange={(event) => setJobType(event.target.value)} aria-label="Filter by employment type"><option>All types</option><option value="internship">Internship</option><option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="contract">Contract</option><option value="unspecified">Not specified</option></select><span/><select value={jobFreshnessFilter} onChange={(event) => setJobFreshnessFilter(event.target.value)} aria-label="Filter by posting freshness"><option>All dates</option><option value="recent">Posted within 14 days</option><option value="aging">15–30 days old</option><option value="stale">Potentially stale</option><option value="unknown">Date unavailable</option></select></div>
          </div>
          <div className="job-source-note"><span className="source-indicator"><i/> Sources: {availableJobSources.length ? availableJobSources.join(" · ") : "not loaded yet"}</span><span>Remotive may delay public API listings by 24 hours. FOUNDR reuses source results for up to 6 hours.</span></div>
          {jobsFetchedAt && <div className="result-meta"><span><b>{filteredJobs.length}</b> opportunities <span>·</span> ranked by profile evidence</span><span>Results checked {new Date(jobsFetchedAt).toLocaleString()}</span></div>}
          {jobsLoading && <div role="status" className="jobs-loading"><span className="jobs-spinner"/><strong>Checking public job sources…</strong><span>Your profile stays in this browser; it is not sent to job providers.</span></div>}
          {!jobsLoading && jobs.length === 0 && !jobsError && <Empty title="Start with real job listings" text="FOUNDR checks public sources for software, backend, AI, ML, and related engineering roles. No sample listings are shown." action="Discover opportunities" onAction={runJobDiscovery}/>}
          {!jobsLoading && jobs.length > 0 && filteredJobs.length === 0 && <Empty title="No opportunities match these filters" text="Try a different search or clear the location, work-mode, employment, or date filters." action="Clear filters" onAction={() => { setJobQuery(""); setJobLocation(""); setJobWorkMode("All work modes"); setJobType("All types"); setJobFreshnessFilter("All dates"); }}/>}
          <div className="job-list">{filteredJobs.map(({ opportunity, match }) => <JobCard key={opportunity.id} opportunity={opportunity} match={match} saved={state.savedJobs.some((entry) => entry.opportunity.id === opportunity.id)} onSave={() => saveJob(opportunity)} onDismiss={() => dismissJob(opportunity)}/>)}</div>
          <div className="job-attribution"><span>Job listings provided by</span><a href="https://remotive.com/" target="_blank" rel="noreferrer">Remotive <Icon name="external" size={12}/></a><a href="https://www.arbeitnow.com/" target="_blank" rel="noreferrer">Arbeitnow <Icon name="external" size={12}/></a><span>Open the original listing to verify availability and apply.</span></div>
        </section>}
        {view === "Saved jobs" && <section className="browse-page jobs-page">
          <div className="page-title-row"><div><div className="section-kicker">YOUR OPPORTUNITY PIPELINE</div><h1>Saved opportunities</h1><p>Track applications and notes locally. Statuses are manual; FOUNDR does not submit applications or claim an email was sent.</p></div><Button kind="secondary" onClick={() => setView("Job matches")}><Icon name="search" size={16}/> Find more roles</Button></div>
          <div className="saved-job-tools"><label className="browse-search"><Icon name="search"/><input value={jobQuery} onChange={(event) => setJobQuery(event.target.value)} placeholder="Search saved roles..."/></label><label className="job-location-filter"><Icon name="location" size={15}/><input value={jobLocation} onChange={(event) => setJobLocation(event.target.value)} placeholder="Filter by location"/></label><label className="show-archived-jobs"><input type="checkbox" checked={showArchivedJobs} onChange={(event) => setShowArchivedJobs(event.target.checked)}/> Include archived</label></div>
          <div className="result-meta"><span><b>{visibleSavedJobs.length}</b> saved opportunities <span>·</span> status and notes are stored in this browser</span></div>
          {!visibleSavedJobs.length && <Empty title={showArchivedJobs ? "No saved opportunities yet" : "Your opportunity list is still open"} text="Save a relevant role from Job matches to track its status, notes, and last interaction." action="Discover jobs" onAction={() => setView("Job matches")}/>}
          <div className="job-list">{visibleSavedJobs.map(({ entry, match }) => <JobCard key={entry.opportunity.id} opportunity={entry.opportunity} match={match} savedEntry={entry} saved onSave={() => saveJob(entry.opportunity)} onStatusChange={(status) => updateSavedJob(entry.opportunity.id, { status })} onNotesChange={(notes) => updateSavedJob(entry.opportunity.id, { notes })}/>)}</div>
        </section>}
      </div>}
    </main>
    {selected && <StartupDetail startup={selected} profile={state.profile} score={scoreStartup(state.profile, selected)} saved={state.saved.includes(selected.id)} onClose={() => setSelected(null)} onSave={() => toggleSave(selected)} onDraft={(founder) => createDraft(selected, founder)}/>}
    {showCompose && activeDraft && <ComposeModal draft={activeDraft} startup={companies.find((x) => x.id === activeDraft.startupId)!} aiStatus={aiStatus} testSending={testSending} onClose={() => { setShowCompose(false); setAiStatus(""); }} onChange={(field, value) => { const next = { ...activeDraft, [field]: value, updatedAt: new Date().toISOString() }; setActiveDraft(next); upsertDraft(next); }} onGenerate={generateWithAI} onSave={saveDraft} onCopy={copyDraft} onSendTest={sendTest}/>}
    {searchOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSearchOpen(false); }}><div className="command-modal"><div className="command-input"><Icon name="search"/><input autoFocus placeholder="Search companies, founders..." value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setSearchOpen(false); }}/><kbd>ESC</kbd></div><span className="command-label">STARTUPS</span>{ranked.filter(({ startup }) => (startup.company_name + startup.industry + (startup.founder_name ?? "")).toLowerCase().includes(query.toLowerCase())).slice(0, 6).map(({ startup, match }) => <button className="command-result" key={startup.id} onClick={() => { setSearchOpen(false); setView("Discover"); setSelected(startup); }}><Mark name={startup.company_name}/><span><b>{startup.company_name}</b><small>{startup.founder_name} · {startup.location}</small></span><strong>{match.score}%</strong></button>)}<div className="command-footer"><span>Type to search</span><span>ESC to close</span></div></div></div>}
    {toast && <div className="toast"><Icon name="check" size={16}/>{toast}</div>}
  </div>;
}

function Stat({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: string }) { return <article className="stat-card"><div className="stat-card-top"><span>{label}</span><i><Icon name={icon} size={16}/></i></div><div className="stat-number">{value}</div><small>{detail}</small></article>; }
function StartupRow({ startup, score, onOpen }: { startup: Startup; score: number; onOpen: () => void }) { return <button className="startup-row" onClick={onOpen}><Mark name={startup.company_name}/><span className="row-company"><b>{startup.company_name}</b><small>{startup.industry} <i>·</i> {startup.location}</small></span><span className="row-desc">{startup.description}</span><span className={`row-score ${score >= 40 ? "score-good" : ""}`}>{score}% <small>match</small></span><Icon name="arrow" size={15}/></button>; }
function StartupCard({ startup, score, saved, onOpen, onSave }: { startup: Startup; score: number; saved: boolean; onOpen: () => void; onSave: () => void }) { return <article className="startup-card"><div className="card-topline"><Mark name={startup.company_name}/><button className={`save-button ${saved ? "is-saved" : ""}`} onClick={onSave} aria-label={saved ? "Remove saved startup" : "Save startup"}><Icon name="bookmark" size={17}/></button></div><div className="card-company"><h3>{startup.company_name}</h3><span>{startup.founder_name?.split(/[&,]/)[0] ?? "Founder information unavailable"}</span></div><p className="card-description">{startup.description}</p><div className="tag-row"><span>{startup.industry}</span><span><Icon name="location" size={12}/>{startup.location}</span>{startup.hiring_signal === true && <span className="hiring-signal" title="YC’s public listing marks this company as hiring; check the source for current openings.">YC lists hiring</span>}</div><div className="card-match"><div><b>{score}%</b><span> match</span></div><div className="match-track"><i style={{ width: `${score}%` }}/></div><button onClick={onOpen}>See why <Icon name="arrow" size={13}/></button></div></article>; }
function Empty({ title, text, action, onAction }: { title: string; text: string; action: string; onAction: () => void }) { return <div className="empty-state"><span className="empty-icon"><Icon name="search" size={20}/></span><strong>{title}</strong><p>{text}</p><Button kind="secondary" onClick={onAction}>{action} <Icon name="arrow" size={14}/></Button></div>; }

function JobCard({
  opportunity,
  match,
  saved,
  savedEntry,
  onSave,
  onDismiss,
  onStatusChange,
  onNotesChange,
}: {
  opportunity: JobOpportunity;
  match: OpportunityMatch;
  saved: boolean;
  savedEntry?: SavedJob;
  onSave: () => void;
  onDismiss?: () => void;
  onStatusChange?: (status: SavedJobStatus) => void;
  onNotesChange?: (notes: string) => void;
}) {
  const freshness = getJobFreshness(opportunity.createdAt);
  const freshnessLabel = freshness.state === "stale"
    ? `Potentially stale · ${freshness.ageDays} days old`
    : freshness.state === "aging"
      ? `Posted ${freshness.ageDays} days ago`
      : freshness.state === "recent"
        ? `Posted ${freshness.ageDays === 0 ? "today" : `${freshness.ageDays} days ago`}`
        : "Posting date unavailable";
  const dimensions: Array<[string, OpportunityMatch["dimensions"]["skills"]]> = [
    ["Skills", match.dimensions.skills],
    ["Experience", match.dimensions.experience],
    ["Projects", match.dimensions.projects],
    ["Education", match.dimensions.education],
  ];
  const modeLabels = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", unspecified: "Work mode not specified" };
  const typeLabels = { internship: "Internship", "full-time": "Full-time", "part-time": "Part-time", contract: "Contract", unspecified: "Employment type not specified" };
  return <article className="job-card">
    <header className="job-card-header">
      <div className="job-company"><Mark name={opportunity.company}/><span><b>{opportunity.company}</b><small>{opportunity.sources.map((source) => source.name).join(" · ")}</small></span></div>
      <div className={`job-match-score ${match.score === null ? "job-match-empty" : ""}`} aria-label={match.score === null ? "No profile match score available" : `${match.score} percent profile evidence match`}>{match.score === null ? "—" : `${match.score}%`}<small>profile evidence match</small></div>
    </header>
    <div className="job-card-main">
      <h2>{opportunity.title}</h2>
      <div className="job-tags"><span><Icon name="location" size={13}/>{opportunity.location}</span><span>{modeLabels[opportunity.workMode]}</span><span>{typeLabels[opportunity.employmentType]}</span><span className={`job-freshness freshness-${freshness.state}`}>{freshnessLabel}</span>{opportunity.salary && <span>{opportunity.salary}</span>}</div>
      <p className="job-description">{opportunity.description || "The source did not provide a description. Open the original listing for details."}</p>
      {opportunity.description && <details className="job-description-details"><summary>Read full listing description</summary><p>{opportunity.description}</p></details>}
    </div>
    <section className="job-intelligence" aria-label="FOUNDR opportunity match explanation">
      <div className="job-intelligence-heading"><div><span className="panel-eyebrow">FOUNDR MATCH NOTES</span><h3>Why consider this role</h3></div><small>Based on your profile and the source listing—not a hiring prediction.</small></div>
      {match.strengths.length ? <ul className="job-strengths">{match.strengths.map((strength) => <li key={strength}><Icon name="check" size={14}/>{strength}</li>)}</ul> : <p className="job-no-evidence">No exact profile overlap was found in the available listing text. That is not evidence that you are unqualified.</p>}
      {match.jobSkills.length > 0 && <div className="job-skill-notes"><span><b>Skills named in listing:</b> {match.jobSkills.join(", ")}</span>{match.missingSkills.length > 0 && <span className="job-skill-gaps"><b>Not found in your profile:</b> {match.missingSkills.join(", ")} <small>These may not all be hard requirements.</small></span>}</div>}
      <div className="job-score-breakdown">
        <div className="job-score-caption">Weighted evidence score · {match.coverage}% of scoring dimensions available</div>
        {dimensions.map(([label, dimension]) => <div className="job-score-row" key={label}><span>{label}</span><div><i style={{ width: `${dimension.score ?? 0}%` }}/></div><b>{dimension.score === null ? "Not scored" : `${dimension.score}%`}</b></div>)}
      </div>
      {match.concerns.length > 0 && <ul className="job-concerns">{match.concerns.map((concern) => <li key={concern}>{concern}</li>)}</ul>}
      <p className="job-recommendation"><b>Suggested next step:</b> {match.recommendedAction}</p>
    </section>
    {savedEntry && <section className="saved-job-management">
      <label><span>Application status <small>Manual tracking</small></span><select className={`status-select status-${savedEntry.status.toLowerCase()}`} value={savedEntry.status} onChange={(event) => onStatusChange?.(event.target.value as SavedJobStatus)} aria-label={`Application status for ${opportunity.title}`}>{jobStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
      <label className="saved-job-notes"><span>Notes</span><textarea value={savedEntry.notes} onChange={(event) => onNotesChange?.(event.target.value)} placeholder="Add an application note or follow-up reminder..."/></label>
      <small>Saved {new Date(savedEntry.savedAt).toLocaleDateString()} · Last updated {new Date(savedEntry.lastInteractionAt).toLocaleDateString()}</small>
    </section>}
    <footer className="job-card-actions">
      <a className="button button-primary" href={opportunity.listingUrl} target="_blank" rel="noreferrer">View listing / apply <Icon name="external" size={14}/></a>
      <Button kind={saved ? "secondary" : "outline"} onClick={onSave}><Icon name="bookmark" size={14}/>{saved ? "Remove saved" : "Save opportunity"}</Button>
      {onDismiss && <Button kind="ghost" onClick={onDismiss}>Not for me</Button>}
      <div className="job-source-links">{opportunity.sources.map((source) => <a key={`${source.name}:${source.url}`} href={source.url} target="_blank" rel="noreferrer">Source: {source.name} <Icon name="external" size={11}/></a>)}</div>
    </footer>
  </article>;
}

function StartupDetail({ startup, profile, score, saved, onClose, onSave, onDraft }: { startup: Startup; profile: Profile; score: ReturnType<typeof scoreStartup>; saved: boolean; onClose: () => void; onSave: () => void; onDraft: (founder?: FounderEvidence) => void }) {
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><section className="detail-modal"><header className="detail-header"><button className="close-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></header><div className="detail-body"><div className="detail-company-top"><Mark name={startup.company_name}/><div><span className="section-kicker">FOUNDER PROFILE</span><h2>{startup.founder_name ?? "Founder information unavailable"}</h2><p>{startup.company_name} <span>·</span> Founder</p></div><span className={`detail-score ${score.score > 0 ? "" : "detail-score-empty"}`}>{score.score > 0 ? `${score.score}%` : "—"}<small>match</small></span></div><div className="detail-actions"><Button onClick={onDraft}><Icon name="mail" size={16}/> Generate email</Button><Button kind="outline" onClick={onSave}><Icon name="bookmark" size={15}/>{saved ? "Saved" : "Save founder"}</Button></div><div className="detail-section"><div className="detail-section-title"><h3>About {startup.company_name}</h3><a href={startup.website} target="_blank" rel="noreferrer">Company website <Icon name="external" size={13}/></a></div><p>{startup.description}</p><div className="detail-tags"><span>{startup.industry}</span><span><Icon name="location" size={13}/>{startup.location}</span><span>{startup.funding_stage ?? "Funding stage unknown"}</span>{startup.hiring_signal === true && <span className="hiring-signal" title="YC’s public listing marks this company as hiring; this does not guarantee an open role.">YC lists hiring</span>}</div>{startup.hiring_signal === true && <small className="hiring-disclaimer">Signal from the YC listing, not a verified open role. Check the cited source before contacting the team.</small>}</div><div className="detail-section match-breakdown"><div className="detail-section-title"><h3>Why this match</h3><span className="score-method">Explainable score · 100 points</span></div><div className="score-bars">{([["Skills",35,score.points.skills], ["Industry interests",25,score.points.industry], ["Experience",20,score.points.experience], ["Location",10,score.points.location], ["Career interests",10,score.points.career]] as const).map(([label, weight, points]) => <div className="score-bar-row" key={label}><span>{label}</span><div><i style={{ width: `${points / weight * 100}%` }}/></div><b>{points}/{weight} pts</b></div>)}</div><ul className="why-list">{score.reasons.map((reason) => <li key={reason}><Icon name={reason.startsWith("Your") || reason.startsWith(startup.industry) || reason.startsWith(startup.location) ? "check" : "spark"} size={14}/>{reason}</li>)}</ul></div><div className="detail-section"><div className="detail-section-title"><h3>Contact & links</h3><span className={`verified-tag ${startup.verification_status === "Needs review" ? "needs-review" : ""}`}><i/> {startup.verification_status}</span></div><div className="contact-grid"><a href={startup.website} target="_blank" rel="noreferrer"><Icon name="external" size={15}/><span><small>Website</small>{(() => { try { return new URL(startup.website).hostname.replace("www.", ""); } catch { return "Website unavailable"; } })()}</span></a>{startup.careers_url ? <a href={startup.careers_url} target="_blank" rel="noreferrer"><Icon name="external" size={15}/><span><small>Careers</small>Open roles</span></a> : <div className="contact-unknown"><Icon name="mail" size={15}/><span><small>Founder contact</small>Not publicly listed</span></div>}{startup.founder_linkedin ? <a href={startup.founder_linkedin} target="_blank" rel="noreferrer"><Icon name="external" size={15}/><span><small>LinkedIn</small>Founder profile</span></a> : <div className="contact-unknown"><Icon name="user" size={15}/><span><small>LinkedIn</small>Not verified</span></div>}</div>{startup.source_url ? <a className="source-link" href={startup.source_url} target="_blank" rel="noreferrer">View source used for this listing <Icon name="external" size={12}/><span>· {startup.verification_status}</span></a> : <span className="source-link">No source URL provided · Needs review</span>}</div>{startup.discovery && <div className="detail-section"><div className="detail-section-title"><h3>Discovery evidence</h3><span className="score-method">Matched: {startup.discovery.matchTerms.join(", ") || "profile terms"}</span></div><p>Found via {startup.discovery.source} on {new Date(startup.discovery.discoveredAt).toLocaleString()}. Website crawl: {startup.discovery.crawlStatus.replaceAll("_", " ")}.</p>{startup.discovery.founders.length > 0 ? <div className="founder-evidence-list">{[...startup.discovery.founders].sort((a, b) => (scoreFounder(profile, b).score ?? -1) - (scoreFounder(profile, a).score ?? -1)).map((founder) => { const person = scoreFounder(profile, founder); return <article className="founder-evidence-card" key={`${founder.name}-${founder.sourceUrl}`}><div className="founder-evidence-heading"><div><h4>{founder.name}</h4><span>{founder.role} · {founder.confidence} confidence · source checked {new Date(founder.discoveredAt).toLocaleString()}</span></div><b>{person.score === null ? founder.bio?.trim() ? "No term overlap" : "No public bio" : `${person.matchedTermCount}/${person.profileTermCount} terms`}</b></div><p>{founder.bio || "No public biography was available in the source profile."}</p><ul>{person.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul><a className="source-link" href={founder.sourceUrl} target="_blank" rel="noreferrer">Source: {founder.sourceUrl} <Icon name="external" size={12}/></a><div className="founder-evidence-actions"><Button kind="secondary" onClick={() => onDraft(founder)}>Draft to {founder.name.split(/\s+/)[0]}</Button></div></article>; })}</div> : <p>No founder identity was found in the accessible YC profile or robots-permitted company pages.</p>}{startup.discovery.contacts.length > 0 ? <><div className="contact-grid">{startup.discovery.contacts.map((contact) => <a key={`${contact.email}-${contact.kind}`} href={contact.sourceUrl} target="_blank" rel="noreferrer"><Icon name="mail" size={15}/><span><small>{contact.kind === "inferred" ? "Inferred · never verified" : "Published on source page · not verified as founder contact"} · {contact.confidence} confidence</small>{contact.email}<br/>{contact.status.replaceAll("_", " ")} · {contact.mxStatus}<br/><small>Found {new Date(contact.discoveredAt).toLocaleString()}{contact.evidence ? ` · ${contact.evidence}` : ""}</small></span></a>)}</div>{startup.discovery.contacts.flatMap((contact) => (contact.sourceUrls ?? []).slice(1).map((url) => <a className="source-link" key={`${contact.email}-${url}`} href={url} target="_blank" rel="noreferrer">Additional pattern evidence source <Icon name="external" size={12}/></a>))}</> : <p>No public email was found. A pattern is only inferred when multiple public addresses on the same domain support it.</p>}{startup.discovery.sourceUrls.map((url) => <a className="source-link" key={url} href={url} target="_blank" rel="noreferrer">Evidence source <Icon name="external" size={12}/></a>)}</div>}</div></section></div>;
}

function ComposeModal({ draft, startup, aiStatus, testSending, onClose, onChange, onGenerate, onSave, onCopy, onSendTest }: { draft: Draft; startup: Startup; aiStatus: string; testSending: boolean; onClose: () => void; onChange: (field: "subject" | "body", value: string) => void; onGenerate: () => void; onSave: () => void; onCopy: () => void; onSendTest: () => void }) {
  const publicContact = startup.discovery?.contacts[0];
  const contactNote = startup.founder_email ? `Listed address — not independently verified or linked to ${draft.founderName ?? "this founder"}: ${startup.founder_email}` : publicContact ? `${publicContact.kind === "inferred" ? "Inferred, low confidence" : "Publicly disclosed"} company contact, not confirmed for ${draft.founderName ?? "this founder"}: ${publicContact.email} · deliverability unknown` : "No founder-specific address verified. FOUNDR never sends this draft to founder contacts.";
  return <div className="modal-backdrop compose-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><section className="compose-modal"><header className="compose-header"><div><span className="section-kicker">YOUR FIRST INTRODUCTION</span><h2>Write to {draft.founderName ?? startup.founder_name?.split(/[&,]/)[0] ?? "the founder"}</h2><p>{startup.company_name} · Your draft stays yours to edit.</p></div><button className="close-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></header><div className="compose-recipient"><span>TO</span><b>{draft.founderName ?? startup.founder_name ?? "Founder contact unknown"}</b><small>{contactNote}</small></div><div className="compose-fields"><Field label="Subject" value={draft.subject} onChange={(v) => onChange("subject",v)}/><Field label="Message" value={draft.body} onChange={(v) => onChange("body",v)} multiline/></div><div className="compose-context"><Icon name="spark" size={15}/><span><b>Based on real context</b><small>Uses the details in your profile and this company listing. Review every line before you send.</small></span></div><div className="ai-feedback" aria-live="polite">{aiStatus && <><Icon name={aiStatus.includes("Generated") ? "check" : "spark"} size={14}/>{aiStatus}</>}</div><footer className="compose-footer"><Button kind="outline" onClick={onGenerate}><Icon name="spark" size={15}/> Regenerate</Button><div><Button kind="ghost" onClick={onCopy}><Icon name="mail" size={15}/> Copy</Button><Button kind="secondary" onClick={onSave}>Save draft</Button><Button onClick={onSendTest} disabled={testSending}>{testSending ? "Sending…" : "Send test to me"}</Button></div></footer><p className="send-disclaimer"><Icon name="check" size={13}/> Test sends are limited to your profile email and the server-configured test inbox. FOUNDR does not use founder contact fields as recipients.</p></section></div>;
}
