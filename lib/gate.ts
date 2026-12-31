import { partial_ratio } from "fuzzball";
import { BriefField, type MandatoryKey, type Status } from "@/schema/briefField";


export type Claim = {
  key: MandatoryKey;
  status: Exclude<Status, "missing">;
  value: string;
  quote: string;
};

export type Verified = {
  field: BriefField;
  tier: 1 | 2 | 3 | 4 | null;
  rejectedReason?: string;
};

export const TYPO_THRESHOLD = 95;
export const SIMILARITY_THRESHOLD = 90;

const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

function accepted(claim: Claim, tier: 1 | 2 | 3 | 4, offsets: [number, number] | null): Verified {
  return {
    tier,
    field: {
      key: claim.key,
      status: claim.status,
      value: claim.value,
      quote: claim.quote,
      offsets,
    },
  };
}

export function verifyClaim(source: string, claim: Claim): Verified {
  const quote = claim.quote.trim();
  if (quote.length === 0) {
    return rejected(claim, "Empty quote");
  }

  const exact = source.indexOf(quote);
  if (exact !== -1) {
    return accepted(claim, 1, [exact, exact + quote.length]);
  }

  const haystack = squash(source);
  const needle = squash(quote);
  if (haystack.includes(needle)) {
    return accepted(claim, 2, null);
  }

  if (needle.length >= 4) {
    const score = partial_ratio(needle, haystack);
    if (score >= TYPO_THRESHOLD) return accepted(claim, 3, null);
    if (score >= SIMILARITY_THRESHOLD) return accepted(claim, 4, null);
  }

  return rejected(claim, `Quote not found in the request: "${claim.quote}"`);
}

function rejected(claim: Claim, reason: string): Verified {
  return { tier: null, rejectedReason: reason, field: missingField(claim.key) };
}

export function missingField(key: string): BriefField {
  return { key, status: "missing", value: null, quote: null, offsets: null };
}
