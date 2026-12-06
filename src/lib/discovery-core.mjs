export const YC_COMPANIES_URL = "https://yc-oss.github.io/api/companies/all.json";

export function validateDiscoveryInput(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "Request body must be an object." };
  const raw = value.profile;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "A candidate profile is required." };
  const profile = {};
  for (const field of ["name", "skills", "industries", "interests", "experience", "projects", "locations"]) {
    const item = raw[field] ?? "";
    if (typeof item !== "string" || item.length > 5000) return { ok: false, error: `Profile field ${field} must be text under 5,000 characters.` };
    profile[field] = item.trim();
  }
  const terms = [profile.skills, profile.industries, profile.interests, profile.experience, profile.projects]
    .join(" ").toLowerCase().match(/[a-z0-9+#.]{2,}/g) ?? [];
  if (!terms.length) return { ok: false, error: "Add skills, experience, projects, or interests before discovering startups." };
  return { ok: true, profile, terms: [...new Set(terms)].slice(0, 120) };
}

export function scoreFounder(profile, founder) {
  const stopWords = new Set("a an and are as at be been before by for from had has have in into is it its of on or our the their this to was were with your built worked work team founder experience skills project projects interest interests company startup technology engineer engineering developer development product products co founder ceo cto coo cfo cpo cio president chief officer director investor partner founder's".split(" "));
  const candidateTerms = [...new Set([profile.skills, profile.experience, profile.projects, profile.interests].join(" ").toLowerCase().match(/[a-z0-9+#.]{2,}/g) ?? [])].filter((term) => !stopWords.has(term));
  const founderTerms = new Set((`${founder.bio ?? ""}`.toLowerCase().match(/[a-z0-9+#.]{2,}/g) ?? []).filter((term) => !stopWords.has(term)));
  const commonTerms = candidateTerms.filter((term) => founderTerms.has(term));
  if (!founder.bio?.trim() || candidateTerms.length === 0 || commonTerms.length === 0) {
    return { score: null, commonTerms: [], matchedTermCount: 0, profileTermCount: candidateTerms.length, reasons: [!founder.bio?.trim() ? "No public founder biography is available for person-level matching." : candidateTerms.length === 0 ? "Add skills, experience, projects, or interests to compare with this biography." : "No exact profile terms overlap with the public founder biography." ] };
  }
  const score = Math.round((commonTerms.length / candidateTerms.length) * 100);
  return { score: Math.min(score, 100), commonTerms: commonTerms.slice(0, 8), matchedTermCount: commonTerms.length, profileTermCount: candidateTerms.length, reasons: [`Public biography and your profile share: ${commonTerms.slice(0, 5).join(", ")}.`, "This is exact keyword overlap, not a measure of suitability or hiring likelihood."] };
}

export function rankCompanies(rows, terms, locations = "") {
  if (!Array.isArray(rows)) throw new Error("Startup source returned an invalid dataset.");
  const locationTerms = (locations.toLowerCase().match(/[a-z0-9+#.]{2,}/g) ?? []);
  const byDomain = new Set();
  const byName = new Set();
  return rows.flatMap((row) => {
    if (!row || typeof row.name !== "string" || typeof row.website !== "string") return [];
    if (typeof row.status === "string" && row.status.toLowerCase() !== "active") return [];
    const geo = [row.all_locations ?? "", ...(Array.isArray(row.regions) ? row.regions : [])].join(" ").toLowerCase();
    if (!/\b(india|bengaluru|bangalore|mumbai|new delhi|delhi|gurugram|gurgaon|hyderabad|chennai|pune|noida|kolkata|ahmedabad|jaipur|kochi|surat|lucknow|indore)\b/.test(geo)) return [];
    let website;
    try { website = new URL(row.website); } catch { return []; }
    if (!/^https?:$/.test(website.protocol) || !row.name.trim()) return [];
    const text = `${row.name} ${row.one_liner ?? ""} ${row.long_description ?? ""} ${row.industry ?? ""} ${row.subindustry ?? ""} ${(row.tags ?? []).join(" ")}`.toLowerCase();
    const words = new Set(text.match(/[a-z0-9+#.]{2,}/g) ?? []);
    const hits = [...new Set(terms.filter((term) => words.has(term)))];
    if (!hits.length) return [];
    const location = typeof row.all_locations === "string" ? row.all_locations : "Location not listed";
    const locationWords = location.toLowerCase().match(/[a-z0-9+#.]{2,}/g) ?? [];
    const locationMatch = locationTerms.some((term) => locationWords.includes(term));
    const key = website.hostname.replace(/^www\./, "").toLowerCase();
    const nameKey = row.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
    if (byDomain.has(key) || byName.has(nameKey)) return [];
    byDomain.add(key);
    byName.add(nameKey);
    return [{ row, website: website.toString(), hits, location, score: Math.min(100, hits.length * 12 + (locationMatch ? 8 : 0)), locationMatch }];
  }).sort((a, b) => b.score - a.score || Number(b.row.launched_at ?? 0) - Number(a.row.launched_at ?? 0)).slice(0, 8);
}

export function parsePublicEvidence(html, pageUrl, now = new Date().toISOString()) {
  const text = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/&#64;|&commat;/gi, "@").replace(/\s+/g, " ");
  const founders = [];
  const addFounder = (name, role, evidence) => {
    const cleaned = name.replace(/\s+/g, " ").trim().replace(/^(?:team|about|meet|our|the)\s+/i, "").replace(/[.,;:]+$/, "");
    if (cleaned.length > 2 && cleaned.length < 90 && !founders.some((f) => f.name.toLowerCase() === cleaned.toLowerCase())) founders.push({ name: cleaned, role, sourceUrl: pageUrl, confidence: "medium", discoveredAt: now, evidence });
  };
  for (const match of text.matchAll(/\b([\p{Lu}][\p{L}'’.-]+(?:\s+[\p{Lu}][\p{L}'’.-]+){1,4})\s+(?:is|,|–|-|—)\s+(?:the\s+)?((?:co-)?founder|founding\s+(?:engineer|team\s+member))\b/gu)) addFounder(match[1], match[2], match[0]);
  for (const match of text.matchAll(/\b(?:co-?founder|founder)\s*[:—-]\s*([\p{Lu}][\p{L}'’.-]+(?:\s+[\p{Lu}][\p{L}'’.-]+){1,4})/gu)) addFounder(match[1], "Founder (page wording)", match[0]);
  const visibleHtml = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<!--([\s\S]*?)-->/g, " ");
  const emailText = `${text} ${(visibleHtml.match(/href\s*=\s*["']mailto:([^"'?]+)/gi) ?? []).join(" ")}`;
  const emails = [...new Set((emailText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []).map((e) => e.replace(/&amp;/gi, "&").toLowerCase()))]
    .filter((email) => !/\.(png|jpe?g|gif|webp|svg)$/i.test(email));
  const links = [];
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const url = new URL(match[2].replace(/&amp;/gi, "&"), pageUrl);
      if (!["http:", "https:"].includes(url.protocol) || url.hostname !== new URL(pageUrl).hostname) continue;
      const label = `${match[3].replace(/<[^>]+>/g, " ")} ${url.pathname}`.toLowerCase();
      if (/about|team|founder|people|company|leadership/.test(label)) links.push(url.toString());
    } catch {}
  }
  return { founders, emails, links: [...new Set(links)].slice(0, 5), pageUrl };
}

export function parseYcFounderEvidence(html, pageUrl, now = new Date().toISOString()) {
  const decode = (value) => value.replace(/&quot;|&#34;/gi, '"').replace(/&amp;/gi, "&").replace(/&#x27;|&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
  const decoded = decode(html);
  const founders = [];
  const pageData = html.match(/\bdata-page="([\s\S]*?)"/);
  if (pageData) {
    try {
      const data = JSON.parse(decode(pageData[1]));
      const records = data?.props?.company?.founders;
      if (Array.isArray(records)) for (const record of records) {
        const name = typeof record.full_name === "string" ? record.full_name.trim() : "";
        if (name.split(/\s+/).length < 2 || name.split(/\s+/).length > 5) continue;
        founders.push({ name, role: typeof record.title === "string" ? record.title : "Founder", bio: typeof record.founder_bio === "string" ? record.founder_bio.trim().slice(0, 2500) : "", sourceUrl: pageUrl, confidence: "high", discoveredAt: now, evidence: `YC company profile lists ${name} as ${record.title || "Founder"}.` });
      }
    } catch { /* Fall through to the conservative structured-text parser. */ }
  }
  if (founders.length) return founders;
  for (const match of decoded.matchAll(/"full_name"\s*:\s*"([^"\\]{3,100})"[\s\S]{0,600}?"title"\s*:\s*"([^"]*founder[^"]*)"/gi)) {
    const name = match[1].trim();
    if (name.split(/\s+/).length < 2 || name.split(/\s+/).length > 5 || founders.some((founder) => founder.name.toLowerCase() === name.toLowerCase())) continue;
    founders.push({ name, role: match[2].trim(), bio: "", sourceUrl: pageUrl, confidence: "high", discoveredAt: now, evidence: `YC company profile lists ${name} as ${match[2].trim()}.` });
  }
  return founders;
}

export function publicContact(email, sourceUrl, now = new Date().toISOString()) {
  return { email, kind: "publicly_disclosed", status: "deliverability_unknown", confidence: "high", sourceUrl, discoveredAt: now, mxStatus: "not_checked" };
}

export function inferPattern(foundEmails, founderNames, domain, sourceUrl, now = new Date().toISOString(), evidenceSources = []) {
  const locals = foundEmails.map((e) => e.split("@")[0].toLowerCase());
  const firstLast = locals.filter((x) => /^[a-z]+[._-][a-z]+$/.test(x));
  const delimiters = new Set(firstLast.map((value) => value.includes(".") ? "." : value.includes("_") ? "_" : "-"));
  const pattern = firstLast.length >= 2 && delimiters.size === 1
    ? firstLast[0].includes(".") ? "first.last" : firstLast[0].includes("_") ? "first_last" : "first-last"
    : null;
  if (!pattern) return [];
  const delimiter = pattern.includes(".") ? "." : pattern.includes("_") ? "_" : pattern.includes("-") ? "-" : "";
  return founderNames.flatMap((founder) => {
    const parts = founder.name.toLowerCase().normalize("NFKD").replace(/[^a-z\s-]/g, "").trim().split(/[\s-]+/).filter(Boolean);
    if (parts.length < 2) return [];
    const local = `${parts[0]}${delimiter}${parts.at(-1)}`;
    const email = `${local}@${domain}`;
    if (foundEmails.includes(email)) return [];
    return [{ email, kind: "inferred", status: "deliverability_unknown", confidence: "low", sourceUrl, sourceUrls: [...new Set(evidenceSources)], discoveredAt: now, mxStatus: "not_checked", pattern, evidence: `Pattern observed in ${firstLast.length >= 2 ? firstLast.length : locals.length} public company address(es); this address was not published.` }];
  });
}

export function robotsAllows(robots, path, userAgent = "FOUNDRBot") {
  let active = false;
  const rules = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.split("#", 1)[0].trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      active = value === "*" || userAgent.toLowerCase().includes(value.toLowerCase());
    } else if (active && (key === "disallow" || key === "allow") && value) rules.push({ allow: key === "allow", value });
  }
  const matching = rules.filter((r) => path.startsWith(r.value.replace(/\*.*$/, ""))).sort((a, b) => b.value.length - a.value.length);
  return matching.length === 0 || matching[0].allow;
}

export function normalizeWebsite(value) {
  try {
    const url = new URL(value);
    if (!/^(https?):$/.test(url.protocol) || url.username || url.password || url.hostname === "localhost" || url.hostname.endsWith(".local") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) || url.hostname.includes(":")) return null;
    return url;
  } catch { return null; }
}
