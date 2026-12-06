export type GenerationInput = {
  profile: Record<string, string>;
  startup: { company_name: string; industry: string; description: string; founder_name: string; website: string };
  founder?: { name: string; role: string; bio: string; sourceUrl: string };
};
export function validateGenerationInput(value: unknown): { ok: true; value: GenerationInput } | { ok: false; error: string };
