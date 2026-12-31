import { describe, it, expect, vi } from "vitest";
import { createLlmExtractor, parseModelJson } from "@/lib/llm-extractor";

const TEST_MODEL = "test-model";
import { runPipeline } from "@/lib/pipeline";
import { scanCandidates } from "@/lib/absence";

const TEXT = "We need a 5 page site with a contact form. Launch by 1 March.";

function modelReply(text: string, status = 200) {
  return new Response(
    JSON.stringify({ content: [{ type: "text", text }] }),
    { status, headers: { "content-type": "application/json" } },
  );
}

describe("createLlmExtractor", () => {
  it("makes no model call when no candidates are found", async () => {
    const fetchImpl = vi.fn();
    const extract = createLlmExtractor({ apiKey: "k", model: TEST_MODEL, fetchImpl });
    const claims = await extract("hello", []);
    expect(claims).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends the key, model and request text, and returns parsed claims", async () => {
    const reply = JSON.stringify({
      claims: [
        { key: "pages", status: "confirmed", value: "5 pages", quote: "5 page site" },
      ],
    });
    const fetchImpl = vi.fn().mockResolvedValue(modelReply(reply));
    const extract = createLlmExtractor({ apiKey: "test-key", model: TEST_MODEL, fetchImpl });

    const { candidates } = scanCandidates(TEXT);
    const claims = await extract(TEXT, candidates);

    expect(claims).toEqual([
      { key: "pages", status: "confirmed", value: "5 pages", quote: "5 page site" },
    ]);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.headers["x-api-key"]).toBe("test-key");
    const body = JSON.parse(init.body);
    expect(body.model).toBe(TEST_MODEL);
    expect(body.messages[0].content).toContain(TEXT);
  });

  it("throws on a non-OK response without echoing the body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response("secret request text", { status: 500 }),
    );
    const extract = createLlmExtractor({ apiKey: "k", model: TEST_MODEL, fetchImpl });
    const { candidates } = scanCandidates(TEXT);
    await expect(extract(TEXT, candidates)).rejects.toThrow("status 500");
    await expect(extract(TEXT, candidates)).rejects.not.toThrow("secret request text");
  });

  it("returns no claims when the reply is not valid JSON", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(modelReply("sorry, I cannot"));
    const extract = createLlmExtractor({ apiKey: "k", model: TEST_MODEL, fetchImpl });
    const { candidates } = scanCandidates(TEXT);
    expect(await extract(TEXT, candidates)).toEqual([]);
  });

  it("returns no claims when the JSON does not match the schema", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      modelReply(JSON.stringify({ claims: [{ key: "budget", status: "confirmed" }] })),
    );
    const extract = createLlmExtractor({ apiKey: "k", model: TEST_MODEL, fetchImpl });
    const { candidates } = scanCandidates(TEXT);
    expect(await extract(TEXT, candidates)).toEqual([]);
  });
});

describe("parseModelJson", () => {
  it("strips a code fence around the JSON", () => {
    expect(parseModelJson('```json\n{"claims":[]}\n```')).toEqual({ claims: [] });
  });

  it("throws when there is no JSON object", () => {
    expect(() => parseModelJson("no json here")).toThrow();
  });
});

describe("pipeline with the model extractor", () => {
  it("rejects a model quote that is not in the request", async () => {
    const reply = JSON.stringify({
      claims: [
        { key: "timeline", status: "confirmed", value: "Feb", quote: "Launch by 1 February" },
      ],
    });
    const fetchImpl = vi.fn().mockResolvedValue(modelReply(reply));
    const result = await runPipeline(TEXT, createLlmExtractor({ apiKey: "k", model: TEST_MODEL, fetchImpl }));

    const timeline = result.fields.find((f) => f.key === "timeline")!;
    expect(timeline.status).toBe("missing");
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0].key).toBe("timeline");
  });

  it("confirms a field when the model quote is in the request", async () => {
    const reply = JSON.stringify({
      claims: [
        { key: "timeline", status: "confirmed", value: "1 March", quote: "Launch by 1 March" },
      ],
    });
    const fetchImpl = vi.fn().mockResolvedValue(modelReply(reply));
    const result = await runPipeline(TEXT, createLlmExtractor({ apiKey: "k", model: TEST_MODEL, fetchImpl }));

    const timeline = result.fields.find((f) => f.key === "timeline")!;
    expect(timeline.status).toBe("confirmed");
    expect(timeline.quote).toBe("Launch by 1 March");
    expect(result.rejected).toEqual([]);
  });
});
