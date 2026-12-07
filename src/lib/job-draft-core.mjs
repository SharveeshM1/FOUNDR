const DRAFT_TYPES = new Set([
  "recruiter-introduction",
  "hiring-manager-message",
  "linkedin-message",
  "application-email",
  "cover-letter",
  "follow-up",
]);
const PROFILE_FIELDS = ["name", "education", "experience", "skills", "projects"];
const MAX_PROFILE_FIELD = 2400;
const MAX_JOB_DESCRIPTION = 6000;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function publicHttpsUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      url.hostname !== "localhost" && !url.hostname.endsWith(".local") &&
      !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname);
  } catch {
    return false;
  }
}

export function validateJobDraftInput(value) {
  if (!isRecord(value) || !DRAFT_TYPES.has(value.type)) {
    return { ok: false, error: "Choose a supported message type." };
  }
  if (!isRecord(value.profile) || PROFILE_FIELDS.some((field) =>
    typeof value.profile[field] !== "string" || value.profile[field].length > MAX_PROFILE_FIELD,
  )) {
    return { ok: false, error: "Candidate profile fields must be text within the size limit." };
  }
  if (!isRecord(value.job) ||
      typeof value.job.id !== "string" || !value.job.id.trim() || value.job.id.length > 240 ||
      typeof value.job.title !== "string" || !value.job.title.trim() || value.job.title.length > 240 ||
      typeof value.job.company !== "string" || !value.job.company.trim() || value.job.company.length > 160 ||
      typeof value.job.location !== "string" || value.job.location.length > 160 ||
      typeof value.job.description !== "string" || value.job.description.length > MAX_JOB_DESCRIPTION ||
      !Array.isArray(value.job.tags) || value.job.tags.length > 20 ||
      value.job.tags.some((tag) => typeof tag !== "string" || tag.length > 120) ||
      !(value.job.createdAt === null || (typeof value.job.createdAt === "string" && !Number.isNaN(Date.parse(value.job.createdAt)))) ||
      !publicHttpsUrl(value.job.listingUrl)) {
    return { ok: false, error: "Job details must include a title, company, description, and public HTTPS listing URL." };
  }
  if (!isRecord(value.recipient) ||
      typeof value.recipient.name !== "string" || value.recipient.name.length > 120 ||
      typeof value.recipient.role !== "string" || value.recipient.role.length > 160) {
    return { ok: false, error: "Recipient details are invalid." };
  }
  if (typeof value.priorContext !== "string" || value.priorContext.length > 800 ||
      (value.type === "follow-up" && value.priorContext.trim().length < 8)) {
    return { ok: false, error: "A follow-up needs a brief description of the actual prior interaction." };
  }
  const totalLength = PROFILE_FIELDS.reduce((sum, field) => sum + value.profile[field].length, 0) +
    value.job.description.length + value.priorContext.length;
  if (totalLength > 15_000) return { ok: false, error: "The combined draft context is too large." };
  return { ok: true, value };
}

function firstName(value) {
  return value.trim().split(/\s+/)[0] ?? "";
}

function boundedExcerpt(value, maxLength) {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const boundary = clean.lastIndexOf(" ", maxLength - 1);
  return `${clean.slice(0, boundary > maxLength * 0.6 ? boundary : maxLength).trimEnd()}…`;
}

export function createTemplateJobDraft(input, match) {
  const { type, profile, job, recipient, priorContext } = input;
  const name = profile.name.trim() || "A candidate";
  const salutation = recipient.name.trim() ? `Hi ${firstName(recipient.name.trim())},` : "Hello,";
  const evidence = boundedExcerpt(profile.projects || profile.experience, 220);
  const matchedSkills = match.matchedSkills.slice(0, 3);
  const relevance = matchedSkills.length
    ? `My profile specifically includes ${matchedSkills.join(", ")}.`
    : evidence
      ? `A relevant example from my background is ${evidence.replace(/[.!?]+$/, "")}.`
      : "I’m reviewing the role against my background and would be glad to share relevant details if useful.";
  const contextLine = `I’m reaching out about the ${job.title} opportunity at ${job.company}.`;
  const closing = `Would you be open to a brief conversation about the role?`;
  let subject = "";
  let body = "";

  if (type === "recruiter-introduction") {
    subject = `Interest in ${job.title} at ${job.company}`;
    body = `${salutation}\n\n${contextLine} ${relevance}\n\n${closing}\n\nBest,\n${name}`;
  } else if (type === "hiring-manager-message") {
    subject = `Regarding ${job.title} at ${job.company}`;
    body = `${salutation}\n\n${contextLine} ${relevance} I’d value your perspective on the team’s priorities for this position.\n\n${closing}\n\nBest,\n${name}`;
  } else if (type === "linkedin-message") {
    body = `${salutation} I’m interested in the ${job.title} role at ${job.company}. ${relevance} If appropriate, could you point me to the best way to learn more?`;
  } else if (type === "application-email") {
    subject = `Application: ${job.title} — ${name}`;
    body = `${salutation}\n\nI’m applying for the ${job.title} role at ${job.company}. ${relevance}\n\nI’d welcome the opportunity to discuss how my background could contribute. Thank you for your time.\n\nBest,\n${name}`;
  } else if (type === "cover-letter") {
    subject = `Cover letter — ${job.title} at ${job.company}`;
    body = `Dear hiring team,\n\nI’m applying for the ${job.title} position at ${job.company}. ${relevance}\n\n${profile.experience.trim() ? `My experience includes ${boundedExcerpt(profile.experience, 360)}. ` : ""}${profile.education.trim() ? `My education includes ${boundedExcerpt(profile.education, 220)}. ` : ""}I would appreciate the opportunity to discuss the role and my fit.\n\nSincerely,\n${name}`;
  } else {
    subject = `Following up — ${job.title} at ${job.company}`;
    body = `${salutation}\n\nI’m following up regarding ${priorContext.trim()}. I remain interested in the ${job.title} opportunity at ${job.company}. ${relevance}\n\nIf there is an update or a useful next step, I’d appreciate hearing from you. Thank you for your time.\n\nBest,\n${name}`;
  }

  return {
    subject,
    body,
    contextUsed: [
      { label: "Candidate profile", kind: "candidate-profile" },
      { label: `Public job listing: ${job.title} at ${job.company}`, url: job.listingUrl, kind: "job-listing" },
      ...(recipient.name || recipient.role
        ? [{ label: "Recipient details entered by you", kind: "user-provided-recipient" }]
        : []),
    ],
  };
}
