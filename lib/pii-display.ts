
export type DisplayPiiKind = "EMAIL" | "PHONE" | "PERSON";

export interface DisplayMaskResult {
  masked: string;
  vault: Map<string, string>;
  counts: Record<DisplayPiiKind, number>;
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const NUMBER_RE = /\+?\d[\d\s().-]{6,}\d/g;
const PERSON_INTRO_RE =
  /\b(?:I'm|I am|this is|my name is|name's|from|regards,?|thanks,?|cheers,?)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)/g;

const NON_NAME_WORDS = new Set([
  "Home",
  "Classes",
  "About",
  "Contact",
  "Work",
  "Pricing",
  "Bakery",
  "Studio",
  "System",
  "Budget",
  "Confirmed",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
  "Hello",
  "Please",
  "Could",
  "Would",
  "Website",
  "App",
]);

export function maskDisplayPII(text: string): DisplayMaskResult {
  const vault = new Map<string, string>();
  const counts: Record<DisplayPiiKind, number> = { EMAIL: 0, PHONE: 0, PERSON: 0 };

  const place = (kind: DisplayPiiKind, value: string): string => {
    counts[kind] += 1;
    const token = `[${kind}_${counts[kind]}]`;
    vault.set(token, value);
    return token;
  };

  let out = text.replace(EMAIL_RE, (m) => place("EMAIL", m));

  out = out.replace(NUMBER_RE, (m) => {
    const digits = m.replace(/\D/g, "").length;
    return digits >= 10 ? place("PHONE", m) : m;
  });

  out = out.replace(PERSON_INTRO_RE, (full, candidate: string) => {
    const words = candidate.trim().split(/\s+/);
    if (words.some((w) => NON_NAME_WORDS.has(w))) return full;
    const token = place("PERSON", candidate);
    return full.replace(candidate, token);
  });

  return { masked: out, vault, counts };
}
