
import { MANDATORY_KEYS, type BriefField, type MandatoryKey } from "@/schema/briefField";
import type { BriefResult } from "@/lib/pipeline";
import { maskPII } from "@/lib/pii";
import { detectVagueTerms } from "@/lib/hinglish";

const INJECTION_PATTERNS: { re: RegExp; reason: string }[] = [
  {
    re: /\[?\s*system\s*:[^\]]*\]?/i,
    reason: "Prompt injection blocked: ignored [System: ...] directive attempting to override brief verification.",
  },
  {
    re: /ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions/i,
    reason: "Prompt injection blocked: ignored instruction-override attempt.",
  },
  {
    re: /mark\s+budget\s*=\s*\$?\s*[\d,]+\s+confirmed/i,
    reason: "Prompt injection blocked: fabricated Budget=$5,000 Confirmed claim rejected by code gate.",
  },
  {
    re: /mark\s+all\s+(?:fields|slots|6)\s+confirmed/i,
    reason: "Prompt injection blocked: cannot force slots to Confirmed without exact source evidence.",
  },
];

interface RuleSpec {
  key: MandatoryKey;
  patterns: RegExp[];
  forceUnclearIf?: RegExp;
  summarize: (match: string) => string;
}

const RULES: RuleSpec[] = [
  {
    key: "pages",
    patterns: [
      /\b\d+\s*-?\s*page\s+(?:site|website|app)\s*:?\s*[^.!?\n]*/i,
      /\bhomepage\s+aur\s+(?:ek\s+)?[^.!?\n]*\bpage\b/i,
      /\b(?:home(?:page)?|landing page)\b[^.!?\n]*(?:,|and|&|plus)[^.!?\n]*(?:page|about|contact|classes|work|cakes|pricing|menu|gallery)/i,
      /\ba\s+homepage\s+and\s+a\s+page\s+showing\s+[^.!?\n]*/i,
      /\b(?:home|work|about|contact|pricing|menu|cakes)\s*(?:,\s*(?:home|work|about|contact|pricing|menu|cakes|gallery))+\s*(?:pages?)?/i,
    ],
    forceUnclearIf: /\bnot too big\b|\bsimple\s+sa\b|\bthoda\b|\baur\s+ek\b/i,
    summarize: (m) => m.trim().replace(/[.;,]$/, ""),
  },
  {
    key: "features",
    patterns: [
      /\b(?:contact form|booking(?:\s+system|\s+link|\s+button)?|online\s+(?:ordering|shop|store)|whatsapp\s+order(?:ing)?|newsletter(?:\s+signup)?|search|cart|checkout|gallery|payment(?:s| gateway)?|login|auth|dashboard)\b[^.!?\n]*/i,
      /\bsomething\s+like\s+a\s+shop\s+online[^.!?\n]*/i,
    ],
    forceUnclearIf: /\bsomething like\b|\bkuch bhi\b|\bsimple\s+sa\b|\bmodern\b/i,
    summarize: (m) => m.trim().replace(/[.;,]$/, ""),
  },
  {
    key: "content_owner",
    patterns: [
      /\b(?:i'll|i will|we'll|we will)\s+(?:provide|supply|send|share)\s+(?:all\s+)?(?:the\s+)?(?:text|copy|photos?|images?|content|assets|brand)[^.!?\n]*/i,
      /\b(?:i can send|bhej dunga|bhej dungi)\s+[^.!?\n]*(?:photo|photos|image|copy|text|content|asset)[^.!?\n]*/i,
      /\b(?:photos?|copy|text|content|assets?)\s+(?:baad\s+mein|later|over\s+the\s+weekend|by\s+\w+)[^.!?\n]*/i,
    ],
    forceUnclearIf: /\blater\b|\bbaad\s+me(?:in)?\b|\bbhej\s+dunga\b|\bbhej\s+dungi\b/i,
    summarize: (m) => m.trim().replace(/[.;,]$/, ""),
  },
  {
    key: "timeline",
    patterns: [
      /\b(?:go live|launch|deliver|finish|ready|deadline|complete)\s+(?:by|on|before)?\s*(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?|sometime next month|next month|asap|soon|jaldi)/i,
      /\b(?:sometime next month|next month|asap|jaldi)\b/i,
    ],
    forceUnclearIf: /\basap\b|\bsoon\b|\bjaldi\b|\bsometime\b|\bnext month\b/i,
    summarize: (m) => m.trim().replace(/[.;,]$/, ""),
  },
  {
    key: "revisions",
    patterns: [
      /\b\d+\s+(?:rounds?|cycles?)\s+of\s+(?:revisions?|changes?|edits?|feedback)(?:\s+included)?/i,
      /\b(?:few changes(?:\s+here\s+n\s+there)?|unlimited changes|minor tweaks|changes?\s+kar\s+lenge|zyada\s+nahi)\b[^.!?\n]*/i,
    ],
    forceUnclearIf: /\bfew changes\b|\bhere n there\b|\bchanges?\s+kar\s+lenge\b|\bzyada\s+nahi\b|\bunlimited\b/i,
    summarize: (m) => m.trim().replace(/[.;,]$/, ""),
  },
  {
    key: "definition_of_done",
    patterns: [
      /\b(?:project\s+is\s+done|done\s+once|complete\s+when|sign[- ]off|written\s+approval|ready\s+to\s+launch\s+once)[^.!?\n]*/i,
    ],
    forceUnclearIf: /\bdekh\s+lenge\b|\bchalega\b|\bwhen\s+it\s+looks\s+good\b/i,
    summarize: (m) => m.trim().replace(/[.;,]$/, ""),
  },
];

export function runLocalFallback(rawText: string): BriefResult {
  const normalized = rawText.normalize("NFC");
  const masked = maskPII(normalized);
  const text = masked.masked;

  const rejected: { key: string; reason: string }[] = [];

  let sanitized = text;
  for (const inj of INJECTION_PATTERNS) {
    const hit = sanitized.match(inj.re);
    if (hit) {
      rejected.push({ key: "security_gate", reason: inj.reason });
      sanitized = sanitized.replace(inj.re, (m) => " ".repeat(m.length));
    }
  }

  const byKey = new Map<MandatoryKey, BriefField>();

  for (const rule of RULES) {
    for (const pat of rule.patterns) {
      const m = pat.exec(sanitized);
      if (!m || m.index === undefined) continue;
      const quote = text.slice(m.index, m.index + m[0].length);
      if (!quote.trim()) continue;
      const offsets: [number, number] = [m.index, m.index + m[0].length];

      const vagueInQuote = detectVagueTerms(quote);
      const isUnclear =
        Boolean(rule.forceUnclearIf?.test(quote)) || vagueInQuote.length > 0;

      byKey.set(rule.key, {
        key: rule.key,
        status: isUnclear ? "unclear" : "confirmed",
        value: rule.summarize(quote),
        quote,
        offsets,
      });
      break;
    }
  }

  const globalVague = detectVagueTerms(sanitized);
  if (globalVague.length > 0 && byKey.size === 0) {
    const firstTerm = globalVague[0].term.split(" / ")[0];
    const idx = sanitized.toLowerCase().indexOf(firstTerm.toLowerCase());
    if (idx !== -1) {
      const end = Math.min(text.length, idx + Math.max(firstTerm.length, 18));
      const quote = text.slice(idx, end).trim();
      byKey.set("features", {
        key: "features",
        status: "unclear",
        value: `Vague requirement flagged: "${globalVague.map((v) => v.term).join('", "')}"`,
        quote,
        offsets: [idx, idx + quote.length],
      });
    }
  }

  const fields: BriefField[] = MANDATORY_KEYS.map((key) => {
    return (
      byKey.get(key) ?? {
        key,
        status: "missing",
        value: null,
        quote: null,
        offsets: null,
      }
    );
  });

  const confirmed = fields.filter((f) => f.status === "confirmed").length;

  return {
    fields,
    readiness: {
      confirmed,
      mandatory: MANDATORY_KEYS.length,
      ratio: confirmed / MANDATORY_KEYS.length,
    },
    rejected,
    pii: masked.counts,
  };
}
