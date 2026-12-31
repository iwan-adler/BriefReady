
export type ChannelId =
  | "whatsapp"
  | "email"
  | "instagram"
  | "slack"
  | "linkedin"
  | "discord";

export type MessageTone = "warm" | "casual" | "direct" | "professional";

export interface ClientNote {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  useInMessages: boolean;
}

export interface ClientProfile {
  id: string;
  name: string;
  company: string;
  preferredChannel: ChannelId;
  preferredTone: MessageTone;
  handle: string;
  timezone: string;
  tags: string[];
  notes: ClientNote[];
  createdAt: string;
  updatedAt: string;
}

export const CLIENTS_STORAGE_KEY = "briefready.clients.v1";

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

export function createSeedClients(): ClientProfile[] {
  return [
    {
      id: "client-riya",
      name: "Riya",
      company: "Quiet Flow Yoga Studio",
      preferredChannel: "whatsapp",
      preferredTone: "warm",
      handle: "WhatsApp · Yoga Studio",
      timezone: "IST (UTC+5:30)",
      tags: ["Warm rapport", "Fast responder"],
      createdAt: hoursAgoIso(192),
      updatedAt: hoursAgoIso(2),
      notes: [
        {
          id: "note-riya-1",
          content: "Prefers short WhatsApp check-ins after 6 PM rather than long emails.",
          createdAt: hoursAgoIso(120),
          updatedAt: hoursAgoIso(120),
          useInMessages: true,
        },
        {
          id: "note-riya-2",
          content: "Launching ahead of the studio's 3rd anniversary event in mid-February.",
          createdAt: hoursAgoIso(28),
          updatedAt: hoursAgoIso(28),
          useInMessages: true,
        },
      ],
    },
    {
      id: "client-maya",
      name: "Maya",
      company: "Crumb & Grain Bakery",
      preferredChannel: "instagram",
      preferredTone: "casual",
      handle: "@crumbandgrain",
      timezone: "EST (UTC-5)",
      tags: ["Visual thinker", "First-time web client"],
      createdAt: hoursAgoIso(96),
      updatedAt: hoursAgoIso(5),
      notes: [
        {
          id: "note-maya-1",
          content: "Keep tech jargon out — explain options simply and keep it friendly.",
          createdAt: hoursAgoIso(72),
          updatedAt: hoursAgoIso(72),
          useInMessages: true,
        },
        {
          id: "note-maya-2",
          content: "Usually shoots cake photos on Sunday mornings so assets may arrive Monday.",
          createdAt: hoursAgoIso(12),
          updatedAt: hoursAgoIso(12),
          useInMessages: true,
        },
      ],
    },
    {
      id: "client-arjun",
      name: "Arjun",
      company: "Studio North",
      preferredChannel: "email",
      preferredTone: "direct",
      handle: "Slack & Email · Studio North",
      timezone: "GMT (UTC+0)",
      tags: ["VIP", "Prefers bullets"],
      createdAt: hoursAgoIso(240),
      updatedAt: hoursAgoIso(9),
      notes: [
        {
          id: "note-arjun-1",
          content: "Always appreciates concise bullet points and clear sign-off dates.",
          createdAt: hoursAgoIso(200),
          updatedAt: hoursAgoIso(200),
          useInMessages: true,
        },
        {
          id: "note-arjun-2",
          content: "Met at the design meetup — comfortable skipping overly formal intros.",
          createdAt: hoursAgoIso(16),
          updatedAt: hoursAgoIso(16),
          useInMessages: false,
        },
      ],
    },
  ];
}

export function loadClients(): ClientProfile[] {
  if (typeof window === "undefined") return createSeedClients();
  try {
    const raw = window.localStorage.getItem(CLIENTS_STORAGE_KEY);
    if (!raw) return createSeedClients();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return createSeedClients();
    return parsed as ClientProfile[];
  } catch {
    return createSeedClients();
  }
}

export function saveClients(clients: ClientProfile[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(clients));
  } catch {
  }
}

export function createClientId(): string {
  return `client-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createNoteId(): string {
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
