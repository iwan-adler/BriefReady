import { z } from "zod";
import { runPipeline, noopExtractor, type Extractor } from "@/lib/pipeline";
import { createLlmExtractor } from "@/lib/llm-extractor";
import { runLocalFallback } from "@/lib/local-extractor";

export const runtime = "nodejs";

const Body = z.object({
  text: z.string().min(1).max(20_000),
  fallback: z.boolean().optional(),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "Body must be JSON." }, { status: 400 });
  }

  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Provide text between 1 and 20,000 characters." },
      { status: 400 },
    );
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.BRIEF_MODEL;
  if ((!apiKey || !model) && parsed.data.fallback) {
    return Response.json(runLocalFallback(parsed.data.text));
  }

  const result = await runPipeline(parsed.data.text, chooseExtractor());
  return Response.json(result);
}

function chooseExtractor(): Extractor {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.BRIEF_MODEL;
  if (!apiKey || !model) return noopExtractor;
  return createLlmExtractor({ apiKey, model });
}
