import { NextResponse } from "next/server";
import { matchOpportunity } from "@/lib/jobs-core.mjs";
import { createTemplateJobDraft, validateJobDraftInput } from "@/lib/job-draft-core.mjs";
import type { Profile } from "@/lib/types";

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request must contain valid JSON." }, { status: 400 });
  }

  const checked = validateJobDraftInput(input);
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
  const { profile, job, recipient, priorContext, type } = checked.value;
  const matchingProfile: Profile = {
    name: profile.name,
    email: "",
    education: profile.education,
    experience: profile.experience,
    skills: profile.skills,
    industries: "",
    locations: "",
    interests: "",
    projects: profile.projects,
  };
  const match = matchOpportunity(matchingProfile, job);
  const template = createTemplateJobDraft(checked.value, match);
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
        body: JSON.stringify({
          model,
          stream: false,
          format: "json",
          messages: [
            {
              role: "system",
              content: "Write one concise, natural, editable job outreach draft. Use only facts in the provided candidate profile and listing. Never invent qualifications, company context, recipient details, previous interactions, or claim an application was submitted. Do not send anything. For follow-up, preserve the supplied prior-interaction context without adding events. Return JSON with only subject and body. For LinkedIn messages subject may be an empty string. Avoid generic AI phrases.",
            },
            {
              role: "user",
              content: JSON.stringify({
                type,
                candidate: profile,
                job: {
                  title: job.title,
                  company: job.company,
                  location: job.location,
                  description: job.description,
                  listingUrl: job.listingUrl,
                },
                recipient,
                priorContext,
                evidenceBasedMatch: {
                  matchedSkills: match.matchedSkills,
                  relevantProjects: match.relevantProjects,
                  strengths: match.strengths,
                },
                safeDraftExample: template,
              }),
            },
          ],
        }),
      });
      if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
      const data: unknown = await response.json();
      const content = data && typeof data === "object" && "message" in data && data.message &&
        typeof data.message === "object" && "content" in data.message && typeof data.message.content === "string"
        ? data.message.content
        : "";
      const generated: unknown = JSON.parse(content);
      if (!generated || typeof generated !== "object" ||
          !("subject" in generated) || typeof generated.subject !== "string" || generated.subject.length > 180 ||
          !("body" in generated) || typeof generated.body !== "string" || generated.body.trim().length < 40 || generated.body.length > 2400) {
        throw new Error("Ollama returned an invalid draft");
      }
      return NextResponse.json({
        subject: generated.subject.trim(),
        body: generated.body.trim(),
        contextUsed: template.contextUsed,
        source: "ollama",
        model,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return NextResponse.json({
      ...template,
      source: "template",
      model: null,
    });
  }
}
