import { NextResponse } from "next/server";
import { validateGenerationInput } from "@/lib/generation-core.mjs";
import { scoreFounder } from "@/lib/discovery-core.mjs";
import { cleanExcerpt } from "@/lib/text-utils.mjs";

type Profile = { name?: string; education?: string; experience?: string; skills?: string; industries?: string; locations?: string; interests?: string; projects?: string };
type Founder = { name: string; role: string; bio: string; sourceUrl: string };
type Startup = { company_name: string; industry: string; description: string; founder_name: string; website: string };

function fallback(profile: Profile, startup: Startup, target?: Founder) {
  const founder = target?.name?.trim() || startup.founder_name?.split(/[&,]/)[0]?.trim() || "there";
  const skill = profile.skills?.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)[0];
  const intro = profile.name ? `I’m ${profile.name}${profile.education ? `, studying ${profile.education}` : ""}.` : "I’m exploring early-career opportunities with teams doing thoughtful work.";
  const workText = cleanExcerpt(profile.experience, 220).replace(/[.\s]+$/, "");
  const work = workText ? ` My experience includes ${workText}.` : "";
  const sharedTerm = target ? scoreFounder(profile, target).commonTerms[0] : undefined;
  const relevance = sharedTerm ? ` Your public founder biography mentions ${sharedTerm}, which is also part of my background.` : skill ? ` I’ve been building with ${skill}, and your work in ${startup.industry.toLowerCase()} caught my attention.` : ` I’m exploring ${startup.industry.toLowerCase()} teams, and ${startup.company_name} stood out to me.`;
  const projectText = cleanExcerpt(profile.projects, 180).replace(/[.\s]+$/, "");
  const project = projectText ? ` My project work includes ${projectText}.` : "";
  return {
    subject: `Exploring opportunities at ${startup.company_name}`,
    body: `Hi ${founder},\n\n${intro}${work}${relevance}\n\n${cleanExcerpt(startup.description, 300)}${project}\n\nWould you be open to a brief conversation about where someone with my background could contribute?\n\nBest,\n${profile.name || "Your name"}`,
  };
}

export async function POST(request: Request) {
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Request must contain valid JSON." }, { status: 400 }); }
  const checked = validateGenerationInput(input);
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
  const { profile, startup, founder } = checked.value;
  const safeFallback = fallback(profile, startup, founder);
  const base = process.env.OLLAMA_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL || "llama3.1";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ model, stream: false, format: "json", messages: [
          { role: "system", content: "Write a concise, specific cold email from a candidate to a startup founder. Use only facts in the supplied JSON. Never infer shared experiences, invent facts or exaggerate. Include a clear, low-pressure ask. Return JSON with only subject and body. No generic AI phrases." },
          { role: "user", content: JSON.stringify({ candidate: profile, company: startup, founder: founder ?? null, fallback_example: safeFallback }) },
        ] }),
      });
      if (!response.ok) throw new Error("Ollama returned an error");
      const data = await response.json();
      const generated = JSON.parse(data.message?.content ?? "{}");
      if (typeof generated.subject !== "string" || generated.subject.length > 180 || typeof generated.body !== "string" || generated.body.length < 50 || generated.body.length > 1800) throw new Error("Invalid model response");
      return NextResponse.json({ ...generated, source: "ollama", model });
    } finally { clearTimeout(timer); }
  } catch {
    return NextResponse.json({ ...safeFallback, source: "template", model: null });
  }
}
