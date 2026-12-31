import type { ChannelId, MessageTone } from "@/lib/clients";
import type { DomainPackId } from "@/lib/domains";
import { getFieldMeta } from "@/lib/brief";
import { detectVagueTerms, isHinglishText } from "@/lib/hinglish";
import { humanizeMessage } from "@/lib/humanize";
import type { BriefResult } from "@/lib/pipeline";

export interface DecodedPhrase {
  phrase: string;
  plainMeaning: string;
  risk: "info" | "watch";
}

export interface ReplyOption {
  id: string;
  label: string;
  bestFor: string;
  tone: MessageTone;
  text: string;
  score: number;
}

export interface ClientExplanation {
  summary: string;
  riskLevel: "low" | "medium" | "high";
  riskNote: string;
  hinglish: boolean;
  whatTheyMean: DecodedPhrase[];
  clearPoints: string[];
  openQuestions: string[];
  securityWarning: string | null;
  replyOptions: ReplyOption[];
}

export interface ExplainInput {
  text: string;
  result: BriefResult | null;
  domainPack?: DomainPackId;
  clientName?: string;
  clientNotes?: string[];
  channel?: ChannelId;
}

const PHRASE_DECODERS: { re: RegExp; phrase: string; plainMeaning: string; risk: "info" | "watch" }[] = [
  {
    re: /\basap\b/i,
    phrase: "asap",
    plainMeaning: "they want it fast, but haven't given an actual calendar date yet.",
    risk: "watch",
  },
  {
    re: /\bjaldi\b/i,
    phrase: "jaldi",
    plainMeaning: "they're in a hurry, but there's no confirmed deadline date.",
    risk: "watch",
  },
  {
    re: /\bmodern\b|\bclean\b|\bclassy\b/i,
    phrase: "modern / clean / classy",
    plainMeaning: "means different things to everyone — ask for 1–2 example sites they like.",
    risk: "watch",
  },
  {
    re: /\bmast\b|\bbadhiya\b/i,
    phrase: "mast / badhiya",
    plainMeaning: "they want it to look great, so ask for reference links to avoid guesswork.",
    risk: "watch",
  },
  {
    re: /\bsimple\s+sa\b|\bsimple\b/i,
    phrase: "simple",
    plainMeaning: "usually means 'keep it easy and affordable' — still confirm exact pages and features.",
    risk: "watch",
  },
  {
    re: /\bthoda\b|\bthodi\b/i,
    phrase: "thoda",
    plainMeaning: "they're softening the ask, which can hide bigger work than it sounds.",
    risk: "watch",
  },
  {
    re: /\bfew changes\b|\bhere n there\b|\bminor tweaks\b/i,
    phrase: "a few changes",
    plainMeaning: "open-ended edits — agree on a fixed number of revision rounds (e.g. 2).",
    risk: "watch",
  },
  {
    re: /\bchanges?\s+kar\s+lenge\b/i,
    phrase: "changes kar lenge",
    plainMeaning: "they expect tweaks as you go — set a clear cap before starting.",
    risk: "watch",
  },
  {
    re: /\bas we go\b/i,
    phrase: "as we go",
    plainMeaning: "decisions aren't made yet, which often delays launch and expands scope.",
    risk: "watch",
  },
  {
    re: /\bbaad\s+me(?:in)?\b|\bbhej\s+dunga\b|\bbhej\s+dungi\b/i,
    phrase: "baad mein / bhej dunga",
    plainMeaning: "photos or copy will come later — tie your deadline to when they send them.",
    risk: "watch",
  },
  {
    re: /\bdekh\s+lenge\b|\bdekh\s+lena\b/i,
    phrase: "dekh lenge",
    plainMeaning: "they haven't decided yet — don't lock a fixed date or price on this item.",
    risk: "watch",
  },
  {
    re: /\bchalega\b/i,
    phrase: "chalega",
    plainMeaning: "casual okay, not a firm sign-off — restate the detail in writing.",
    risk: "info",
  },
  {
    re: /\bkuch\s+bhi\b|\bzyada\s+nahi\b|\bjyada\s+nahi\b/i,
    phrase: "kuch bhi / zyada nahi",
    plainMeaning: "loose expectations that can grow later — list exactly what's included.",
    risk: "watch",
  },
  {
    re: /\bunlimited\b/i,
    phrase: "unlimited",
    plainMeaning: "high scope-creep risk — push back and cap revision rounds clearly.",
    risk: "watch",
  },
  {
    re: /\bsometime next month\b|\bnext month\b|\bsoon\b/i,
    phrase: "soon / next month",
    plainMeaning: "approximate timeframe — confirm a real launch date before scheduling.",
    risk: "watch",
  },
  {
    re: /\bwritten\s+sign[- ]off\b|\bsign[- ]off\b/i,
    phrase: "sign-off",
    plainMeaning: "they clearly defined when the project counts as finished — that's a good sign.",
    risk: "info",
  },
];

const PLAIN_FIELD_PROMPTS: Record<string, string> = {
  pages: "exact number of pages or screens included",
  features: "must-have features (forms, booking, payments, ordering)",
  content_owner: "who writes the copy and sends photos/assets (and by when)",
  timeline: "a real target launch date",
  revisions: "how many rounds of edits are included before extra billing",
  definition_of_done: "what counts as finished and signed off",
};

function detectProjectSubject(text: string, domainPack: DomainPackId): string {
  const lower = text.toLowerCase();
  if (/\bbakery\b|\bcake\b/.test(lower)) return "a bakery website";
  if (/\byoga\b|\bstudio\b/.test(lower)) return "a studio website refresh";
  if (/\bportfolio\b/.test(lower)) return "a portfolio website redesign";
  if (/\bshop\b|\bstore\b|\be-?commerce\b|\bcart\b|\bcheckout\b/.test(lower)) {
    return "an online store";
  }
  if (/\bbooking\b/.test(lower)) return "a site with booking built in";
  if (/\bapp\b/.test(lower) || domainPack === "mobile") return "a mobile app project";
  if (domainPack === "uiux") return "a ui/ux design project";
  if (domainPack === "retainers") return "an ongoing retainer";
  if (/\bwebsite\b|\bsite\b|\bhomepage\b|\blanding\b/.test(lower)) return "a website";
  return "a new project";
}

function buildPlainSummary(
  text: string,
  result: BriefResult | null,
  domainPack: DomainPackId,
  hinglish: boolean,
  openCount: number,
  confirmedCount: number,
): string {
  const subject = detectProjectSubject(text, domainPack);
  const lower = text.toLowerCase();
  const hasHurry = /\basap\b|\bjaldi\b|\bsoon\b|\bmonth end\b/.test(lower);
  const deferredAssets = /\blater\b|\bbaad\s+me(?:in)?\b|\bas we go\b|\bbhej\s+dunga\b|\bbhej\s+dungi\b/.test(lower);
  const openRevs = /\bfew changes\b|\bhere n there\b|\bchanges?\s+kar\s+lenge\b|\bunlimited\b|\brevisions as we go\b/.test(lower);

  const pieces: string[] = [];
  if (hinglish) {
    pieces.push(`In plain English, they're asking for ${subject} (sent in casual Hinglish).`);
  } else {
    pieces.push(`In plain English, they're asking for ${subject}.`);
  }

  if (result && confirmedCount === 6 && openCount === 0) {
    pieces.push("They've spelled out every key detail clearly, so you have enough to quote confidently.");
    return pieces.join(" ");
  }

  const caveats: string[] = [];
  if (hasHurry) caveats.push("they want it fast without naming a firm date");
  if (deferredAssets) caveats.push("they haven't gathered the photos or text yet");
  if (openRevs) caveats.push("they haven't put a cap on revisions");

  if (caveats.length > 0) {
    const joined =
      caveats.length === 1
        ? caveats[0]
        : caveats.length === 2
          ? `${caveats[0]} and ${caveats[1]}`
          : `${caveats[0]}, ${caveats[1]}, and ${caveats[2]}`;
    pieces.push(`The catch: ${joined}.`);
  } else if (openCount >= 4) {
    pieces.push("Right now it's mostly a rough idea — too many essentials are still unconfirmed to price accurately.");
  } else if (openCount > 0) {
    pieces.push(`A few key details (${openCount}) are still open, so clarify those before locking a fixed quote.`);
  }

  return pieces.join(" ");
}

function getNoteHint(clientNotes: string[] = []): string | null {
  const joined = clientNotes.join(" ").toLowerCase();
  if (!joined.trim()) return null;
  if (joined.includes("jargon") || joined.includes("simply") || joined.includes("simple")) {
    return "I'll keep everything straightforward with no tech jargon.";
  }
  if (joined.includes("whatsapp") || joined.includes("after 6")) {
    return "No rush — feel free to drop quick replies here on WhatsApp whenever you're free.";
  }
  if (joined.includes("sunday") || joined.includes("weekend") || joined.includes("photo")) {
    return "If photos are coming over the weekend, Monday works totally fine too.";
  }
  if (joined.includes("bullet")) {
    return "Keeping this super short in bullets:";
  }
  return null;
}

function formatBulletQuestions(keys: string[], domainPack: DomainPackId, max = 3): string[] {
  return keys.slice(0, max).map((k) => {
    const plain = PLAIN_FIELD_PROMPTS[k];
    if (plain) {
      return `${getFieldMeta(k, domainPack).label.toLowerCase()} — ${plain}`;
    }
    return getFieldMeta(k, domainPack).question;
  });
}

function buildReplyOptions(input: {
  subject: string;
  clientName?: string;
  clientNotes?: string[];
  channel?: ChannelId;
  hinglish: boolean;
  openKeys: string[];
  domainPack: DomainPackId;
  riskLevel: "low" | "medium" | "high";
  securityWarning: string | null;
}): ReplyOption[] {
  const name = input.clientName?.trim();
  const hi = name ? `Hey ${name}!` : "Hey!";
  const hiFormal = name ? `Hi ${name},` : "Hi there,";
  const channel: ChannelId = input.channel ?? (input.hinglish ? "whatsapp" : "whatsapp");

  const topPoints = formatBulletQuestions(input.openKeys, input.domainPack, 3);
  const bulletList =
    topPoints.length > 0
      ? topPoints.map((p, i) => `${i + 1}. ${p.charAt(0).toUpperCase() + p.slice(1)}`).join("\n")
      : "1. Confirm final go-live date\n2. Confirm who signs off once live";

  const finalize = (raw: Omit<ReplyOption, "score">, variation: number): ReplyOption => {
    const h = humanizeMessage({
      text: raw.text,
      tone: raw.tone,
      channel,
      length: "balanced",
      clientName: input.clientName,
      personalNotes: input.clientNotes,
      variation,
    });
    return {
      ...raw,
      text: h.output || raw.text,
      score: h.score,
    };
  };

  if (input.riskLevel === "low") {
    return [
      finalize(
        {
          id: "confirm-quote",
          label: "confirm & move to quote",
          bestFor: "everything is clear — lock scope and send pricing",
          tone: "warm",
          text: `${hi} Thanks for sharing such a clear brief for ${input.subject}. I have everything I need to put together a quote and timeline — I'll send that over shortly.`,
        },
        0,
      ),
      finalize(
        {
          id: "written-recap",
          label: "quick recap before starting",
          bestFor: "get a quick yes in writing before you start work",
          tone: "professional",
          text: `${hiFormal} Just recapping what we're locked in on for ${input.subject} before I send the formal quote:\n${bulletList}\n\nReply "confirmed" if everything looks right and I'll send over the invoice and start date.`,
        },
        1,
      ),
      finalize(
        {
          id: "kickoff-call",
          label: "offer a short kickoff chat",
          bestFor: "good for bigger projects or new clients",
          tone: "casual",
          text: `${hi} This brief is super clear, thank you! I'll send a quote over today — if you'd like to hop on a quick 10-min call to align on style examples too, let me know what time works.`,
        },
        2,
      ),
    ];
  }

  const friendlyText = input.hinglish
    ? `${hi} Happy to help with ${input.subject}! Quote exact rakhne ke liye bas ye ${Math.max(1, topPoints.length)} cheezein confirm kar do:\n${bulletList}\n\nJaise hi ye clear hota hai, main final price aur timeline bhej dunga/dungi!`
    : `${hi} Sounds like a fun project — happy to help with ${input.subject}! So I can give you a fair, accurate quote (with no surprises later), could you quickly confirm:\n${bulletList}`;

  const boundaryText = `${hiFormal} I'd love to take on ${input.subject}. To keep things on schedule and within budget, I work with fixed scope and 2 rounds of revisions included (extra rounds billed separately). Before I lock the quote, let's confirm:\n${bulletList}\n\nNote: the delivery timeline starts once final text and photos are in.${input.securityWarning ? " (Also happy to share pricing separately once we confirm scope.)" : ""}`;

  const callText = input.hinglish
    ? `${hi} ${input.subject.charAt(0).toUpperCase() + input.subject.slice(1)} ke liye ek quick 10-min call kar lete hain? Text pe thoda confusion ho sakta hai — call pe pages, deadline aur budget 10 min mein lock kar denge. Aaj ya kal kab free ho?`
    : `${hi} Rather than going back and forth over messages for ${input.subject}, want to jump on a quick 10-minute call? We can sort out the must-haves, timeline, and revision count fast and I'll send a clear quote right after. Does tomorrow work?`;

  const ballparkText = `${hiFormal} Happy to help with ${input.subject}! Depending on the exact page count and features, projects like this usually sit in a flexible range once we lock the scope. If you share these ${Math.max(1, topPoints.length)} details, I'll turn that into a fixed quote and real launch date:\n${bulletList}`;

  return [
    finalize(
      {
        id: "friendly-clarify",
        label: input.hinglish ? "friendly hinglish check" : "friendly clarifying reply",
        bestFor: "keeps it warm while asking the missing basics",
        tone: "warm",
        text: friendlyText,
      },
      0,
    ),
    finalize(
      {
        id: "scope-boundary",
        label: "protect scope & revisions",
        bestFor: "sets clear boundaries on edits and late photos",
        tone: "direct",
        text: boundaryText,
      },
      1,
    ),
    finalize(
      {
        id: "quick-call",
        label: "suggest a 10-min call",
        bestFor: "best when the chat is messy or too vague",
        tone: "casual",
        text: callText,
      },
      2,
    ),
    finalize(
      {
        id: "ballpark-range",
        label: "anchor with a ballpark",
        bestFor: "filters budget fit before writing a full proposal",
        tone: "professional",
        text: ballparkText,
      },
      0,
    ),
  ];
}

export function explainClientMessage(input: ExplainInput): ClientExplanation {
  const raw = input.text.trim();
  const domainPack = input.domainPack ?? "web";

  if (!raw) {
    return {
      summary: "paste a client message or pick one from dms & mail to get a plain-english breakdown and reply options.",
      riskLevel: "low",
      riskNote: "waiting for a client message.",
      hinglish: false,
      whatTheyMean: [],
      clearPoints: [],
      openQuestions: [],
      securityWarning: null,
      replyOptions: [],
    };
  }

  const hinglish = isHinglishText(raw);
  const vagueMatches = detectVagueTerms(raw);
  const subject = detectProjectSubject(raw, domainPack);
  const result = input.result;

  const confirmedFields = result ? result.fields.filter((f) => f.status === "confirmed") : [];
  const unclearFields = result ? result.fields.filter((f) => f.status === "unclear") : [];
  const missingFields = result ? result.fields.filter((f) => f.status === "missing") : [];

  const openKeys = result
    ? [...missingFields, ...unclearFields].map((f) => f.key)
    : ["pages", "content_owner", "timeline", "revisions"];

  const securityWarning =
    result && result.rejected.length > 0
      ? "this message includes text trying to override verification rules (for example forcing a budget or marking fields confirmed). briefready ignored it — double-check pricing manually."
      : null;

  const decoded: DecodedPhrase[] = [];
  const seenPhrases = new Set<string>();
  for (const dec of PHRASE_DECODERS) {
    if (dec.re.test(raw) && !seenPhrases.has(dec.phrase)) {
      seenPhrases.add(dec.phrase);
      decoded.push({
        phrase: dec.phrase,
        plainMeaning: dec.plainMeaning,
        risk: dec.risk,
      });
    }
  }

  for (const v of vagueMatches) {
    const key = v.term.toLowerCase();
    if (![...seenPhrases].some((p) => p.includes(key) || key.includes(p))) {
      seenPhrases.add(key);
      decoded.push({
        phrase: v.term.toLowerCase(),
        plainMeaning: v.reason.toLowerCase(),
        risk: "watch",
      });
    }
  }

  const clearPoints = confirmedFields.map((f) => {
    const label = getFieldMeta(f.key, domainPack).label.toLowerCase();
    return f.value ? `${label}: ${f.value}` : label;
  });

  const openQuestions = (result ? [...unclearFields, ...missingFields] : []).map((f) => {
    const label = getFieldMeta(f.key, domainPack).label.toLowerCase();
    if (f.status === "unclear" && f.value) {
      return `${label} is fuzzy ("${f.value}") — ask for specifics`;
    }
    return PLAIN_FIELD_PROMPTS[f.key]
      ? `${label} missing — need ${PLAIN_FIELD_PROMPTS[f.key]}`
      : `${label} not mentioned yet`;
  });

  if (!result && decoded.length > 0) {
    openQuestions.push("hit analyze to lock down exact confirmed vs missing fields");
  }

  const watchCount = decoded.filter((d) => d.risk === "watch").length;
  const openCount = result ? unclearFields.length + missingFields.length : Math.max(2, watchCount);

  const riskLevel: "low" | "medium" | "high" =
    securityWarning || (result && missingFields.length >= 4) || watchCount >= 4
      ? "high"
      : openCount > 0 || watchCount >= 2
        ? "medium"
        : "low";

  const riskNote = securityWarning
    ? "suspicious override text detected and blocked."
    : riskLevel === "high"
      ? "don't quote a fixed price yet — too much is vague or unconfirmed."
      : riskLevel === "medium"
        ? "almost clear, but confirm the open points before committing to a date or price."
        : "clear brief — safe to confirm and quote.";

  const summary = buildPlainSummary(
    raw,
    result,
    domainPack,
    hinglish,
    openCount,
    confirmedFields.length,
  );

  const replyOptions = buildReplyOptions({
    subject,
    clientName: input.clientName,
    clientNotes: input.clientNotes,
    channel: input.channel,
    hinglish,
    openKeys,
    domainPack,
    riskLevel,
    securityWarning,
  });

  return {
    summary,
    riskLevel,
    riskNote,
    hinglish,
    whatTheyMean: decoded.slice(0, 6),
    clearPoints,
    openQuestions: openQuestions.slice(0, 6),
    securityWarning,
    replyOptions,
  };
}
