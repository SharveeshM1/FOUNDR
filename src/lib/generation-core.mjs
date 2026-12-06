const profileFields = ["name", "education", "experience", "skills", "industries", "locations", "interests", "projects"];

const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const validText = (value, limit) => typeof value === "string" && value.length <= limit;

export function validateGenerationInput(value) {
  if (!record(value)) return { ok: false, error: "Request body must be an object." };
  if (!record(value.profile)) return { ok: false, error: "Candidate profile is required." };
  const profile = {};
  for (const field of profileFields) {
    const item = value.profile[field] ?? "";
    if (!validText(item, field === "name" ? 120 : field === "education" ? 300 : 5000)) return { ok: false, error: `Profile field ${field} is invalid or too long.` };
    profile[field] = item;
  }

  if (!record(value.startup)) return { ok: false, error: "Startup context is required." };
  const limits = { company_name: 180, industry: 180, description: 12000, founder_name: 500, website: 2000 };
  const startup = {};
  for (const [field, limit] of Object.entries(limits)) {
    const item = value.startup[field] ?? "";
    if (!validText(item, limit)) return { ok: false, error: `Startup field ${field} is invalid or too long.` };
    startup[field] = item;
  }
  if (!startup.company_name.trim() || !startup.industry.trim() || !startup.description.trim()) return { ok: false, error: "Startup context is required." };
  if (startup.website) {
    try {
      const url = new URL(startup.website);
      if (url.protocol !== "https:" || url.username || url.password) return { ok: false, error: "Startup website must be a public HTTPS URL." };
    } catch { return { ok: false, error: "Startup website must be a public HTTPS URL." }; }
  }

  let founder;
  if (value.founder !== undefined) {
    if (!record(value.founder) || !validText(value.founder.name, 120) || !validText(value.founder.role, 200) || !validText(value.founder.bio, 2500) || !validText(value.founder.sourceUrl, 2000)) return { ok: false, error: "Founder evidence is invalid." };
    try {
      const url = new URL(value.founder.sourceUrl);
      if (url.protocol !== "https:" || url.username || url.password) return { ok: false, error: "Founder source must be a public HTTPS URL." };
    } catch { return { ok: false, error: "Founder source must be a public HTTPS URL." }; }
    founder = { name: value.founder.name, role: value.founder.role, bio: value.founder.bio, sourceUrl: value.founder.sourceUrl };
  }
  return { ok: true, value: { profile, startup, ...(founder ? { founder } : {}) } };
}
