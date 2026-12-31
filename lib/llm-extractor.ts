import { z } from "zod";
import { MANDATORY_KEYS } from "@/schema/briefField";
import type { Candidate } from "@/lib/absence";
import type { Claim } from "@/lib/gate";
import type { Extractor } from "@/lib/pipeline";


const API_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2023-06-01";

const SYSTEM_PROMPT = `You extract project-brief fields from a client request.

For each key below, decide whether the request states it:
- "confirmed": the request clearly states the value.
- "unclear": the request mentions it but the detail is vague or ambiguous.
- Omit the key entirely if the request says nothing about it.

Keys:
- pages: which pages or screens the website needs
- features: the functions the site must have
- content_owner: who supplies the text, images and other content
- timeline: when the work must be finished or delivered
- revisions: how many rounds of changes are included
- definition_of_done: what counts as finished and accepted

Rules:
- "quote" must be an exact, contiguous copy of words from the request. Do not paraphrase, translate, or fix spelling in the quote.
- "value" is your short normalized summary of the quote.
- Never invent details. If unsure, use "unclear" with a quote, or omit the key.

Respond with JSON only, no prose, in this shape:
{"claims":[{"key":"pages","status":"confirmed","value":"...","quote":"..."}]}`;

const ClaimSchema = z.object({
  key: z.enum(MANDATORY_KEYS),
  status: z.enum(["confirmed", "unclear"]),
  value: z.string().min(1),
  quote: z.string().min(1),
});

const ResponseSchema = z.object({ claims: z.array(ClaimSchema) });

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export type LlmExtractorOptions = {
  apiKey: string;
  model: string;
  fetchImpl?: FetchLike;
};

export function parseModelJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Model reply contained no JSON object.");
  }
  return JSON.parse(text.slice(start, end + 1));
}

export function createLlmExtractor(options: LlmExtractorOptions): Extractor {
  const model = options.model;
  const doFetch: FetchLike = options.fetchImpl ?? fetch;

  return async (text: string, candidates: Candidate[]): Promise<Claim[]> => {
    if (candidates.length === 0) return [];

    const hints = candidates
      .map((c) => `- ${c.key}: ${c.sentence}`)
      .join("\n");

    const res = await doFetch(API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": options.apiKey,
        "anthropic-version": API_VERSION,
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `Request:\n"""\n${text}\n"""\n\nSentences that may relate to these keys:\n${hints}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Model request failed with status ${res.status}.`);
    }

    const body = (await res.json()) as {
      content?: { type: string; text?: string }[];
    };
    const reply = (body.content ?? [])
      .filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("");

    let raw: unknown;
    try {
      raw = parseModelJson(reply);
    } catch {
      return [];
    }
    const parsed = ResponseSchema.safeParse(raw);
    return parsed.success ? parsed.data.claims : [];
  };
}
