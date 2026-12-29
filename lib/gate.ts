import { BriefField, type MandatoryKey, type Status } from "@/schema/briefField";

// Code decides certainty, not the model. A claim is only Confirmed or Unclear
// if its quote is found in the source text. Tiers are tried in order:
//   1. exact substring match
//   2. case- and whitespace-insensitive match
// Later tiers (typo tolerance, similarity threshold) are not implemented yet.
// A claim that fails every tier is rejected to Missing ("To be confirmed").

export type Claim = {
  key: MandatoryKey;
  status: Exclude<Status, "missing">;
  value: string;
  quote: string;
};

export type Verified = {
  field: BriefField;
  tier: 1 | 2 | null;
  rejectedReason?: string;
};

const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

export function verifyClaim(source: string, claim: Claim): Verified {
  const exact = source.indexOf(claim.quote);
  if (exact !== -1) {
    return {
      tier: 1,
      field: {
        key: claim.key,
        status: claim.status,
        value: claim.value,
        quote: claim.quote,
        offsets: [exact, exact + claim.quote.length],
      },
    };
  }

  const haystack = squash(source);
  const needle = squash(claim.quote);
  if (needle.length > 0) {
    const idx = haystack.indexOf(needle);
    if (idx !== -1) {
      // Offsets for a tier-2 match are approximate, so they are not reported.
      return {
        tier: 2,
        field: {
          key: claim.key,
          status: claim.status,
          value: claim.value,
          quote: claim.quote,
          offsets: null,
        },
      };
    }
  }

  return {
    tier: null,
    rejectedReason: `Quote not found in the request: "${claim.quote}"`,
    field: missingField(claim.key),
  };
}

export function missingField(key: string): BriefField {
  return { key, status: "missing", value: null, quote: null, offsets: null };
}
