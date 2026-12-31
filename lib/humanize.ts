
import type { ChannelId, MessageTone } from "@/lib/clients";
import { isHinglishText } from "@/lib/hinglish";

export type HumanizeLength = "shorter" | "balanced" | "detailed";

export interface HumanizeRequest {
  text: string;
  tone: MessageTone;
  channel: ChannelId;
  length: HumanizeLength;
  clientName?: string;
  personalNotes?: string[];
  variation?: number;
}

export interface HumanizeResult {
  output: string;
  score: number;
  changes: string[];
  appliedNotes: string[];
  mode: "local" | "llm";
  generatedAt: string;
}

const ROBOTIC_REPLACEMENTS: [RegExp, string, string][] = [
  [/\bI hope this (?:email|message) finds you well[.!,]?\s*/gi, "", "Removed canned opener"],
  [/\bPlease be advised that\s*/gi, "", "Removed stiff phrasing"],
  [/\bAt your earliest convenience\b/gi, "whenever you get a chance", "Softened robotic CTA"],
  [/\bKindly confirm\b/gi, "Can you confirm", "Replaced formal phrasing"],
  [/\bKindly\s+/gi, "Could you ", "Replaced formal phrasing"],
  [/\bDo not hesitate to\s+/gi, "Feel free to ", "Naturalized closing"],
  [/\bPlease do not hesitate\s+/gi, "Feel free ", "Naturalized closing"],
  [/\bIn order to\s+/gi, "To ", "Tightened filler"],
  [/\bAdditionally,\s*/gi, "Also, ", "Simplified transition"],
  [/\bFurthermore,\s*/gi, "Plus, ", "Simplified transition"],
  [/\bHowever,\s*/gi, "That said, ", "Naturalized transition"],
  [/\bregarding\b/gi, "about", "Plain-language swap"],
  [/\bcommence\b/gi, "start", "Plain-language swap"],
  [/\bfinalize scope, timeline, and pricing\b/gi, "lock in the scope, timeline, and quote", "Conversational tone"],
  [/\bOnce these are confirmed, I can\b/gi, "Once you share those, I'll", "Added natural contractions"],
  [/\bThanks for sending this over! Before I put together a quote, could you confirm a few details\?/gi, "Thanks for reaching out! Just a few quick things so I can quote this accurately:", "Warmer intro"],
];

const CONTRACTIONS: [RegExp, string][] = [
  [/\bI will\b/g, "I'll"],
  [/\bI am\b/g, "I'm"],
  [/\bI would\b/g, "I'd"],
  [/\byou are\b/g, "you're"],
  [/\bwe will\b/g, "we'll"],
  [/\bwe are\b/g, "we're"],
  [/\bit is\b/g, "it's"],
  [/\bthat is\b/g, "that's"],
  [/\bdo not\b/g, "don't"],
  [/\bcannot\b/g, "can't"],
  [/\bwill not\b/g, "won't"],
  [/\blet us\b/g, "let's"],
];

function extractNoteTouch(note: string, tone: MessageTone): { opener?: string; closer?: string } {
  const lower = note.toLowerCase();
  if (lower.includes("whatsapp") || lower.includes("after 6")) {
    return { closer: "No rush — happy to pick this up on WhatsApp whenever you're free later." };
  }
  if (lower.includes("bullet")) {
    return { opener: "Keeping this quick and scannable:" };
  }
  if (lower.includes("anniversary") || lower.includes("event") || lower.includes("launch")) {
    const phrase =
      tone === "casual"
        ? "Excited to get this live in time for the big launch!"
        : "Would love to get everything smoothly lined up ahead of your launch.";
    return { opener: phrase };
  }
  if (lower.includes("jargon") || lower.includes("simply") || lower.includes("simple")) {
    return { closer: "Happy to walk through any of these in plain English with no tech jargon." };
  }
  if (lower.includes("sunday") || lower.includes("monday") || lower.includes("weekend") || lower.includes("photo")) {
    return { closer: "If photos or copy are coming in over the weekend, Monday works great too." };
  }
  if (lower.includes("budget") || lower.includes("price") || lower.includes("range")) {
    return { closer: "Once you confirm, I'll send back a clear price range right away." };
  }
  if (lower.includes("meetup") || lower.includes("coffee") || lower.includes("skip")) {
    return { opener: "Good catching up again —" };
  }
  const clean = note.trim().replace(/\.$/, "");
  if (clean.length > 0 && clean.length <= 90) {
    return { closer: `Keeping in mind: ${clean}.` };
  }
  return {};
}

function getGreeting(tone: MessageTone, channel: ChannelId, clientName?: string, variation = 0): string {
  const name = clientName?.trim();
  const isShortChannel = channel === "whatsapp" || channel === "instagram" || channel === "slack" || channel === "discord";

  const pools: Record<MessageTone, string[]> = {
    warm: name
      ? [`Hey ${name}!`, `Hi ${name},`, `Hey ${name} — hope your week's going well!`]
      : ["Hey!", "Hi there,", "Hope your week's going well!"],
    casual: name
      ? [`Hey ${name}!`, `Yo ${name},`, `Hiya ${name},`]
      : ["Hey!", "Hey there!", "Quick note —"],
    direct: name
      ? [`Hi ${name},`, `${name} —`]
      : ["Hi,", "Quick check —"],
    professional: name
      ? [`Hi ${name},`, `Hello ${name},`]
      : ["Hi there,", "Hello,"],
  };

  const pool = isShortChannel && tone === "professional"
    ? (name ? [`Hi ${name},`, `Hey ${name},`] : ["Hi,"])
    : pools[tone];
  return pool[variation % pool.length];
}

function getSignOff(tone: MessageTone, channel: ChannelId, variation = 0): string {
  if (channel === "whatsapp" || channel === "instagram" || channel === "discord") {
    const quick = ["Let me know what you think!", "Just reply whenever you're free.", "Sounds good?"];
    return tone === "direct" ? "Send those over when ready and I'll quote." : quick[variation % quick.length];
  }
  if (channel === "slack") {
    return tone === "direct" ? "Drop answers here and I'll lock the quote." : "Drop those here whenever you have a minute!";
  }
  const pools: Record<MessageTone, string[]> = {
    warm: ["Looking forward to hearing back,\nTalk soon!", "Thanks so much — talk soon!"],
    casual: ["Cheers,\nLet me know!", "Speak soon!"],
    direct: ["Once confirmed, I'll send the quote over.\nThanks!", "Send those over and I'll share the quote."],
    professional: ["Best,", "Thanks again,"],
  };
  return pools[tone][variation % pools[tone].length];
}

export function humanizeMessage(req: HumanizeRequest): HumanizeResult {
  const changes = new Set<string>();
  const appliedNotes: string[] = [];
  const variation = req.variation ?? 0;

  let body = req.text.trim();
  if (!body) {
    return {
      output: "",
      score: 0,
      changes: [],
      appliedNotes: [],
      mode: "local",
      generatedAt: new Date().toISOString(),
    };
  }

  if (req.channel === "whatsapp" || req.channel === "instagram" || req.channel === "linkedin") {
    if (/\*\*[^*]+\*\*/.test(body)) {
      body = body.replace(/\*\*([^*]+)\*\*/g, "$1");
      changes.add(`Removed markdown bolding for ${req.channel}`);
    }
  }

  for (const [pattern, replacement, label] of ROBOTIC_REPLACEMENTS) {
    if (pattern.test(body)) {
      body = body.replace(pattern, replacement);
      changes.add(label);
    }
  }

  let contracted = false;
  if (req.tone !== "professional" || req.channel !== "email") {
    for (const [pattern, replacement] of CONTRACTIONS) {
      if (pattern.test(body)) {
        body = body.replace(pattern, replacement);
        contracted = true;
      }
    }
  }
  if (contracted) changes.add("Added natural contractions");

  const lines = body
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (req.length === "shorter" && lines.length > 4) {
    body = lines
      .map((l) => l.replace(/^\d+\.\s*([A-Za-z &]+?)(?:\s*\([^)]*\))?:\s*/, "- $1: "))
      .slice(0, 6)
      .join("\n");
    changes.add("Tightened into shorter bullets");
  } else if (req.length === "detailed") {
    body = lines.join("\n\n");
    changes.add("Added breathing room between points");
  } else {
    body = lines.join("\n");
  }

  if (req.channel === "whatsapp" || req.channel === "instagram" || req.channel === "slack") {
    if (/^\d+\./m.test(body)) {
      body = body.replace(/^\d+\.\s*/gm, "• ");
      changes.add(`Formatted list for ${req.channel}`);
    }
  }

  const noteOpeners: string[] = [];
  const noteClosers: string[] = [];
  for (const note of req.personalNotes ?? []) {
    if (!note.trim()) continue;
    const touch = extractNoteTouch(note, req.tone);
    if (touch.opener) noteOpeners.push(touch.opener);
    if (touch.closer) noteClosers.push(touch.closer);
    appliedNotes.push(note.trim());
  }
  if (appliedNotes.length > 0) {
    changes.add(`Personalized with ${appliedNotes.length} client note${appliedNotes.length === 1 ? "" : "s"}`);
  }

  const startsWithGreeting = /^(hey|hi|hello|yo|hiya|thanks)\b/i.test(body);
  const parts: string[] = [];
  const hinglish = isHinglishText(req.text) && req.channel === "whatsapp" && req.tone !== "professional";

  if (!startsWithGreeting) {
    parts.push(
      hinglish
        ? req.clientName?.trim()
          ? `Hey ${req.clientName.trim()}!`
          : "Hey!"
        : getGreeting(req.tone, req.channel, req.clientName, variation),
    );
    changes.add(hinglish ? "Matched Hinglish WhatsApp vibe" : `Matched ${req.tone} ${req.channel} greeting`);
  } else if (req.clientName?.trim() && !body.toLowerCase().includes(req.clientName.trim().toLowerCase())) {
    body = body.replace(/^(Thanks|Hey|Hi|Hello)[!,]?/i, `Hey ${req.clientName.trim()},`);
    changes.add(`Addressed ${req.clientName.trim()} by name`);
  }

  if (hinglish) {
    body = body.replace(/Before I put together a quote, could you confirm a few details\?/i, "Quote accurate rakhne ke liye bas ye thodi si details confirm kar do:");
    changes.add("Adapted diplomatic Hinglish tone");
  }

  parts.push(body);

  if (noteOpeners.length > 0) {
    parts.push(noteOpeners[0]);
  }

  if (noteClosers.length > 0) {
    parts.push(noteClosers[0]);
  }

  const hasClosing = /(talk soon|cheers|best,|thanks again|let me know|reply whenever|drop those|send those)/i.test(
    parts[parts.length - 1],
  );
  if (!hasClosing) {
    parts.push(getSignOff(req.tone, req.channel, variation));
  }

  const output = parts.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();

  let score = 68;
  if (changes.size > 0) score += Math.min(18, changes.size * 4);
  if (appliedNotes.length > 0) score += Math.min(8, appliedNotes.length * 4);
  if (!/\b(I hope this email|kindly|please be advised|commence|furthermore|additionally)\b/i.test(output)) {
    score += 4;
  }
  score = Math.min(98, Math.max(55, score));

  return {
    output,
    score,
    changes: Array.from(changes),
    appliedNotes,
    mode: "local",
    generatedAt: new Date().toISOString(),
  };
}
