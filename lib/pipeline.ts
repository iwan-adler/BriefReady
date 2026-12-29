import { BriefField, MANDATORY_KEYS, type MandatoryKey } from "@/schema/briefField";
import { scanCandidates, type Candidate } from "@/lib/absence";
import { verifyClaim, missingField, type Claim } from "@/lib/gate";

// Stage 3 (structured extraction) is an injected function. The language model
// call lives behind this interface so the team can swap providers without
// touching the gate. Aryan owns the model integration.
export type Extractor = (text: string, candidates: Candidate[]) => Promise<Claim[]>;

// Default extractor: makes no claims. Every slot therefore stays Missing,
// which is the safe output when no model is configured.
export const noopExtractor: Extractor = async () => [];

export type BriefResult = {
  fields: BriefField[];
  readiness: { confirmed: number; mandatory: number; ratio: number };
  rejected: { key: string; reason: string }[];
};

// Normalize: Unicode NFC only. Offsets returned by the gate index into this string.
export function normalize(text: string): string {
  return text.normalize("NFC");
}

export async function runPipeline(
  rawText: string,
  extract: Extractor = noopExtractor,
): Promise<BriefResult> {
  const text = normalize(rawText);

  // Stage 2: absence first.
  const { candidates, missingKeys } = scanCandidates(text);

  // Stage 3: extraction, only on slots that have candidate text.
  const claims = await extract(text, candidates);

  // Stage 4: code gate.
  const rejected: { key: string; reason: string }[] = [];
  const byKey = new Map<MandatoryKey, BriefField>();

  for (const claim of claims) {
    const v = verifyClaim(text, claim);
    if (v.tier === null) {
      rejected.push({ key: claim.key, reason: v.rejectedReason ?? "Rejected" });
    }
    byKey.set(claim.key, v.field);
  }

  // Any mandatory slot the scan or the gate did not resolve is Missing.
  for (const key of MANDATORY_KEYS) {
    if (!byKey.has(key)) byKey.set(key, missingField(key));
  }
  for (const key of missingKeys) byKey.set(key, missingField(key));

  const fields = MANDATORY_KEYS.map((k) => byKey.get(k)!);
  const confirmed = fields.filter((f) => f.status === "confirmed").length;

  return {
    fields,
    readiness: {
      confirmed,
      mandatory: MANDATORY_KEYS.length,
      ratio: confirmed / MANDATORY_KEYS.length,
    },
    rejected,
  };
}
