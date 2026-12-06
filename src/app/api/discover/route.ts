import { lookup, resolveMx } from "node:dns/promises";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { inferPattern, normalizeWebsite, parsePublicEvidence, parseYcFounderEvidence, publicContact, rankCompanies, robotsAllows, validateDiscoveryInput } from "@/lib/discovery-core.mjs";

export const maxDuration = 60;
const INDEX_URL = "https://yc-oss.github.io/api/companies/all.json";
const fetchTimeout = 5000;
const now = () => new Date().toISOString();
const withDeadline = <T,>(promise: Promise<T>, milliseconds: number) => Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("DNS lookup timed out")), milliseconds))]);

async function getRobots(origin: URL) {
  try {
    const response = await fetch(new URL("/robots.txt", origin), { signal: AbortSignal.timeout(fetchTimeout), headers: { "User-Agent": "FOUNDRBot/1.0 (+https://github.com/SharveeshM1/FOUNDR)" }, redirect: "error", cache: "no-store" });
    if (response.status === 404) return "";
    if (!response.ok) return null;
    return (await response.text()).slice(0, 100_000);
  } catch { return null; }
}

function publicAddress(ip: string) {
  if (isIP(ip) === 4) {
    const [a,b] = ip.split(".").map(Number);
    return !(a === 10 || a === 127 || a === 0 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127));
  }
  const normalized = ip.toLowerCase();
  if (normalized.startsWith("::ffff:")) return publicAddress(normalized.slice("::ffff:".length));
  return normalized.startsWith("2") && !normalized.startsWith("2001:db8:") && !normalized.startsWith("2002:");
}

async function safeUrl(value: string) {
  const url = normalizeWebsite(value);
  if (!url) return null;
  try {
    const records = await withDeadline(lookup(url.hostname, { all: true, verbatim: true }), 2500);
    return records.length && records.every(({ address }) => publicAddress(address)) ? url : null;
  } catch { return null; }
}

async function getText(url: URL, accept = "text/html,application/xhtml+xml", robots?: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), fetchTimeout);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: accept, "User-Agent": "FOUNDRBot/1.0 (+https://github.com/SharveeshM1/FOUNDR; respectful public founder research)" }, redirect: "manual", cache: "no-store" });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      const redirected = await safeUrl(new URL(location, url).toString());
      if (!redirected || redirected.hostname !== url.hostname || (robots !== undefined && !robotsAllows(robots, `${redirected.pathname}${redirected.search}`))) return null;
      return getTextOnce(redirected, accept);
    }
    if (!response.ok || Number(response.headers.get("content-length") ?? 0) > 1_500_000) return null;
    const text = await response.text();
    return text.length <= 1_500_000 ? text : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

async function getTextOnce(url: URL, accept: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(fetchTimeout), headers: { Accept: accept, "User-Agent": "FOUNDRBot/1.0 (+https://github.com/SharveeshM1/FOUNDR; respectful public founder research)" }, redirect: "error", cache: "no-store" });
  if (!response.ok || Number(response.headers.get("content-length") ?? 0) > 1_500_000) return null;
  const text = await response.text();
  return text.length <= 1_500_000 ? text : null;
}

async function crawlCompany(website: string, report: (message: string) => void) {
  const root = await safeUrl(website);
  if (!root) return { founders: [], contacts: [], sourceUrls: [], crawlStatus: "unsafe_or_invalid_website" };
  const origin = new URL(root.origin);
  const robots = await getRobots(origin);
  if (robots === null) return { founders: [], contacts: [], sourceUrls: [], crawlStatus: "robots_unavailable_or_site_unreachable" };
  const rootPath = `${root.pathname}${root.search}`;
  if (!robotsAllows(robots, rootPath)) return { founders: [], contacts: [], sourceUrls: [], crawlStatus: "blocked_by_robots_txt" };
  const homepage = await getText(root, "text/html,application/xhtml+xml", robots);
  if (!homepage) return { founders: [], contacts: [], sourceUrls: [], crawlStatus: "homepage_unavailable" };
  const evidence = [parsePublicEvidence(homepage, root.toString())];
  const urls = evidence[0].links.filter((link) => {
    const url = new URL(link); return robotsAllows(robots, `${url.pathname}${url.search}`);
  }).slice(0, 2);
  for (const target of urls) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    const html = await getText(new URL(target), "text/html,application/xhtml+xml", robots);
    if (html) evidence.push(parsePublicEvidence(html, target));
  }
  const founders = evidence.flatMap((item) => item.founders).filter((item, index, all) => all.findIndex((other) => other.name.toLowerCase() === item.name.toLowerCase()) === index).slice(0, 8);
  const foundEmails = [...new Set(evidence.flatMap((item) => item.emails))];
  const addresses = foundEmails.map((email) => publicContact(email, evidence.find((item) => item.emails.includes(email))?.pageUrl ?? root.toString()));
  // Infer only when at least two public addresses establish a repeatable same-domain pattern.
  const byDomain = new Map<string, string[]>();
  for (const email of foundEmails) { const domain = email.split("@")[1]; byDomain.set(domain, [...(byDomain.get(domain) ?? []), email]); }
  const inferred = [...byDomain.entries()].flatMap(([domain, emails]) => {
    const sources = evidence.filter((item) => item.emails.some((email) => email.endsWith(`@${domain}`))).map((item) => item.pageUrl);
    return inferPattern(emails, founders, domain, sources[0] ?? root.toString(), undefined, sources);
  });
  const contacts = [...addresses, ...inferred].slice(0, 20);
  report(`${founders.length} founder name(s), ${addresses.length} public email(s), ${inferred.length} cautious pattern candidate(s)`);
  for (const contact of contacts) {
    try {
      const records = await withDeadline(resolveMx(contact.email.split("@")[1]), 2500);
      contact.mxStatus = records.length ? "mx_found" : "no_mx_record";
      contact.status = contact.kind === "inferred" ? (records.length ? "inferred_mx_found_deliverability_unknown" : "inferred_no_mx") : (records.length ? "publicly_disclosed_mx_found_deliverability_unknown" : "publicly_disclosed_no_mx");
    } catch { contact.mxStatus = "lookup_failed"; contact.status += "_mx_lookup_failed"; }
  }
  return { founders, contacts, sourceUrls: [...new Set(evidence.map((item) => item.pageUrl))], crawlStatus: "complete" };
}

async function discoverYcFounders(profileUrl: string | undefined, robots: string | null) {
  if (!profileUrl) return [];
  const url = await safeUrl(profileUrl);
  if (!url || url.hostname !== "www.ycombinator.com" || !url.pathname.startsWith("/companies/")) return [];
  if (robots === null || !robotsAllows(robots, `${url.pathname}${url.search}`)) return [];
  const html = await getText(url, "text/html,application/xhtml+xml", robots);
  return html ? parseYcFounderEvidence(html, url.toString()) : [];
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "Request body is required." }, { status: 400 });
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 40_000) { await reader.cancel(); return NextResponse.json({ error: "Request body exceeds the 40 KB limit." }, { status: 413 }); }
      chunks.push(part.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch { return NextResponse.json({ error: "Request must contain valid JSON." }, { status: 400 }); }
  const validated = validateDiscoveryInput(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });
  const stream = new ReadableStream<Uint8Array>({
    start(streamController) {
      const encoder = new TextEncoder();
      const emit = (event: Record<string, unknown>) => streamController.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      void (async () => {
        try {
          emit({ type: "progress", stage: "index", message: "Fetching the public YC company index…" });
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 12000);
          let rows: unknown;
          try {
            const response = await fetch(INDEX_URL, { signal: controller.signal, headers: { Accept: "application/json", "User-Agent": "FOUNDR/1.0 (open public startup index consumer)" }, cache: "no-store" });
            if (!response.ok) throw new Error(`Public startup index returned ${response.status}. Try again later.`);
            rows = await response.json();
            if (!Array.isArray(rows) || rows.length > 100_000) throw new Error("Public startup index returned an invalid dataset.");
          } finally { clearTimeout(timeout); }
          let ranked;
          try { ranked = rankCompanies(rows, validated.terms, validated.profile.locations).slice(0, 5); }
          catch { throw new Error("Startup index data could not be processed."); }
          emit({ type: "progress", stage: "ranking", message: `Ranked ${ranked.length} unique companies with Indian location signals against your profile. Checking public founder profiles…` });
          const ycRobots = await getRobots(new URL("https://www.ycombinator.com"));
          const ycFounders = new Map<string, ReturnType<typeof parseYcFounderEvidence>>();
          for (let index = 0; index < ranked.length; index++) {
            const item = ranked[index];
            if (item.row.url) ycFounders.set(item.website, await discoverYcFounders(item.row.url, ycRobots));
            emit({ type: "progress", stage: "founders", message: `Checked YC founder evidence for ${index + 1} of ${ranked.length} companies…` });
            if (index < ranked.length - 1) await new Promise((resolve) => setTimeout(resolve, 350));
          }
          let completed = 0;
          emit({ type: "progress", stage: "enrichment", message: "Checking company websites, robots.txt, published contacts, and DNS…" });
          const results = await Promise.all(ranked.map(async (item) => {
            const research = await crawlCompany(item.website, () => undefined);
            const founders = [...(ycFounders.get(item.website) ?? []), ...research.founders].filter((founder, index, all) => all.findIndex((other) => other.name.toLowerCase() === founder.name.toLowerCase()) === index);
            const row = item.row;
            completed++;
            emit({ type: "progress", stage: "enrichment", message: `Checked company pages and contact evidence for ${completed} of ${ranked.length} companies…` });
            return {
              id: `yc-${row.id ?? new URL(item.website).hostname}`,
              company_name: row.name,
              website: item.website,
              industry: row.industry || row.subindustry || "Industry not listed",
              description: row.long_description || row.one_liner || "No company description published in the startup index.",
              location: item.location,
              founder_name: founders.map((founder) => founder.name).join(", ") || null,
              founder_linkedin: null,
              founder_email: null,
              careers_url: null,
              funding_stage: row.batch || null,
              hiring_signal: typeof row.isHiring === "boolean" ? row.isHiring : null,
              source_url: row.url || INDEX_URL,
              verification_status: "Public source" as const,
              discovery: {
                source: "YC OSS public company index",
                companySourceUrl: row.url || INDEX_URL,
                discoveredAt: now(),
                matchTerms: item.hits,
                matchScore: item.score,
                founders,
                contacts: research.contacts,
                sourceUrls: research.sourceUrls,
                crawlStatus: research.crawlStatus,
              },
            };
          }));
          emit({ type: "done", results, source: INDEX_URL, discoveredAt: now(), count: results.length });
        } catch (error) {
          emit({ type: "error", error: error instanceof Error ? error.message : "Discovery failed. No results were fabricated." });
        } finally { streamController.close(); }
      })();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}
