const SOURCE_HOSTS = {
  Remotive: new Set(["remotive.com", "www.remotive.com"]),
  Arbeitnow: new Set(["arbeitnow.com", "www.arbeitnow.com", "arbeitnow.co.uk", "www.arbeitnow.co.uk"]),
};
const MAX_DESCRIPTION_LENGTH = 6000;
const SAVED_JOB_STATUSES = ["Shortlisted", "Drafted", "Applied", "Contacted", "Replied", "Interviewing", "Offer", "Rejected", "Archived"];
const ADJACENT_SKILLS = {
  JavaScript: ["TypeScript"],
  SQL: ["PostgreSQL"],
  React: ["Next.js"],
  "Machine Learning": ["PyTorch", "TensorFlow"],
};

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

function validPublicHttpsUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      url.hostname !== "localhost" && !url.hostname.endsWith(".local") &&
      !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) && !url.hostname.includes(":");
  } catch {
    return false;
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
  const validOptionalDate = (date) => date === undefined || date === null || (typeof date === "string" && !Number.isNaN(Date.parse(date)));
  const interactions = saved.interactions ?? [];
  const contacts = saved.contacts ?? [];
  return isValidJobOpportunity(saved.opportunity) &&
    SAVED_JOB_STATUSES.includes(saved.status) &&
    typeof saved.savedAt === "string" && !Number.isNaN(Date.parse(saved.savedAt)) &&
    typeof saved.lastInteractionAt === "string" && !Number.isNaN(Date.parse(saved.lastInteractionAt)) &&
    typeof saved.notes === "string" && saved.notes.length <= 5000 &&
    validOptionalDate(saved.appliedAt) && validOptionalDate(saved.followUpAt) &&
    Array.isArray(interactions) && interactions.length <= 200 &&
    interactions.every((event) =>
      event && typeof event === "object" &&
      typeof event.id === "string" && event.id.length <= 240 &&
      ["saved", "status_changed", "note_updated", "date_updated", "draft_created", "contact_added"].includes(event.type) &&
      typeof event.at === "string" && !Number.isNaN(Date.parse(event.at)) &&
      typeof event.detail === "string" && event.detail.length <= 500 &&
      (event.status === undefined || SAVED_JOB_STATUSES.includes(event.status)),
    ) &&
    Array.isArray(contacts) && contacts.length <= 20 &&
    contacts.every((contact) =>
      contact && typeof contact === "object" &&
      typeof contact.id === "string" && contact.id.length <= 240 &&
      typeof contact.name === "string" && contact.name.trim().length > 0 && contact.name.length <= 120 &&
      typeof contact.title === "string" && contact.title.trim().length > 0 && contact.title.length <= 160 &&
      validPublicHttpsUrl(contact.profileUrl) && validPublicHttpsUrl(contact.sourceUrl) &&
      typeof contact.addedAt === "string" && !Number.isNaN(Date.parse(contact.addedAt)) &&
      contact.verificationStatus === "user-supplied",
    );
}

export function normalizeSavedJob(value) {
  if (!isSavedJob(value)) return null;
  return {
    ...value,
    appliedAt: value.appliedAt ?? null,
    followUpAt: value.followUpAt ?? null,
    interactions: value.interactions ?? [],
    contacts: value.contacts ?? [],
  };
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

export function findSkillMentions(value, skillList = false) {
  if (typeof value !== "string") return [];
  const mentions = SKILLS.flatMap((skill) => {
    const matches = skill.aliases.flatMap((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = new RegExp(`(^|[^a-z0-9])(${escaped})(?=$|[^a-z0-9])`, "i").exec(value);
      return match ? [{ name: skill.name, alias, index: match.index + match[1].length, length: match[2].length }] : [];
    });
    const first = matches.sort((a, b) => a.index - b.index)[0];
    return first ? [first] : [];
  });
  if (skillList) {
    const goMatch = /(^|[,;\n|]\s*)(go)(?=\s*[,;\n|]|$)/i.exec(value);
    if (goMatch && !mentions.some((mention) => mention.name === "Go")) {
      mentions.push({ name: "Go", alias: "go", index: goMatch.index + goMatch[1].length, length: 2 });
    }
  }
  return mentions.sort((a, b) => a.index - b.index || a.name.localeCompare(b.name));
}

function extractSkills(value, skillList = false) {
  return [...new Set(findSkillMentions(String(value ?? ""), skillList).map((mention) => mention.name))];
}

export function extractJobRequirements(job) {
  const text = `${job.title} ${job.tags.join(" ")} ${job.description}`;
  const sentences = job.description.split(/(?<=[.!?])\s+|\n+/).map((sentence) => sentence.trim()).filter(Boolean);
  const skills = [...new Set([...extractSkills(text), ...extractSkills(job.tags.join(", "), true)])];
  return skills.map((skill) => {
    const evidenceCandidates = sentences.filter((sentence) => containsPhrase(sentence, skill));
    if (!evidenceCandidates.length) {
      evidenceCandidates.push(...[job.title, ...job.tags].filter((item) => containsPhrase(item, skill)));
    }
    const isRequired = (sentence) =>
      !/\bnot\s+(?:strictly\s+)?required\b/i.test(sentence) &&
      /\b(required|must have|must|required to|minimum qualification)\b/i.test(sentence);
    const isPreferred = (sentence) => /\b(preferred|nice to have|bonus|advantage|desirable)\b/i.test(sentence);
    const evidence = evidenceCandidates.find(isRequired) ?? evidenceCandidates.find(isPreferred) ?? evidenceCandidates[0] ?? skill;
    const required = isRequired(evidence);
    const preferred = isPreferred(evidence);
    return {
      skill,
      priority: required ? "required" : preferred ? "preferred" : "mentioned",
      evidence: evidence.slice(0, 360),
    };
  });
}

export function analyzeOpportunity(job) {
  const description = job.description.trim();
  const sentences = description.split(/(?<=[.!?])\s+|\n+/).map((sentence) => sentence.trim()).filter(Boolean);
  const responsibilities = sentences.filter((sentence) =>
    /\b(responsibilit|you will|you'll|build|design|develop|maintain|implement|deliver|collaborate|work with|lead|own|create|support)\b/i.test(sentence),
  ).slice(0, 8);
  const requiredQualifications = sentences.filter((sentence) =>
    /\b(required|must have|minimum qualification|requirements|you should have)\b/i.test(sentence),
  ).slice(0, 8);
  const preferredQualifications = sentences.filter((sentence) =>
    /\b(preferred|nice to have|bonus|advantage|desirable)\b/i.test(sentence),
  ).slice(0, 8);
  const requirements = extractJobRequirements(job);
  return {
    sourceUrl: job.listingUrl,
    publishedAt: job.createdAt,
    roleSummary: sentences.find((sentence) => sentence.length >= 30)?.slice(0, 360) ?? description.slice(0, 360),
    responsibilities,
    requiredQualifications,
    preferredQualifications,
    requirements,
    companyOverview: null,
    companyOverviewNotice: "The current listing sources do not provide a verified company overview for this role.",
    interviewPreparation: requirements.slice(0, 5).map(({ skill }) =>
      `Review ${skill} and prepare a specific example of how you used it. This is a preparation suggestion based on the listing, not an interview prediction.`,
    ),
  };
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

export function matchOpportunity(profile, job, now = new Date().toISOString(), resumeEvidence = []) {
  const listingText = `${job.title} ${job.tags.join(" ")} ${job.description}`;
  const profileSkillText = typeof profile.skills === "string" ? profile.skills : "";
  const jobSkills = extractSkills(listingText);
  const requirements = extractJobRequirements(job);
  const candidateSkills = extractSkills(profileSkillText, true);
  const acceptedEvidence = Array.isArray(resumeEvidence)
    ? resumeEvidence.filter((item) => item?.status === "accepted" && typeof item.value === "string")
    : [];
  const acceptedEvidenceSkills = acceptedEvidence.flatMap((item) => findSkillMentions(item.value, item.field === "skills").map((mention) => mention.name));
  const candidateEvidenceSkills = new Set([
    ...candidateSkills,
    ...extractSkills(`${profile.experience ?? ""} ${profile.projects ?? ""} ${profile.education ?? ""}`),
    ...acceptedEvidenceSkills,
  ]);
  const hasCandidateEvidence = ["skills", "experience", "projects", "education"].some((field) =>
    typeof profile[field] === "string" && profile[field].trim().length > 0,
  ) || acceptedEvidence.length > 0;
  const matchedSkills = jobSkills.filter((skill) => candidateEvidenceSkills.has(skill));
  const missingSkills = jobSkills.filter((skill) => !candidateEvidenceSkills.has(skill));
  const skillEvidence = requirements.map((requirement) => ({
    ...requirement,
    status: candidateEvidenceSkills.has(requirement.skill) ? "evidenced" : hasCandidateEvidence ? "not_evidenced" : "not_assessed",
  }));
  const transferableSkills = requirements.flatMap(({ skill }) =>
    (ADJACENT_SKILLS[skill] ?? [])
      .filter((adjacent) => candidateEvidenceSkills.has(adjacent))
      .map((relatedSkill) => ({
        requestedSkill: skill,
        relatedSkill,
        note: "Adjacent evidence only; not counted as a direct match.",
      })),
  );
  const evidenceMatches = acceptedEvidence.length
    ? acceptedEvidence
      .flatMap((item) => findSkillMentions(item.value, item.field === "skills")
        .filter((mention) => jobSkills.includes(mention.name))
        .map((mention) => ({
          skill: mention.name,
          field: item.field,
          section: item.section,
          excerpt: (item.excerpt || item.value).slice(0, 360),
        })))
      .filter((item, index, all) => all.findIndex((other) =>
        other.skill === item.skill && other.field === item.field && other.excerpt === item.excerpt,
      ) === index)
      .slice(0, 12)
    : [];
  const projectSentences = [
    profile.projects ?? "",
    ...acceptedEvidence.filter((item) => item.field === "projects" && item.kind !== "skill").map((item) => item.value),
  ].join("\n").split(/[.!?\n]+/).map((sentence) => sentence.trim()).filter(Boolean);
  const relevantProjects = projectSentences.filter((sentence) =>
    jobSkills.some((skill) => containsPhrase(sentence, skill)),
  ).slice(0, 5);
  const experienceOverlap = overlap(profile.experience ?? "", listingText);
  const projectOverlap = overlap(profile.projects ?? "", listingText);
  const dimensions = {
    skills: candidateEvidenceSkills.size > 0 && jobSkills.length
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
  if (matchedSkills.length) strengths.push(`Your profile evidence matches listing skills: ${matchedSkills.join(", ")}`);
  if (dimensions.experience.matched.length) strengths.push(`Experience overlaps on: ${dimensions.experience.matched.join(", ")}`);
  if (dimensions.projects.matched.length) strengths.push(`Project details overlap on: ${dimensions.projects.matched.join(", ")}`);
  if (dimensions.education.matched.length) strengths.push(`Education matches a stated listing term: ${dimensions.education.matched.join(", ")}`);
  const concerns = [];
  if (missingSkills.length) concerns.push(`Your profile does not currently evidence ${missingSkills.join(", ")}; this is unknown, not confirmation that you lack these skills.`);
  if (requiredEducation.length && !profile.education?.trim()) concerns.push("Education is mentioned in a requirement sentence, but your education details are missing.");
  if (freshness.state === "stale") concerns.push("This posting is over 30 days old; confirm it is still open on the original listing.");
  else if (freshness.state === "aging") concerns.push("This posting is over 14 days old; verify availability before applying.");
  else if (freshness.state === "unknown") concerns.push("The source did not provide a posting date; verify availability on the original listing.");
  const recommendedAction = score === null
    ? "Add skills, experience, projects, or education to your profile to see an evidence-based match."
    : freshness.state === "stale"
      ? "Confirm the role is still open on the source before spending time on an application."
      : missingSkills.length
        ? "Review the unevidenced listing skills against your actual experience, add relevant evidence to your profile, and verify eligibility on the source."
        : "Review the full requirements and eligibility on the source, then apply if the role fits your goals.";
  return {
    score,
    coverage: availableWeight,
    dimensions,
    jobSkills,
    requirements: skillEvidence,
    matchedSkills,
    missingSkills,
    missingEvidenceSkills: missingSkills,
    transferableSkills,
    evidenceMatches,
    relevantProjects,
    strengths,
    concerns,
    freshness,
    recommendedAction,
  };
}

export function rankOpportunities(opportunities, profile, resumeEvidence = [], now = new Date().toISOString()) {
  return opportunities
    .map((opportunity, index) => ({
      opportunity,
      match: matchOpportunity(profile, opportunity, now, resumeEvidence),
      index,
    }))
    .sort((a, b) =>
      (b.match.score ?? -1) - (a.match.score ?? -1) ||
      (b.opportunity.createdAt ?? "").localeCompare(a.opportunity.createdAt ?? "") ||
      a.opportunity.company.localeCompare(b.opportunity.company) ||
      a.opportunity.title.localeCompare(b.opportunity.title) ||
      a.opportunity.id.localeCompare(b.opportunity.id) ||
      a.index - b.index,
    )
    .map(({ opportunity, match }) => ({ opportunity, match }));
}
