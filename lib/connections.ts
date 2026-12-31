
import type { ChannelId } from "@/lib/clients";

export interface PlatformMeta {
  id: ChannelId;
  name: string;
  shortName: string;
  description: string;
  importHint: string;
  acceptedExtensions: string;
  accent: string;
  webhookPath: string;
}

export const PLATFORMS: PlatformMeta[] = [
  {
    id: "whatsapp",
    name: "WhatsApp",
    shortName: "WA",
    description: "Import exported chat threads (.txt) or sync incoming client chats with timestamps.",
    importHint: "Export chat without media (.txt)",
    acceptedExtensions: ".txt",
    accent: "#22c55e",
    webhookPath: "/api/webhooks/whatsapp",
  },
  {
    id: "email",
    name: "Email & Gmail",
    shortName: "Mail",
    description: "Pull email briefs (.eml / .txt) with headers, sender details, and send timestamps.",
    importHint: "Upload .eml or paste thread",
    acceptedExtensions: ".eml,.txt",
    accent: "#60a5fa",
    webhookPath: "/api/webhooks/email",
  },
  {
    id: "instagram",
    name: "Instagram DMs",
    shortName: "IG",
    description: "Bring in Instagram DM exports (.json / .txt) directly into the request workspace.",
    importHint: "Upload message_1.json or .txt",
    acceptedExtensions: ".json,.txt",
    accent: "#e879f9",
    webhookPath: "/api/webhooks/instagram",
  },
  {
    id: "slack",
    name: "Slack",
    shortName: "Slack",
    description: "Sync client channel threads and shared briefs (.json / .txt) with message times.",
    importHint: "Upload channel export .json or .txt",
    acceptedExtensions: ".json,.txt",
    accent: "#a78bfa",
    webhookPath: "/api/webhooks/slack",
  },
  {
    id: "linkedin",
    name: "LinkedIn DMs",
    shortName: "LI",
    description: "Import LinkedIn messages (.csv / .txt) from inbound project leads.",
    importHint: "Upload messages.csv or .txt",
    acceptedExtensions: ".csv,.txt",
    accent: "#38bdf8",
    webhookPath: "/api/webhooks/linkedin",
  },
  {
    id: "discord",
    name: "Discord",
    shortName: "DC",
    description: "Pull client server threads or DMs (.json / .txt) with full timestamps.",
    importHint: "Upload thread export .json or .txt",
    acceptedExtensions: ".json,.txt",
    accent: "#818cf8",
    webhookPath: "/api/webhooks/discord",
  },
];

export interface ConnectionState {
  id: ChannelId;
  connected: boolean;
  mode: "local" | "api";
  accountLabel: string;
  autoImport: boolean;
  lastSyncedAt: string | null;
}

export interface ThreadMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: string;
  isClient: boolean;
}

export interface ImportedThread {
  id: string;
  channel: ChannelId;
  senderName: string;
  senderHandle: string;
  subject: string;
  clientId: string | null;
  receivedAt: string;
  importedAt: string;
  messages: ThreadMessage[];
  rawText: string;
  unread: boolean;
}

export const CONNECTIONS_STORAGE_KEY = "briefready.connections.v1";
export const INBOX_STORAGE_KEY = "briefready.inbox.v1";

function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export function getPlatformMeta(id: ChannelId): PlatformMeta {
  return PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0];
}

export function createDefaultConnections(): Record<ChannelId, ConnectionState> {
  return {
    whatsapp: {
      id: "whatsapp",
      connected: true,
      mode: "local",
      accountLabel: "Studio WhatsApp Business",
      autoImport: true,
      lastSyncedAt: minutesAgoIso(12),
    },
    email: {
      id: "email",
      connected: true,
      mode: "local",
      accountLabel: "Inbox (hello@studio.example)",
      autoImport: true,
      lastSyncedAt: minutesAgoIso(24),
    },
    instagram: {
      id: "instagram",
      connected: true,
      mode: "local",
      accountLabel: "@briefready.studio",
      autoImport: false,
      lastSyncedAt: minutesAgoIso(65),
    },
    slack: {
      id: "slack",
      connected: false,
      mode: "local",
      accountLabel: "",
      autoImport: false,
      lastSyncedAt: null,
    },
    linkedin: {
      id: "linkedin",
      connected: false,
      mode: "local",
      accountLabel: "",
      autoImport: false,
      lastSyncedAt: null,
    },
    discord: {
      id: "discord",
      connected: false,
      mode: "local",
      accountLabel: "",
      autoImport: false,
      lastSyncedAt: null,
    },
  };
}

export function createSeedInbox(): ImportedThread[] {
  const t1 = minutesAgoIso(18);
  const t1a = minutesAgoIso(23);
  const t2 = minutesAgoIso(52);
  const t2a = minutesAgoIso(59);
  const t3 = minutesAgoIso(140);
  const t4 = minutesAgoIso(280);

  return [
    {
      id: "thread-wa-riya",
      channel: "whatsapp",
      senderName: "Riya",
      senderHandle: "WhatsApp · +1 555-014-8920",
      subject: "Yoga studio site — 4 pages",
      clientId: "client-riya",
      receivedAt: t1,
      importedAt: minutesAgoIso(12),
      unread: true,
      messages: [
        {
          id: "m-wa-1",
          sender: "Riya",
          text: "Hey! Quick message before I forget — we're refreshing the yoga studio website ahead of our anniversary.",
          timestamp: t1a,
          isClient: true,
        },
        {
          id: "m-wa-2",
          sender: "Riya",
          text: "I want a 4-page site for my yoga studio: Home, Classes, About and Contact. It should go live by 15 February. I'll provide all text and photos.",
          timestamp: t1,
          isClient: true,
        },
      ],
      rawText:
        "Hey! Quick message before I forget — we're refreshing the yoga studio website ahead of our anniversary.\nI want a 4-page site for my yoga studio: Home, Classes, About and Contact. It should go live by 15 February. I'll provide all text and photos.",
    },
    {
      id: "thread-ig-maya",
      channel: "instagram",
      senderName: "Maya",
      senderHandle: "@crumbandgrain",
      subject: "Bakery website inquiry",
      clientId: "client-maya",
      receivedAt: t2,
      importedAt: minutesAgoIso(40),
      unread: true,
      messages: [
        {
          id: "m-ig-1",
          sender: "Maya",
          text: "Hey! I need a website for my bakery. It should have a homepage and a page showing our cakes.",
          timestamp: t2a,
          isClient: true,
        },
        {
          id: "m-ig-2",
          sender: "Maya",
          text: "I can send the photos later. Would be great if we can finish it sometime next month.",
          timestamp: t2,
          isClient: true,
        },
      ],
      rawText:
        "Hey! I need a website for my bakery. It should have a homepage and a page showing our cakes. I can send the photos later. Would be great if we can finish it sometime next month.",
    },
    {
      id: "thread-mail-arjun",
      channel: "email",
      senderName: "Arjun",
      senderHandle: "arjun@studionorth.example",
      subject: "Portfolio redesign scope",
      clientId: "client-arjun",
      receivedAt: t3,
      importedAt: minutesAgoIso(135),
      unread: false,
      messages: [
        {
          id: "m-mail-1",
          sender: "Arjun",
          text: "We need our portfolio website redesigned with Home, Work, About, and Contact pages plus a contact form. Keep it modern and classy. 2 rounds of revisions included. I will supply all copy and images. Please launch by 2027-02-20; project is done once I send written sign-off.",
          timestamp: t3,
          isClient: true,
        },
      ],
      rawText:
        "We need our portfolio website redesigned with Home, Work, About, and Contact pages plus a contact form. Keep it modern and classy. 2 rounds of revisions included. I will supply all copy and images. Please launch by 2027-02-20; project is done once I send written sign-off.",
    },
    {
      id: "thread-slack-dev",
      channel: "slack",
      senderName: "Sam",
      senderHandle: "#new-leads",
      subject: "Quick online shop question",
      clientId: null,
      receivedAt: t4,
      importedAt: minutesAgoIso(270),
      unread: false,
      messages: [
        {
          id: "m-sl-1",
          sender: "Sam",
          text: "bro can u make something like a shop online, not too big. few changes here n there is fine right?",
          timestamp: t4,
          isClient: true,
        },
      ],
      rawText:
        "bro can u make something like a shop online, not too big. few changes here n there is fine right?",
    },
  ];
}

export function createSyncBatch(channel: ChannelId): ImportedThread {
  const now = new Date();
  const stamp = now.toISOString();
  const templates: Record<ChannelId, Omit<ImportedThread, "id" | "receivedAt" | "importedAt">> = {
    whatsapp: {
      channel: "whatsapp",
      senderName: "Riya",
      senderHandle: "WhatsApp · Studio chat",
      subject: "Follow-up on booking link",
      clientId: "client-riya",
      unread: true,
      messages: [
        {
          id: `m-${Date.now()}-1`,
          sender: "Riya",
          text: "Also could we add a class booking button on the Classes page? I'll share the booking URL by Friday. Let's include 2 rounds of revisions so we stay on track.",
          timestamp: stamp,
          isClient: true,
        },
      ],
      rawText:
        "Also could we add a class booking button on the Classes page? I'll share the booking URL by Friday. Let's include 2 rounds of revisions so we stay on track.",
    },
    email: {
      channel: "email",
      senderName: "Devon",
      senderHandle: "devon@northstar.example",
      subject: "Re: Landing page refresh",
      clientId: null,
      unread: true,
      messages: [
        {
          id: `m-${Date.now()}-2`,
          sender: "Devon",
          text: "Hi! We need a single landing page with a pricing table and newsletter signup form. Our marketing lead will send copy next Tuesday. Looking to ship by 2027-03-10.",
          timestamp: stamp,
          isClient: true,
        },
      ],
      rawText:
        "Hi! We need a single landing page with a pricing table and newsletter signup form. Our marketing lead will send copy next Tuesday. Looking to ship by 2027-03-10.",
    },
    instagram: {
      channel: "instagram",
      senderName: "Maya",
      senderHandle: "@crumbandgrain",
      subject: "Cake gallery & contact button",
      clientId: "client-maya",
      unread: true,
      messages: [
        {
          id: `m-${Date.now()}-3`,
          sender: "Maya",
          text: "Oh also can people tap to order custom cakes on WhatsApp from the cakes page? Still figuring out the final deadline tho!",
          timestamp: stamp,
          isClient: true,
        },
      ],
      rawText:
        "Oh also can people tap to order custom cakes on WhatsApp from the cakes page? Still figuring out the final deadline tho!",
    },
    slack: {
      channel: "slack",
      senderName: "Arjun",
      senderHandle: "#studio-north-web",
      subject: "Portfolio launch criteria",
      clientId: "client-arjun",
      unread: true,
      messages: [
        {
          id: `m-${Date.now()}-4`,
          sender: "Arjun",
          text: "Quick update: project is ready to launch once mobile checks pass and I drop written approval in this channel. Still good for 2027-02-20?",
          timestamp: stamp,
          isClient: true,
        },
      ],
      rawText:
        "Quick update: project is ready to launch once mobile checks pass and I drop written approval in this channel. Still good for 2027-02-20?",
    },
    linkedin: {
      channel: "linkedin",
      senderName: "Priya",
      senderHandle: "LinkedIn · Founder, Kora Labs",
      subject: "Product marketing site brief",
      clientId: null,
      unread: true,
      messages: [
        {
          id: `m-${Date.now()}-5`,
          sender: "Priya",
          text: "Hi! Loved your recent work. We need Home, Features, Pricing and Contact pages plus a demo booking form. Our team will supply copy. Target launch is March 2027.",
          timestamp: stamp,
          isClient: true,
        },
      ],
      rawText:
        "Hi! Loved your recent work. We need Home, Features, Pricing and Contact pages plus a demo booking form. Our team will supply copy. Target launch is March 2027.",
    },
    discord: {
      channel: "discord",
      senderName: "kai_dev",
      senderHandle: "Discord · #freelance-briefs",
      subject: "Docs & waitlist site",
      clientId: null,
      unread: true,
      messages: [
        {
          id: `m-${Date.now()}-6`,
          sender: "kai_dev",
          text: "Need a clean landing page + waitlist signup + changelog page. 2 revision rounds works for me. Done once waitlist emails land in our webhook.",
          timestamp: stamp,
          isClient: true,
        },
      ],
      rawText:
        "Need a clean landing page + waitlist signup + changelog page. 2 revision rounds works for me. Done once waitlist emails land in our webhook.",
    },
  };

  return {
    id: `thread-${channel}-${Date.now()}`,
    ...templates[channel],
    receivedAt: stamp,
    importedAt: stamp,
  };
}


function tryParseDate(raw: string): string {
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?:\s*([APap][Mm]))?/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    let hour = Number(m[4]);
    const min = Number(m[5]);
    const ampm = m[6]?.toLowerCase();
    if (ampm === "pm" && hour < 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
    const d = new Date(year, month, day, hour, min);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

export function parseImportedContent(
  channel: ChannelId,
  raw: string,
  fileName?: string,
): ImportedThread {
  const nowIso = new Date().toISOString();
  const messages: ThreadMessage[] = [];
  let senderName = fileName ? fileName.replace(/\.[^.]+$/, "") : `${getPlatformMeta(channel).name} Import`;
  let subject = fileName ? `Imported ${fileName}` : `Imported from ${getPlatformMeta(channel).name}`;
  let senderHandle = getPlatformMeta(channel).name;

  const trimmed = raw.trim();

  if (channel === "whatsapp") {
    const lines = trimmed.split(/\r?\n/);
    const waRe = /^(?:\[([^\]]+)\]|(\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?:\s*[APap][Mm])?)\s*-)\s*([^:]+):\s*(.+)$/;
    for (const line of lines) {
      const m = line.match(waRe);
      if (m) {
        const tsRaw = (m[1] ?? m[2] ?? "").trim();
        const who = m[3].trim();
        const text = m[4].trim();
        if (messages.length === 0) senderName = who;
        messages.push({
          id: `imp-${Date.now()}-${messages.length}`,
          sender: who,
          text,
          timestamp: tryParseDate(tsRaw),
          isClient: true,
        });
      } else if (messages.length > 0 && line.trim()) {
        messages[messages.length - 1].text += `\n${line.trim()}`;
      }
    }
    senderHandle = "WhatsApp export";
  }

  if (channel === "email" && messages.length === 0) {
    const splitIdx = trimmed.search(/\r?\n\r?\n/);
    const headerPart = splitIdx > -1 ? trimmed.slice(0, splitIdx) : "";
    const bodyPart = splitIdx > -1 ? trimmed.slice(splitIdx).trim() : trimmed;
    const fromMatch = headerPart.match(/^From:\s*(.+)$/im);
    const subjMatch = headerPart.match(/^Subject:\s*(.+)$/im);
    const dateMatch = headerPart.match(/^Date:\s*(.+)$/im);
    if (fromMatch) {
      senderHandle = fromMatch[1].trim();
      senderName = senderHandle.replace(/<[^>]+>/g, "").replace(/"/g, "").trim() || senderHandle;
    }
    if (subjMatch) subject = subjMatch[1].trim();
    messages.push({
      id: `imp-${Date.now()}-0`,
      sender: senderName,
      text: bodyPart,
      timestamp: dateMatch ? tryParseDate(dateMatch[1].trim()) : nowIso,
      isClient: true,
    });
  }

  if ((channel === "instagram" || channel === "slack" || channel === "discord") && trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const json = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(json)
        ? json
        : typeof json === "object" && json !== null && "messages" in json && Array.isArray((json as { messages: unknown }).messages)
          ? (json as { messages: unknown[] }).messages
          : [];
      for (const item of list) {
        if (typeof item !== "object" || item === null) continue;
        const rec = item as Record<string, unknown>;
        const text =
          typeof rec.content === "string"
            ? rec.content
            : typeof rec.text === "string"
              ? rec.text
              : "";
        if (!text) continue;
        const who =
          typeof rec.sender_name === "string"
            ? rec.sender_name
            : typeof rec.user === "string"
              ? rec.user
              : typeof rec.author === "object" && rec.author !== null && "username" in rec.author
                ? String((rec.author as { username: unknown }).username)
                : senderName;
        const tsVal = rec.timestamp_ms ?? rec.timestamp ?? rec.ts;
        let tsIso = nowIso;
        if (typeof tsVal === "number") {
          tsIso = new Date(tsVal > 1e12 ? tsVal : tsVal * 1000).toISOString();
        } else if (typeof tsVal === "string") {
          const asNum = Number(tsVal);
          tsIso = !Number.isNaN(asNum) && asNum > 1e8
            ? new Date(asNum > 1e12 ? asNum : asNum * 1000).toISOString()
            : tryParseDate(tsVal);
        }
        if (messages.length === 0 && who) senderName = who;
        messages.push({
          id: `imp-${Date.now()}-${messages.length}`,
          sender: who,
          text,
          timestamp: tsIso,
          isClient: true,
        });
      }
      if (messages.length > 0 && messages[0].timestamp && messages[messages.length - 1].timestamp) {
        messages.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
      }
    } catch {
    }
  }

  if (messages.length === 0) {
    messages.push({
      id: `imp-${Date.now()}-0`,
      sender: senderName,
      text: trimmed,
      timestamp: nowIso,
      isClient: true,
    });
  }

  const combinedText = messages.map((m) => m.text).join("\n");
  const latestTs = messages[messages.length - 1]?.timestamp ?? nowIso;

  return {
    id: `thread-${channel}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    channel,
    senderName,
    senderHandle,
    subject,
    clientId: null,
    receivedAt: latestTs,
    importedAt: nowIso,
    messages,
    rawText: combinedText,
    unread: true,
  };
}

export function loadConnections(): Record<ChannelId, ConnectionState> {
  if (typeof window === "undefined") return createDefaultConnections();
  try {
    const raw = window.localStorage.getItem(CONNECTIONS_STORAGE_KEY);
    if (!raw) return createDefaultConnections();
    const parsed = JSON.parse(raw) as Record<ChannelId, ConnectionState>;
    return { ...createDefaultConnections(), ...parsed };
  } catch {
    return createDefaultConnections();
  }
}

export function saveConnections(state: Record<ChannelId, ConnectionState>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONNECTIONS_STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}

export function loadInbox(): ImportedThread[] {
  if (typeof window === "undefined") return createSeedInbox();
  try {
    const raw = window.localStorage.getItem(INBOX_STORAGE_KEY);
    if (!raw) return createSeedInbox();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ImportedThread[]) : createSeedInbox();
  } catch {
    return createSeedInbox();
  }
}

export function saveInbox(threads: ImportedThread[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INBOX_STORAGE_KEY, JSON.stringify(threads));
  } catch {
  }
}
