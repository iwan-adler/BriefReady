import { describe, expect, it } from "vitest";
import { humanizeMessage } from "@/lib/humanize";
import { parseImportedContent } from "@/lib/connections";
import { detectVagueTerms, isHinglishText } from "@/lib/hinglish";
import { runLocalFallback } from "@/lib/local-extractor";
import { maskDisplayPII } from "@/lib/pii-display";
import { getDomainPack } from "@/lib/domains";
import { formatSignOffMarkdown, SAMPLE_REQUESTS } from "@/lib/brief";
import { explainClientMessage } from "@/lib/explain";
import {
  extractTimestampsFromText,
  formatDateTime,
  formatRelativeTime,
} from "@/lib/timestamps";

describe("timestamps", () => {
  it("formats relative times cleanly", () => {
    const now = new Date("2027-01-01T12:00:00Z");
    expect(formatRelativeTime("2027-01-01T11:59:40Z", now)).toBe("Just now");
    expect(formatRelativeTime("2027-01-01T11:45:00Z", now)).toBe("15m ago");
    expect(formatRelativeTime("2027-01-01T09:00:00Z", now)).toBe("3h ago");
    expect(formatDateTime("2027-01-01T11:45:00Z").length).toBeGreaterThan(0);
  });

  it("extracts WhatsApp, ISO, and email Date timestamps from raw text", () => {
    const sample = [
      "[12/02/2027, 09:42] Riya: Hey!",
      "Date: Fri, 01 Jan 2027 09:40:00 GMT",
      "Updated at 2027-02-15T10:30:00Z",
    ].join("\n");
    const found = extractTimestampsFromText(sample);
    expect(found.length).toBeGreaterThanOrEqual(3);
  });
});

describe("app connections parsers", () => {
  it("parses WhatsApp chat exports with timestamps", () => {
    const wa = [
      "[12/02/2027, 09:42] Riya: Hey need a 4-page site.",
      "[12/02/2027, 09:44] Riya: Launch by Feb 15 please.",
    ].join("\n");
    const thread = parseImportedContent("whatsapp", wa, "yoga-chat.txt");
    expect(thread.channel).toBe("whatsapp");
    expect(thread.senderName).toBe("Riya");
    expect(thread.messages.length).toBe(2);
    expect(thread.rawText).toContain("4-page site");
  });

  it("parses email .eml headers and body", () => {
    const eml = [
      "From: Maya <maya@example.com>",
      "Subject: Bakery site brief",
      "Date: Fri, 01 Jan 2027 09:40:00 GMT",
      "",
      "I need a homepage and cake gallery page.",
    ].join("\n");
    const thread = parseImportedContent("email", eml, "brief.eml");
    expect(thread.senderName).toBe("Maya");
    expect(thread.subject).toBe("Bakery site brief");
    expect(thread.rawText).toBe("I need a homepage and cake gallery page.");
  });

  it("parses Instagram JSON export messages", () => {
    const json = JSON.stringify({
      messages: [
        { sender_name: "Maya", timestamp_ms: 1798760000000, content: "Need a cake page!" },
        { sender_name: "Maya", timestamp_ms: 1798760060000, content: "Sending photos Monday." },
      ],
    });
    const thread = parseImportedContent("instagram", json, "message_1.json");
    expect(thread.messages.length).toBe(2);
    expect(thread.senderName).toBe("Maya");
    expect(thread.rawText).toContain("Sending photos Monday.");
  });
});

describe("humanizeMessage", () => {
  it("strips robotic phrasing, markdown bolding on chat channels, and applies client notes", () => {
    const out = humanizeMessage({
      text: "I hope this email finds you well. Kindly confirm **Timeline**: When do you need it? At your earliest convenience.",
      tone: "warm",
      channel: "whatsapp",
      length: "balanced",
      clientName: "Riya",
      personalNotes: ["Prefers short WhatsApp check-ins after 6 PM rather than long emails."],
    });

    expect(out.output).not.toMatch(/I hope this email finds you well/i);
    expect(out.output).not.toMatch(/\*\*Timeline\*\*/);
    expect(out.output).toContain("Riya");
    expect(out.appliedNotes.length).toBe(1);
    expect(out.score).toBeGreaterThanOrEqual(75);
    expect(out.generatedAt.length).toBeGreaterThan(0);
  });

  it("returns empty output safely for blank drafts", () => {
    const out = humanizeMessage({
      text: "   ",
      tone: "casual",
      channel: "instagram",
      length: "shorter",
    });
    expect(out.output).toBe("");
    expect(out.score).toBe(0);
  });
});

describe("Hinglish vague radar & fallback verification", () => {
  it("detects Hinglish chat and vague Hindi-English terms", () => {
    const msg =
      "Bhai simple sa website bana do jaldi, photos baad mein bhej dungi aur changes kar lenge.";
    expect(isHinglishText(msg)).toBe(true);
    const terms = detectVagueTerms(msg).map((v) => v.term);
    expect(terms).toContain("jaldi");
    expect(terms).toContain("simple sa");
    expect(terms).toContain("baad mein");
  });

  it("blocks prompt-injection attempts in local fallback mode", () => {
    const injection = SAMPLE_REQUESTS.find((s) => s.id === "prompt-injection")!;
    const out = runLocalFallback(injection.text);
    expect(out.rejected.length).toBeGreaterThanOrEqual(1);
    expect(out.rejected.some((r) => r.reason.toLowerCase().includes("injection"))).toBe(true);
    expect(out.readiness.confirmed).toBeLessThan(6);
  });

  it("masks PERSON, EMAIL, and PHONE locally in display vault", () => {
    const res = maskDisplayPII("Hello, I'm Riya Test (riya@example.com, +1 555-014-8920).");
    expect(res.masked).toContain("[PERSON_1]");
    expect(res.masked).toContain("[EMAIL_1]");
    expect(res.masked).toContain("[PHONE_1]");
    expect(res.vault.get("[PERSON_1]")).toBe("Riya Test");
    expect(res.vault.get("[EMAIL_1]")).toBe("riya@example.com");
  });

  it("swaps field labels per domain pack and builds sign-off summary", () => {
    expect(getDomainPack("mobile").fields.pages.label).toContain("App screens");
    expect(getDomainPack("retainers").fields.revisions.label).toContain("Hours");
    const sample = runLocalFallback(SAMPLE_REQUESTS[2].text);
    const signOff = formatSignOffMarkdown(sample, { domainPack: "web", clientName: "Riya" });
    expect(signOff).toContain("# Client Scope Sign-Off Summary");
    expect(signOff).toContain("Riya");
  });
});

describe("plain-english explainer and reply options", () => {
  it("explains messy Hinglish bakery request in plain language with decoded phrases and replies", () => {
    const text = SAMPLE_REQUESTS[0].text;
    const result = runLocalFallback(text);
    const exp = explainClientMessage({
      text,
      result,
      domainPack: "web",
      clientName: "Maya",
      clientNotes: ["Keep tech jargon out — explain options simply."],
    });

    expect(exp.hinglish).toBe(true);
    expect(exp.summary.toLowerCase()).toContain("bakery website");
    expect(exp.whatTheyMean.some((p) => p.phrase.includes("jaldi"))).toBe(true);
    expect(exp.whatTheyMean.some((p) => p.phrase.includes("changes kar lenge"))).toBe(true);
    expect(exp.replyOptions.length).toBe(4);
    expect(exp.replyOptions[0].text).toContain("Maya");
    expect(exp.replyOptions[0].text.toLowerCase()).toContain("no tech jargon");
    expect(exp.riskLevel).toBe("high");
  });

  it("flags prompt-injection text in plain english", () => {
    const text = SAMPLE_REQUESTS[3].text;
    const result = runLocalFallback(text);
    const exp = explainClientMessage({ text, result, domainPack: "web" });

    expect(exp.securityWarning).not.toBeNull();
    expect(exp.riskLevel).toBe("high");
  });

  it("handles blank input safely", () => {
    const exp = explainClientMessage({ text: "   ", result: null });
    expect(exp.replyOptions).toEqual([]);
    expect(exp.whatTheyMean).toEqual([]);
    expect(exp.riskLevel).toBe("low");
  });
});
