import { describe, it, expect, vi } from "vitest";
import { verifyClaim, type Claim } from "@/lib/gate";
import { maskPII } from "@/lib/pii";
import { runPipeline } from "@/lib/pipeline";

const SOURCE = "We need a contact form on the site. Launch by 1 March.";

const claim = (quote: string): Claim => ({
  key: "features",
  status: "confirmed",
  value: "contact form",
  quote,
});

describe("gate tiers 3 to 5", () => {
  it("tier 1: exact quote keeps offsets", () => {
    const v = verifyClaim(SOURCE, claim("contact form"));
    expect(v.tier).toBe(1);
    expect(v.field.offsets).not.toBeNull();
  });

  it("a one-letter typo is accepted as a fuzzy match without offsets", () => {
    const v = verifyClaim(SOURCE, claim("contct form"));
    expect([3, 4]).toContain(v.tier);
    expect(v.field.offsets).toBeNull();
    expect(v.field.quote).toBe("contct form");
  });

  it("tier 4: a close paraphrase above 0.90 is accepted", () => {
    const v = verifyClaim(SOURCE, claim("contact forms on the site"));
    expect([3, 4]).toContain(v.tier);
    expect(v.field.offsets).toBeNull();
  });

  it("tier 5: an unrelated quote is rejected to Missing", () => {
    const v = verifyClaim(SOURCE, claim("a mobile app with payments"));
    expect(v.tier).toBeNull();
    expect(v.field.status).toBe("missing");
    expect(v.rejectedReason).toContain("not found");
  });

  it("rejects very short fuzzy quotes, which match too easily", () => {
    const v = verifyClaim(SOURCE, claim("xyz"));
    expect(v.tier).toBeNull();
  });
});

describe("PII shield", () => {
  it("masks an email address", () => {
    const r = maskPII("Email me at jane.doe@example.com today");
    expect(r.masked).toBe("Email me at [EMAIL_1] today");
    expect(r.vault.get("[EMAIL_1]")).toBe("jane.doe@example.com");
    expect(r.counts.EMAIL).toBe(1);
  });

  it("masks a phone number with 10 or more digits", () => {
    const r = maskPII("Call +91 98765 43210 before Friday");
    expect(r.masked).toBe("Call [PHONE_1] before Friday");
    expect(r.counts.PHONE).toBe(1);
  });

  it("keeps dates and money amounts for the timeline and budget slots", () => {
    const text = "Launch on 2026-03-01 for $5,000 total";
    const r = maskPII(text);
    expect(r.masked).toBe(text);
    expect(r.counts).toEqual({ EMAIL: 0, PHONE: 0 });
  });
});

describe("pipeline PII handling", () => {
  it("never passes a raw email or phone number to the extractor", async () => {
    const text = "Contact jane.doe@example.com or +91 98765 43210. We need 5 pages.";
    const seen: string[] = [];
    const extract = vi.fn(async (t: string) => {
      seen.push(t);
      return [];
    });

    const result = await runPipeline(text, extract);

    expect(seen[0]).not.toContain("jane.doe@example.com");
    expect(seen[0]).not.toContain("98765");
    expect(seen[0]).toContain("[EMAIL_1]");
    expect(result.pii).toEqual({ EMAIL: 1, PHONE: 1 });
  });
});
