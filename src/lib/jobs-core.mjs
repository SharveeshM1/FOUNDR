const SOURCE_HOSTS = {
  Remotive: new Set(["remotive.com", "www.remotive.com"]),
  Arbeitnow: new Set(["arbeitnow.com", "www.arbeitnow.com", "arbeitnow.co.uk", "www.arbeitnow.co.uk"]),
};
const MAX_DESCRIPTION_LENGTH = 6000;

const SKILLS = [
  { name: "Python", aliases: ["python"] },
  { name: "JavaScript", aliases: ["javascript", "js", "ecmascript"] },
  { name: "TypeScript", aliases: ["typescript", "ts"] },
  { name: "Java", aliases: ["java"] },
  { name: "C++", aliases: ["c++"] },
  { name: "C#", aliases: ["c#"] },
  { name: "Go", aliases: ["golang", "go language"] },
  { name: "Rust", aliases: ["rust"] },
  { name: "React", aliases: ["react", "react.js"] },
  { name: "Next.js", aliases: ["next.js", "nextjs"] },
  { name: "Node.js", aliases: ["node.js", "nodejs"] },
  { name: "FastAPI", aliases: ["fastapi"] },
  { name: "Django", aliases: ["django"] },
  { name: "Flask", aliases: ["flask"] },
  { name: "PostgreSQL", aliases: ["postgresql", "postgres"] },
  { name: "SQL", aliases: ["sql"] },
  { name: "MongoDB", aliases: ["mongodb"] },
  { name: "Redis", aliases: ["redis"] },
  { name: "AWS", aliases: ["aws", "amazon web services"] },
  { name: "Azure", aliases: ["azure"] },
  { name: "Google Cloud", aliases: ["google cloud", "gcp"] },
  { name: "Docker", aliases: ["docker"] },
  { name: "Kubernetes", aliases: ["kubernetes", "k8s"] },
  { name: "Machine Learning", aliases: ["machine learning", "ml"] },
  { name: "Artificial Intelligence", aliases: ["artificial intelligence", "ai"] },
  { name: "LLMs", aliases: ["large language models", "llm", "llms"] },
  { name: "PyTorch", aliases: ["pytorch"] },
  { name: "TensorFlow", aliases: ["tensorflow"] },
  { name: "NLP", aliases: ["natural language processing", "nlp"] },
  { name: "Computer Vision", aliases: ["computer vision"] },
  { name: "Data Analysis", aliases: ["data analysis", "data analytics"] },
  { name: "REST APIs", aliases: ["rest api", "rest apis", "restful api", "restful apis"] },
  { name: "Git", aliases: ["git", "github"] },
  { name: "Linux", aliases: ["linux"] },
];

const STOP_WORDS = new Set([
  "about", "able", "across", "also", "and", "any", "are", "around", "as", "at", "based", "be",
  "been", "before", "being", "both", "build", "building", "business", "can", "candidate", "company",
  "data", "day", "deliver", "develop", "developer", "development", "does", "during", "each", "early",
  "engineering", "engineer", "ensure", "etc", "experience", "for", "from", "full", "get", "good",
  "have", "help", "including", "intern", "internship", "into", "is", "job", "join", "just", "looking",
  "make", "more", "most", "must", "new", "not", "offering", "our", "over", "position", "provide",
  "role", "see", "should", "skill", "skills", "software", "some", "such", "team", "that", "the",
  "their", "there", "these", "this", "through", "time", "to", "under", "use", "using", "various",
  "we", "well", "what", "when", "where", "which", "who", "will", "with", "work", "working", "you",
  "your",
]);

const EDUCATION_TERMS = [
  { name: "Bachelor's degree", aliases: ["bachelor", "bachelors", "bachelor's", "b.s.", "bsc", "b.tech", "b.e."] },
  { name: "Master's degree", aliases: ["master", "masters", "master's", "m.s.", "msc", "m.tech", "m.e."] },
  { name: "PhD", aliases: ["phd", "ph.d.", "doctorate"] },
  { name: "Computer science", aliases: ["computer science", "computing"] },
  { name: "Data science", aliases: ["data science"] },
  { name: "Mathematics", aliases: ["mathematics"] },
  { name: "Statistics", aliases: ["statistics"] },
  { name: "Engineering", aliases: ["engineering"] },
];

function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .replace(/[.]+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(text, phrase) {
  const haystack = normalizeText(text);
  const needle = normalizeText(phrase);
  return Boolean(needle) && ` ${haystack} `.includes(` ${needle} `);
}

function safeSourceUrl(value, sourceName) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !SOURCE_HOSTS[sourceName]?.has(url.hostname.toLowerCase())) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function isValidJobOpportunity(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const job = value;
  const workModes = ["remote", "hybrid", "onsite", "unspecified"];
  const employmentTypes = ["internship", "full-time", "part-time", "contract", "unspecified"];
  const validDate = (date) => date === null || (typeof date === "string" && !Number.isNaN(Date.parse(date)));
  const validListingUrl = safeSourceUrl(job.listingUrl, "Remotive") ?? safeSourceUrl(job.listingUrl, "Arbeitnow");
  if (
    typeof job.id !== "string" || !job.id.trim() ||
    job.id.length > 250 ||
    typeof job.title !== "string" || !job.title.trim() || job.title.length > 240 ||
    typeof job.company !== "string" || !job.company.trim() || job.company.length > 160 ||
    typeof job.location !== "string" || job.location.length > 160 ||
    typeof job.description !== "string" || job.description.length > MAX_DESCRIPTION_LENGTH ||
    !validListingUrl ||
    !validDate(job.createdAt) ||
    !employmentTypes.includes(job.employmentType) ||
    !workModes.includes(job.workMode) ||
    !Array.isArray(job.tags) || job.tags.length > 20 || !job.tags.every((tag) => typeof tag === "string" && tag.length <= 120) ||
    !(job.salary === null || (typeof job.salary === "string" && job.salary.length <= 120)) ||
    !Array.isArray(job.sources) || job.sources.length === 0 || job.sources.length > 2 ||
    !job.sources.every((source) =>
      source && typeof source === "object" &&
      (source.name === "Remotive" || source.name === "Arbeitnow") &&
      safeSourceUrl(source.url, source.name) !== null,
    )
  ) return false;
  return true;
}

export function isSavedJob(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const saved = value;
  return isValidJobOpportunity(saved.opportunity) &&
    ["Shortlisted", "Applied", "Contacted", "Interviewing", "Rejected", "Archived"].includes(saved.status) &&
    typeof saved.savedAt === "string" && !Number.isNaN(Date.parse(saved.savedAt)) &&
    typeof saved.lastInteractionAt === "string" && !Number.isNaN(Date.parse(saved.lastInteractionAt)) &&
    typeof saved.notes === "string";
}

function decodeHtmlEntities(value) {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => {
      const point = Number(code);
      return point <= 0x10ffff ? String.fromCodePoint(point) : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => {
      const point = parseInt(code, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : " ";
    });
}

export function htmlToText(value) {
  if (typeof value !== "string") return "";
  const decoded = decodeHtmlEntities(decodeHtmlEntities(value));
  return decoded
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6]|section|tr)>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DESCRIPTION_LENGTH);
}

function parseDate(value, seconds = false) {
  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = new Date(seconds ? value * 1000 : value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function normalizeWorkMode(value, remote) {
  const text = `${value ?? ""}`.toLowerCase();
  if (remote === true || /\bremote\b/.test(text)) return "remote";
  if (/\bhybrid\b/.test(text)) return "hybrid";
  if (/\bon[\s-]?site\b|\bin[\s-]office\b|\boffice[\s-]based\b/.test(text)) return "onsite";
  return "unspecified";
}

function normalizeEmploymentType(values, title) {
  const text = `${Array.isArray(values) ? values.join(" ") : values ?? ""} ${title ?? ""}`.toLowerCase().replaceAll("_", " ");
  if (/\bintern(ship)?\b|\bpraktikum\b|\bwerkstudent\b/.test(text)) return "internship";
  if (/\bpart[\s-]?time\b/.test(text)) return "part-time";
  if (/\bcontract(or)?\b|\bfreelance\b|\btemporary\b/.test(text)) return "contract";
  if (/\bfull[\s-]?time\b|\bpermanent\b/.test(text)) return "full-time";
  return "unspecified";
}

export function isRelevantRoleTitle(title) {
  if (typeof title !== "string") return false;
  return /\b(ai|artificial intelligence|machine learning|ml|software|backend|back-end|full[\s-]?stack|front[\s-]?end|developer|programmer|data engineer|data scientist|applied scientist|research engineer|devops|platform engineer|site reliability|cloud engineer|security engineer|sde|nlp|computer vision)\b/i.test(title);
}

function normalizeJob({
  id,
  title,
  company,
  location,
  description,
  url,
  sourceName,
  createdAt,
  createdAtSeconds = false,
  jobTypes,
  workMode,
  remote,
  tags,
  salary,
}) {
  if (typeof id !== "string" || !id.trim() || typeof title !== "string" || !title.trim() ||
      typeof company !== "string" || !company.trim() || !isRelevantRoleTitle(title)) return null;
  if (id.trim().length > 240) return null;
  const listingUrl = safeSourceUrl(url, sourceName);
  if (!listingUrl) return null;
  const cleanDescription = htmlToText(description);
  return {
    id: `${sourceName.toLowerCase()}-${id.trim()}`,
    title: title.trim().slice(0, 240),
    company: company.trim().slice(0, 160),
    location: typeof location === "string" && location.trim() ? location.trim().slice(0, 160) : "Location not specified",
    description: cleanDescription,
    listingUrl,
    sources: [{ name: sourceName, url: listingUrl }],
    createdAt: parseDate(createdAt, createdAtSeconds),
    employmentType: normalizeEmploymentType(jobTypes, title),
    workMode: normalizeWorkMode(workMode, remote),
    tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === "string").map((tag) => tag.trim().slice(0, 120)).filter(Boolean).slice(0, 20) : [],
    salary: typeof salary === "string" && salary.trim() ? salary.trim().slice(0, 120) : null,
  };
}

export function normalizeRemotiveJobs(payload) {
  if (!payload || !Array.isArray(payload.jobs)) return [];
  return payload.jobs.flatMap((job) => {
    if (!job || typeof job !== "object") return [];
    const normalized = normalizeJob({
      id: typeof job.id === "number" || typeof job.id === "string" ? String(job.id) : "",
      title: job.title,
      company: job.company_name,
      location: job.candidate_required_location,
      description: job.description,
      url: job.url,
      sourceName: "Remotive",
      createdAt: job.publication_date,
      jobTypes: job.job_type,
      workMode: "remote",
      remote: true,
      tags: [job.category, job.job_type].filter((tag) => typeof tag === "string"),
      salary: job.salary,
    });
    return normalized ? [normalized] : [];
  });
}

export function normalizeArbeitnowJobs(payload) {
  if (!payload || !Array.isArray(payload.data)) return [];
  return payload.data.flatMap((job) => {
    if (!job || typeof job !== "object") return [];
    const normalized = normalizeJob({
      id: typeof job.slug === "string" ? job.slug : "",
      title: job.title,
      company: job.company_name,
      location: job.location,
      description: job.description,
      url: job.url,
      sourceName: "Arbeitnow",
      createdAt: job.created_at,
      createdAtSeconds: true,
      jobTypes: job.job_types,
      workMode: job.description,
      remote: job.remote === true,
      tags: job.tags,
    });
    return normalized ? [normalized] : [];
  });
}

function dedupeKey(job) {
  return [job.company, job.title, job.location].map(normalizeText).join("|");
}

export function deduplicateJobs(jobs) {
  const byKey = new Map();
  for (const job of jobs) {
    const key = dedupeKey(job);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...job, sources: [...job.sources] });
      continue;
    }
    const sourceKeys = new Set(existing.sources.map((source) => `${source.name}:${source.url}`));
    for (const source of job.sources) {
      const sourceKey = `${source.name}:${source.url}`;
      if (!sourceKeys.has(sourceKey)) {
        existing.sources.push(source);
        sourceKeys.add(sourceKey);
      }
    }
    if (job.createdAt && (!existing.createdAt || job.createdAt > existing.createdAt)) existing.createdAt = job.createdAt;
    if (!existing.description && job.description) existing.description = job.description;
    if (!existing.salary && job.salary) existing.salary = job.salary;
    existing.tags = [...new Set([...existing.tags, ...job.tags])];
  }
  return [...byKey.values()];
}

function extractSkills(value, skillList = false) {
  const skills = SKILLS.filter((skill) => skill.aliases.some((alias) => containsPhrase(value, alias))).map((skill) => skill.name);
  if (skillList && String(value ?? "").split(/[,;\n|]/).some((term) => normalizeText(term) === "go")) skills.push("Go");
  return [...new Set(skills)];
}

function extractKeywords(value) {
  return [...new Set(normalizeText(value).split(" ").filter((word) => word.length >= 4 && !STOP_WORDS.has(word)))].slice(0, 50);
}

function overlap(profileText, jobText) {
  const terms = extractKeywords(profileText);
  const jobTerms = new Set(extractKeywords(jobText));
  const matched = terms.filter((term) => jobTerms.has(term));
  return { score: terms.length ? Math.round((matched.length / terms.length) * 100) : null, matched, terms };
}

function category(score, matched, terms = []) {
  return { score, matched: [...new Set(matched)].slice(0, 8), terms: [...new Set(terms)].slice(0, 12) };
}

function educationRequirements(description) {
  const relevantSentences = description
    .split(/[.!?\n]+/)
    .filter((sentence) =>
      /\b(required|requirement|must have|preferred|qualification|degree|bachelor|master|ph\.?d|doctorate|graduate)\b/i.test(sentence) &&
      /\b(degree|bachelor|master|ph\.?d|doctorate|graduate|university|computer science|data science|mathematics|statistics|engineering)\b/i.test(sentence),
    )
    .join(" ");
  return EDUCATION_TERMS.filter((term) => term.aliases.some((alias) => containsPhrase(relevantSentences, alias))).map((term) => term.name);
}

export function getJobFreshness(createdAt, now = new Date().toISOString()) {
  if (!createdAt) return { state: "unknown", ageDays: null };
  const postedTime = new Date(createdAt).getTime();
  const currentTime = new Date(now).getTime();
  if (Number.isNaN(postedTime) || Number.isNaN(currentTime)) return { state: "unknown", ageDays: null };
  const ageDays = Math.max(0, Math.floor((currentTime - postedTime) / 86400000));
  return { state: ageDays > 30 ? "stale" : ageDays > 14 ? "aging" : "recent", ageDays };
}

export function matchOpportunity(profile, job, now = new Date().toISOString()) {
  const listingText = `${job.title} ${job.tags.join(" ")} ${job.description}`;
  const profileSkillText = typeof profile.skills === "string" ? profile.skills : "";
  const jobSkills = extractSkills(listingText);
  const candidateSkills = extractSkills(profileSkillText, true);
  const candidateEvidenceSkills = new Set([
    ...candidateSkills,
    ...extractSkills(`${profile.experience ?? ""} ${profile.projects ?? ""} ${profile.education ?? ""}`),
  ]);
  const matchedSkills = jobSkills.filter((skill) => candidateSkills.includes(skill));
  const missingSkills = jobSkills.filter((skill) => !candidateEvidenceSkills.has(skill));
  const experienceOverlap = overlap(profile.experience ?? "", listingText);
  const projectOverlap = overlap(profile.projects ?? "", listingText);
  const dimensions = {
    skills: profileSkillText.trim() && jobSkills.length
      ? category(Math.round((matchedSkills.length / jobSkills.length) * 100), matchedSkills, jobSkills)
      : category(null, [], jobSkills),
    experience: typeof profile.experience === "string" && profile.experience.trim()
      ? category(experienceOverlap.score, experienceOverlap.matched)
      : category(null, []),
    projects: typeof profile.projects === "string" && profile.projects.trim()
      ? category(projectOverlap.score, projectOverlap.matched)
      : category(null, []),
    education: category(null, []),
  };
  const requiredEducation = educationRequirements(job.description);
  if (requiredEducation.length && typeof profile.education === "string" && profile.education.trim()) {
    const matchedEducation = requiredEducation.filter((term) =>
      EDUCATION_TERMS.find((item) => item.name === term)?.aliases.some((alias) => containsPhrase(profile.education, alias)),
    );
    dimensions.education = category(
      Math.round((matchedEducation.length / requiredEducation.length) * 100),
      matchedEducation,
      requiredEducation,
    );
  } else if (requiredEducation.length) {
    dimensions.education = category(null, [], requiredEducation);
  }

  const weights = { skills: 45, experience: 25, projects: 20, education: 10 };
  const available = Object.entries(dimensions).filter(([, value]) => value.score !== null);
  const availableWeight = available.reduce((sum, [name]) => sum + weights[name], 0);
  const score = availableWeight
    ? Math.round(available.reduce((sum, [name, value]) => sum + value.score * weights[name], 0) / availableWeight)
    : null;
  const freshness = getJobFreshness(job.createdAt, now);
  const strengths = [];
  if (matchedSkills.length) strengths.push(`Profile skills match listing terms: ${matchedSkills.join(", ")}`);
  if (dimensions.experience.matched.length) strengths.push(`Experience overlaps on: ${dimensions.experience.matched.join(", ")}`);
  if (dimensions.projects.matched.length) strengths.push(`Project details overlap on: ${dimensions.projects.matched.join(", ")}`);
  if (dimensions.education.matched.length) strengths.push(`Education matches a stated listing term: ${dimensions.education.matched.join(", ")}`);
  const concerns = [];
  if (missingSkills.length) concerns.push("Some skills named in the listing are not present in your profile; these may not all be hard requirements.");
  if (requiredEducation.length && !profile.education?.trim()) concerns.push("Education is mentioned in a requirement sentence, but your education details are missing.");
  if (freshness.state === "stale") concerns.push("This posting is over 30 days old; confirm it is still open on the original listing.");
  else if (freshness.state === "aging") concerns.push("This posting is over 14 days old; verify availability before applying.");
  else if (freshness.state === "unknown") concerns.push("The source did not provide a posting date; verify availability on the original listing.");
  const recommendedAction = score === null
    ? "Add skills, experience, projects, or education to your profile to see an evidence-based match."
    : freshness.state === "stale"
      ? "Confirm the role is still open on the source before spending time on an application."
      : score >= 65
        ? "Review the full requirements and eligibility on the source, then apply if the role fits your goals."
        : "Compare the full requirements with your experience and highlight any adjacent skills before applying.";
  return {
    score,
    coverage: availableWeight,
    dimensions,
    jobSkills,
    matchedSkills,
    missingSkills,
    strengths,
    concerns,
    freshness,
    recommendedAction,
  };
}
