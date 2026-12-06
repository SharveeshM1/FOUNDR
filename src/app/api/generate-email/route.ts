import { NextResponse } from "next/server";

type Profile = { name?: string; email?: string; education?: string; experience?: string; skills?: string; industries?: string; locations?: string; interests?: string; projects?: string };
type Startup = { company_name: string; industry: string; description: string; founder_name?: string | null; website: string };

function fallback(profile: Profile, startup: Startup) {
  const founder = startup.founder_name?.split(/[&,]/)[0]?.trim() || "there";
  const skill = profile.skills?.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)[0];
  const intro = profile.name ? `I’m ${profile.name}${profile.education ? `, studying ${profile.education}` : ""}.` : "I’m exploring early-career opportunities with teams doing thoughtful work.";
  const work = profile.experience?.trim() ? ` My experience includes ${profile.experience.trim().replace(/[.\n]+$/, "")}.` : "";
  const relevance = skill ? ` I’ve been building with ${skill}, and your work in ${startup.industry.toLowerCase()} caught my attention.` : ` I’m exploring ${startup.industry.toLowerCase()} teams, and ${startup.company_name} stood out to me.`;
  const project = profile.projects?.trim() ? ` My project work includes ${profile.projects.trim().replace(/[.\n]+$/, "")}.` : "";
  return {
    subject: `Exploring opportunities at ${startup.company_name}`,
    body: `Hi ${founder},\n\n${intro}${work}${relevance}\n\n${startup.description}${project}\n\nWould you be open to a brief conversation about where someone with my background could contribute?\n\nBest,\n${profile.name || "Your name"}`,
  };
}

export async function POST(request: Request) {
  let input: { profile?: Profile; startup?: Startup };
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Request must contain valid JSON." }, { status: 400 }); }
  const { startup } = input;
  const profile: Profile = { ...(input.profile ?? {}), email: undefined };
  if (!startup?.company_name || !startup.industry || !startup.description) return NextResponse.json({ error: "Startup context is required." }, { status: 400 });

  const safeFallback = fallback(profile, startup);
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
          { role: "user", content: JSON.stringify({ candidate: profile, company: startup, fallback_example: safeFallback }) },
        ] }),
      });
      if (!response.ok) throw new Error("Ollama returned an error");
      const data = await response.json();
      const generated = JSON.parse(data.message?.content ?? "{}");
      if (typeof generated.subject !== "string" || typeof generated.body !== "string" || generated.body.length < 50) throw new Error("Invalid model response");
      return NextResponse.json({ ...generated, source: "ollama", model });
    } finally { clearTimeout(timer); }
  } catch {
    return NextResponse.json({ ...safeFallback, source: "template", model: null });
  }
}
