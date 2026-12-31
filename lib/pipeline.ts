import { BriefField, MANDATORY_KEYS, type MandatoryKey } from "@/schema/briefField";
import { scanCandidates, type Candidate } from "@/lib/absence";
import { verifyClaim, missingField, type Claim } from "@/lib/gate";
import { maskPII, type PiiKind } from "@/lib/pii";

export type Extractor = (text: string, candidates: Candidate[]) => Promise<Claim[]>;

export const noopExtractor: Extractor = async () => [];

export type BriefResult = {
  fields: BriefField[];
  readiness: { confirmed: number; mandatory: number; ratio: number };
  rejected: { key: string; reason: string }[];
  pii: Record<PiiKind, number>;
};

export function normalize(text: string): string {
  return text.normalize("NFC");
}

export async function runPipeline(
  rawText: string,
  extract: Extractor = noopExtractor,
): Promise<BriefResult> {
  const masked = maskPII(normalize(rawText));
  const text = masked.masked;

  const { candidates, missingKeys } = scanCandidates(text);

  const claims = await extract(text, candidates);

  const rejected: { key: string; reason: string }[] = [];
  const byKey = new Map<MandatoryKey, BriefField>();

  for (const claim of claims) {
    const v = verifyClaim(text, claim);
    if (v.tier === null) {
      rejected.push({ key: claim.key, reason: v.rejectedReason ?? "Rejected" });
    }
    byKey.set(claim.key, v.field);
  }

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
    pii: masked.counts,
  };
}
