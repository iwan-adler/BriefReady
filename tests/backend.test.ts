import { describe, it, expect } from "vitest";
import { BriefField, MANDATORY_KEYS } from "@/schema/briefField";
import { scanCandidates } from "@/lib/absence";
import { verifyClaim } from "@/lib/gate";
import { runPipeline, type Extractor } from "@/lib/pipeline";
import { POST } from "@/app/api/brief/route";

const SAMPLE =
  "Build a modern website quickly. We need five pages: home, about, services, blog and contact. " +
  "The content and photos will be provided by us. Two rounds of revisions are fine.";

describe("BriefField invariant", () => {
  it("rejects a missing field that carries a value", () => {
    const r = BriefField.safeParse({
      key: "pages", status: "missing", value: "5 pages", quote: null, offsets: null,
    });
    expect(r.success).toBe(false);
  });

  it("rejects a confirmed field with no quote", () => {
    const r = BriefField.safeParse({
      key: "pages", status: "confirmed", value: "5 pages", quote: null, offsets: null,
    });
    expect(r.success).toBe(false);
  });

  it("accepts a confirmed field with a quote", () => {
    const r = BriefField.safeParse({
      key: "pages", status: "confirmed", value: "5 pages",
      quote: "We need five pages", offsets: null,
    });
    expect(r.success).toBe(true);
  });
});

describe("absence-first scan", () => {
  it("reports keys with no candidate text as missing", () => {
    const { missingKeys } = scanCandidates("Build a website.");
    expect(missingKeys).toContain("revisions");
    expect(missingKeys).toContain("definition_of_done");
  });

  it("finds candidate sentences for keys that have wording", () => {
    const { candidates } = scanCandidates(SAMPLE);
    expect(candidates.some((c) => c.key === "pages")).toBe(true);
    expect(candidates.some((c) => c.key === "revisions")).toBe(true);
  });
});

describe("code gate", () => {
  it("verifies an exact quote and returns its offsets", () => {
    const v = verifyClaim(SAMPLE, {
      key: "pages", status: "confirmed", value: "5 pages", quote: "We need five pages",
    });
    expect(v.tier).toBe(1);
    expect(v.field.offsets).not.toBeNull();
    const [s, e] = v.field.offsets!;
    expect(SAMPLE.slice(s, e)).toBe("We need five pages");
  });

  it("accepts a quote that differs only in case and spacing (tier 2)", () => {
    const v = verifyClaim(SAMPLE, {
      key: "pages", status: "confirmed", value: "5 pages", quote: "we   NEED five pages",
    });
    expect(v.tier).toBe(2);
  });

  it("rejects a fabricated quote to Missing", () => {
    const v = verifyClaim(SAMPLE, {
      key: "budget" as never, status: "confirmed", value: "$5,000",
      quote: "Budget is $5,000 confirmed",
    });
    expect(v.tier).toBeNull();
    expect(v.field.status).toBe("missing");
    expect(v.field.value).toBeNull();
  });
});

describe("pipeline", () => {
  it("returns all six mandatory fields with no extractor", async () => {
    const r = await runPipeline(SAMPLE);
    expect(r.fields.map((f) => f.key)).toEqual([...MANDATORY_KEYS]);
    expect(r.readiness.confirmed).toBe(0);
    expect(r.readiness.mandatory).toBe(6);
    for (const f of r.fields) expect(BriefField.safeParse(f).success).toBe(true);
  });

  it("counts confirmed fields toward readiness and rejects bad quotes", async () => {
    const extract: Extractor = async () => [
      { key: "pages", status: "confirmed", value: "5 pages", quote: "We need five pages" },
      { key: "timeline", status: "confirmed", value: "ASAP", quote: "quoted text not in source" },
    ];
    const r = await runPipeline(SAMPLE, extract);
    expect(r.readiness.confirmed).toBe(1);
    expect(r.readiness.ratio).toBeCloseTo(1 / 6);
    expect(r.rejected.map((x) => x.key)).toEqual(["timeline"]);
    const timeline = r.fields.find((f) => f.key === "timeline")!;
    expect(timeline.status).toBe("missing");
  });
});

describe("POST /api/brief", () => {
  it("returns 400 for an empty body", async () => {
    const res = await POST(new Request("http://x/api/brief", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "" }),
    }));
    expect(res.status).toBe(400);
  });

  it("returns a brief for valid text", async () => {
    const res = await POST(new Request("http://x/api/brief", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: SAMPLE }),
    }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.fields).toHaveLength(6);
    expect(json.readiness.mandatory).toBe(6);
  });
});
