import { z } from "zod";
import { runPipeline } from "@/lib/pipeline";

export const runtime = "nodejs";

const Body = z.object({
  text: z.string().min(1).max(20_000),
});

// POST /api/brief  { "text": "<client request>" }
// Returns the six mandatory fields, quote readiness, and any rejected claims.
// PII masking happens in the browser before the text is sent (planned for Round 2).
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

  const result = await runPipeline(parsed.data.text);
  return Response.json(result);
}
