import { findSkillMentions } from "./jobs-core.mjs";

const RESUME_HEADINGS = [
  { field: "education", label: "education|academic background|academics|qualifications", title: "Education" },
  { field: "experience", label: "professional experience|work experience|employment history|experience|employment|internships?", title: "Experience" },
  { field: "projects", label: "selected projects|academic projects|personal projects|projects", title: "Projects" },
  { field: "skills", label: "technical skills|skills|competencies|technologies", title: "Skills" },
  { field: "interests", label: "career interests|areas of interest|interests", title: "Interests" },
];

function parseResumeSections(text) {
  const normalized = text.replace(/[\t\f\v ]+/g, " ").replace(/\n+/g, "\n").trim();
  const matches = RESUME_HEADINGS.flatMap(({ field, label, title }) => {
    const match = new RegExp(`(?:^|\\n)\\s*(?:${label})\\s*[:\\-–—]?\\s*`, "im").exec(normalized);
    return match ? [{ field, title, start: match.index, contentStart: match.index + match[0].length }] : [];
  }).sort((a, b) => a.start - b.start);

  const sections = matches.map((match, index) => {
    const end = matches[index + 1]?.start ?? Math.min(normalized.length, match.contentStart + 1800);
    return { ...match, value: normalized.slice(match.contentStart, end).trim().slice(0, 1800) };
  }).filter((section) => section.value);
  const firstLine = normalized.split("\n")[0]?.trim() ?? "";
  const excludedName = /^(resume|curriculum vitae|cv)$/i.test(firstLine);
  const possibleName = /^[\p{L}][\p{L}'’.\- ]{1,79}$/u.test(firstLine) && firstLine.split(/\s+/).length <= 5;
  const name = possibleName && !excludedName ? firstLine : undefined;
  const email = normalized.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  return { normalized, sections, name, email };
}

function excerptAt(text, index, length) {
  const start = Math.max(text.lastIndexOf("\n", index - 1) + 1, index - 140);
  const nextLine = text.indexOf("\n", index + length);
  const end = Math.min(nextLine === -1 ? text.length : nextLine, index + length + 180);
  return text.slice(start, end).trim().slice(0, 360);
}

function evidenceId(prefix, field, kind, index) {
  return `${prefix}-${field}-${kind}-${index}`.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 180);
}

export function isResumeEvidence(value) {
  return Boolean(value && typeof value === "object" &&
    typeof value.id === "string" && value.id.length > 0 && value.id.length <= 180 &&
    ["education", "experience", "projects", "skills", "interests"].includes(value.field) &&
    ["section", "skill", "achievement"].includes(value.kind) &&
    typeof value.section === "string" && value.section.length <= 80 &&
    typeof value.value === "string" && value.value.length > 0 && value.value.length <= 1800 &&
    typeof value.excerpt === "string" && value.excerpt.length <= 360 &&
    ["pending", "accepted", "dismissed"].includes(value.status));
}

export function extractResumeContent(text, idPrefix = "resume") {
  if (typeof text !== "string" || !text.trim()) {
    return { profile: {}, evidence: [] };
  }
  const { normalized, sections, name, email } = parseResumeSections(text);
  const evidence = [];

  sections.forEach((section, index) => {
    evidence.push({
      id: evidenceId(idPrefix, section.field, "section", index),
      field: section.field,
      kind: "section",
      section: section.title,
      value: section.value,
      excerpt: section.value.slice(0, 360),
      status: "pending",
    });
  });

  const skillMentions = [
    ...findSkillMentions(normalized),
    ...sections.filter((section) => section.field === "skills").flatMap((section) =>
      findSkillMentions(section.value, true).map((mention) => ({
        ...mention,
        index: section.contentStart + mention.index,
      })),
    ),
  ];
  const uniqueSkills = new Map();
  for (const mention of skillMentions) {
    if (!uniqueSkills.has(mention.name)) uniqueSkills.set(mention.name, mention);
  }
  [...uniqueSkills.values()].forEach((mention, index) => {
    const section = sections.find((item) => mention.index >= item.contentStart && mention.index < item.contentStart + item.value.length);
    const sectionTitle = section?.title ?? "Resume";
    evidence.push({
      id: evidenceId(idPrefix, "skills", "skill", index),
      field: "skills",
      kind: "skill",
      section: sectionTitle,
      value: mention.name,
      excerpt: excerptAt(normalized, mention.index, mention.length),
      status: "pending",
    });
  });

  sections.filter((section) => ["experience", "projects"].includes(section.field)).forEach((section) => {
    const sentences = section.value.split(/(?<=[.!?])\s+|\n+/).map((sentence) => sentence.trim()).filter(Boolean);
    sentences.filter((sentence) =>
      sentence.length <= 360 &&
      /\b(?:increased|improved|reduced|delivered|built|launched|managed|led|created|achieved|grew|saved|automated)\b/i.test(sentence) &&
      /\b\d+(?:[.,]\d+)?%?\b/.test(sentence),
    ).forEach((sentence, index) => {
      evidence.push({
        id: evidenceId(idPrefix, section.field, "achievement", index),
        field: section.field,
        kind: "achievement",
        section: section.title,
        value: sentence,
        excerpt: sentence,
        status: "pending",
      });
    });
  });

  const profile = {};
  if (name) profile.name = name;
  if (email) profile.email = email;
  return { profile, evidence };
}
