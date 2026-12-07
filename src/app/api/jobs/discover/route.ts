import { unstable_cache } from "next/cache";
import { deduplicateJobs, normalizeArbeitnowJobs, normalizeRemotiveJobs } from "@/lib/jobs-core.mjs";
import type { JobOpportunity } from "@/lib/types";

const MAX_SOURCE_BYTES = 8_000_000;
const CACHE_SECONDS = 21_600;
const MAX_ARBEITNOW_JOBS = 50;

async function fetchSource(url: string, sourceName: string, cache = true): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: cache ? "force-cache" : "no-store",
    ...(cache ? { next: { revalidate: CACHE_SECONDS } } : {}),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${sourceName} returned HTTP ${response.status}`);
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_SOURCE_BYTES) {
    throw new Error(`${sourceName} response exceeded the size limit`);
  }
  const body = await response.text();
  if (body.length > MAX_SOURCE_BYTES) throw new Error(`${sourceName} response exceeded the size limit`);
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`${sourceName} returned invalid JSON`);
  }
}

const getArbeitnowJobs = unstable_cache(
  async () => normalizeArbeitnowJobs(
    await fetchSource("https://www.arbeitnow.com/api/job-board-api?page=1", "Arbeitnow", false),
  ).slice(0, MAX_ARBEITNOW_JOBS),
  ["arbeitnow-normalized-jobs-v1"],
  { revalidate: CACHE_SECONDS },
);

export async function GET() {
  const sources = await Promise.all([
    fetchSource("https://remotive.com/api/remote-jobs?limit=100", "Remotive")
      .then((data) => ({ name: "Remotive" as const, jobs: normalizeRemotiveJobs(data), error: null }))
      .catch((error: unknown) => {
        console.error("Job source request failed", { source: "Remotive", error: error instanceof Error ? error.message : "unknown error" });
        return { name: "Remotive" as const, jobs: [] as JobOpportunity[], error: "Remotive is temporarily unavailable." };
      }),
    getArbeitnowJobs()
      .then((jobs) => ({ name: "Arbeitnow" as const, jobs, error: null }))
      .catch((error: unknown) => {
        console.error("Job source request failed", { source: "Arbeitnow", error: error instanceof Error ? error.message : "unknown error" });
        return { name: "Arbeitnow" as const, jobs: [] as JobOpportunity[], error: "Arbeitnow is temporarily unavailable." };
      }),
  ]);
  const [remotive, arbeitnow] = sources;
  const availableSources = sources.filter((source) => source.error === null).map((source) => source.name);
  if (!availableSources.length) {
    return Response.json({
      error: "Job sources are temporarily unavailable. Please try again later.",
      sources: { Remotive: remotive.error, Arbeitnow: arbeitnow.error },
    }, { status: 503 });
  }

  const jobs = deduplicateJobs([...remotive.jobs, ...arbeitnow.jobs]);
  return Response.json({
    jobs,
    fetchedAt: new Date().toISOString(),
    sources: {
      Remotive: { available: remotive.error === null, error: remotive.error },
      Arbeitnow: { available: arbeitnow.error === null, error: arbeitnow.error },
    },
    warnings: sources.flatMap((source) => source.error ? [source.error] : []),
  }, { headers: { "Cache-Control": "no-store" } });
}
