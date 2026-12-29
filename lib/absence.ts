import { MANDATORY_KEYS, type MandatoryKey } from "@/schema/briefField";

// Absence-first: before any model runs, a deterministic scan decides which
// mandatory slots have any candidate text at all. A slot with no candidate
// is Missing, and the model is never asked to invent it.
const CANDIDATE_PATTERNS: Record<MandatoryKey, RegExp> = {
  pages: /\b(pages?|home|about|contact|sections?|screens?)\b/i,
  features: /\b(features?|forms?|gallery|booking|login|shop|cart|search|blog)\b/i,
  content_owner: /\b(content|copy|text|photos?|images?|provide|supply|will send)\b/i,
  timeline: /\b(deadline|due|by\s+\w+|launch|weeks?|days?|asap|quickly|timeline|date)\b/i,
  revisions: /\b(revisions?|rounds? of changes|edits?|changes)\b/i,
  definition_of_done: /\b(done|complete|finished|accept(ed|ance)?|sign[- ]?off|approved?)\b/i,
};

export type Candidate = { key: MandatoryKey; sentence: string; start: number; end: number };

// Split into sentences while keeping UTF-16 offsets into the original text.
export function splitSentences(text: string): { sentence: string; start: number; end: number }[] {
  const out: { sentence: string; start: number; end: number }[] = [];
  const re = /[^.!?\n]+[.!?]?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lead = raw.indexOf(trimmed);
    const start = m.index + lead;
    out.push({ sentence: trimmed, start, end: start + trimmed.length });
  }
  return out;
}

export function scanCandidates(text: string): {
  candidates: Candidate[];
  missingKeys: MandatoryKey[];
} {
  const sentences = splitSentences(text);
  const candidates: Candidate[] = [];
  const missingKeys: MandatoryKey[] = [];
  for (const key of MANDATORY_KEYS) {
    const hits = sentences.filter((s) => CANDIDATE_PATTERNS[key].test(s.sentence));
    if (hits.length === 0) {
      missingKeys.push(key);
      continue;
    }
    for (const h of hits) candidates.push({ key, ...h });
  }
  return { candidates, missingKeys };
}
