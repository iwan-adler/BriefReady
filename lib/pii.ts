
export type PiiKind = "EMAIL" | "PHONE";

export type MaskResult = {
  masked: string;
  vault: Map<string, string>;
  counts: Record<PiiKind, number>;
};

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const NUMBER = /\+?\d[\d\s().-]{6,}\d/g;

const MIN_DIGITS = 10;

export function maskPII(text: string): MaskResult {
  const vault = new Map<string, string>();
  const counts: Record<PiiKind, number> = { EMAIL: 0, PHONE: 0 };

  const place = (kind: PiiKind, value: string): string => {
    counts[kind] += 1;
    const token = `[${kind}_${counts[kind]}]`;
    vault.set(token, value);
    return token;
  };

  let out = text.replace(EMAIL, (m) => place("EMAIL", m));

  out = out.replace(NUMBER, (m) => {
    const digits = m.replace(/\D/g, "").length;
    return digits >= MIN_DIGITS ? place("PHONE", m) : m;
  });

  return { masked: out, vault, counts };
}
