
export interface VagueMatch {
  term: string;
  language: "en" | "hinglish";
  reason: string;
}

const VAGUE_PATTERNS: { re: RegExp; term: string; language: "en" | "hinglish"; reason: string }[] = [
  { re: /\basap\b/i, term: "ASAP", language: "en", reason: "No exact deadline date" },
  { re: /\bmodern\b/i, term: "modern", language: "en", reason: "Subjective visual style" },
  { re: /\bsimple\b/i, term: "simple", language: "en", reason: "Ambiguous scope complexity" },
  { re: /\bclean\b/i, term: "clean", language: "en", reason: "Subjective design descriptor" },
  { re: /\bsoon\b/i, term: "soon", language: "en", reason: "No target launch date" },
  { re: /\bsometime next month\b/i, term: "sometime next month", language: "en", reason: "Approximate timeframe" },
  { re: /\bnext month\b/i, term: "next month", language: "en", reason: "Missing exact date" },
  { re: /\bfew changes\b/i, term: "few changes", language: "en", reason: "No revision cap number" },
  { re: /\bhere n there\b/i, term: "here n there", language: "en", reason: "Open-ended change scope" },
  { re: /\bflexible\b/i, term: "flexible", language: "en", reason: "Unbounded timeline or scope" },
  { re: /\broughly\b/i, term: "roughly", language: "en", reason: "Estimate needs confirmation" },
  { re: /\bclassy\b/i, term: "classy", language: "en", reason: "Subjective aesthetic target" },
  { re: /\bnot too big\b/i, term: "not too big", language: "en", reason: "Undefined page/screen count" },

  { re: /\bjaldi\b/i, term: "jaldi", language: "hinglish", reason: "Urgent but no exact date" },
  { re: /\bthoda\b|\bthodi\b/i, term: "thoda", language: "hinglish", reason: "Vague sizing or effort" },
  { re: /\bsimple\s+sa\b/i, term: "simple sa", language: "hinglish", reason: "Undefined complexity" },
  { re: /\bbaad\s+mein\b|\bbaad\s+me\b/i, term: "baad mein", language: "hinglish", reason: "Deferred asset or decision" },
  { re: /\bdekh\s+lenge\b|\bdekh\s+lena\b/i, term: "dekh lenge", language: "hinglish", reason: "Unconfirmed requirement" },
  { re: /\bchalega\b/i, term: "chalega", language: "hinglish", reason: "Soft agreement, confirm details" },
  { re: /\bmast\b|\bbadhiya\b/i, term: "mast / badhiya", language: "hinglish", reason: "Subjective style goal" },
  { re: /\bkuch\s+bhi\b/i, term: "kuch bhi", language: "hinglish", reason: "Unbounded feature expectation" },
  { re: /\bzyada\s+nahi\b|\bjyada\s+nahi\b/i, term: "zyada nahi", language: "hinglish", reason: "No exact cap specified" },
  { re: /\bbanao\b|\bbana\s+do\b/i, term: "bana do", language: "hinglish", reason: "Informal ask — lock exact deliverables" },
  { re: /\bkar\s+do\b|\bkar\s+dena\b/i, term: "kar do", language: "hinglish", reason: "Informal ask — confirm scope" },
  { re: /\bchanges?\s+kar\s+lenge\b/i, term: "changes kar lenge", language: "hinglish", reason: "No revision limit set" },
  { re: /\bbhej\s+dunga\b|\bbhej\s+dungi\b/i, term: "bhej dunga", language: "hinglish", reason: "No asset delivery deadline" },
];

export function detectVagueTerms(text: string): VagueMatch[] {
  const seen = new Set<string>();
  const matches: VagueMatch[] = [];
  for (const p of VAGUE_PATTERNS) {
    if (p.re.test(text) && !seen.has(p.term)) {
      seen.add(p.term);
      matches.push({ term: p.term, language: p.language, reason: p.reason });
    }
  }
  return matches;
}

export function isHinglishText(text: string): boolean {
  const hinglishRe =
    /\b(hai|hain|nahi|kar|karna|karni|karo|banao|bana|bhej|dunga|dungi|jaldi|thoda|thodi|baad\s+me(?:in)?|dekh\s+lenge|chalega|mast|badhiya|bhai|yaar|apna|meri|mera|chahiye|wala|wali|rahega|zyada|jyada|kuch|sab|abhi)\b/gi;
  const hits = text.match(hinglishRe) ?? [];
  return hits.length >= 2;
}
