"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Inbox,
  Lightbulb,
  Loader2,
  Lock,
  Pencil,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { MANDATORY_KEYS, type BriefField, type Status } from "@/schema/briefField";
import type { BriefResult } from "@/lib/pipeline";
import type { ClientProfile } from "@/lib/clients";
import type { DomainPackId } from "@/lib/domains";
import { getPlatformMeta, type ImportedThread } from "@/lib/connections";
import { detectVagueTerms, isHinglishText } from "@/lib/hinglish";
import { explainClientMessage } from "@/lib/explain";
import {
  getFieldMeta,
  MAX_REQUEST_LENGTH,
  SAMPLE_REQUESTS,
  STATUS_LABELS,
} from "@/lib/brief";
import {
  extractTimestampsFromText,
  formatDateTime,
  formatRelativeTime,
} from "@/lib/timestamps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import GlideSelect from "@/components/select-control";
import { ChannelIcon, channelAccentClass } from "@/components/channel-badge-icon";
import { ClientVault } from "@/components/client-vault-panel";
import { ExplainPanel } from "@/components/brief-summary-panel";
import {
  DEFAULT_CLIENT_FILTER,
  FilterMorph,
  type ClientFilterState,
} from "@/components/client-filter-popover";
import { NotesCardMorph, type MorphNoteItem } from "@/components/client-notes-panel";
import {
  AnimatedNumber,
  EASE_OUT_EXPO,
  MotionCard,
  SPRING_SNAPPY,
} from "@/components/transition-primitives";

export interface SessionRun {
  id: string;
  timestamp: string;
  createdAt: string;
  snippet: string;
  maskedText: string;
  clientId?: string | null;
  channel?: string | null;
  result: BriefResult;
}

const SHORT_LABELS: Record<string, string> = {
  pages: "Pages",
  features: "Feats",
  content_owner: "Owner",
  timeline: "Time",
  revisions: "Revs",
  definition_of_done: "Done",
};

interface DashboardViewProps {
  result: BriefResult | null;
  analyzedAt: string | null;
  history: SessionRun[];
  onSelectRun: (run: SessionRun) => void;
  text: string;
  onTextChange: (value: string) => void;
  previewMasked: boolean;
  onPreviewMaskedChange: (value: boolean) => void;
  displayMaskedPreview: string | null;
  displayVault: Map<string, string> | null;
  displayPiiTotal: number;
  previewError: string | null;
  submitError: string | null;
  loading: boolean;
  llmConfigured: boolean;
  domainPack: DomainPackId;
  manualKeys: string[];
  onManualConfirm: (key: BriefField["key"], value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onSelectSample: (text: string) => void;
  onJumpToSource: (offsets: [number, number]) => void;
  onOpenFields: () => void;
  onOpenConnections: () => void;
  onOpenClients: () => void;
  clients: ClientProfile[];
  selectedClientId: string | null;
  onSelectClient: (clientId: string | null) => void;
  onAddQuickNote: (clientId: string, content: string, useInMessages?: boolean) => void;
  onUpdateNote: (clientId: string, noteId: string, content: string) => void;
  onDeleteNote: (clientId: string, noteId: string) => void;
  onToggleNote: (clientId: string, noteId: string) => void;
  activeThread: ImportedThread | null;
  onClearActiveThread: () => void;
  inbox: ImportedThread[];
  onLoadThread: (thread: ImportedThread) => void;
}

export function DashboardView({
  result,
  analyzedAt,
  history,
  onSelectRun,
  text,
  onTextChange,
  previewMasked,
  onPreviewMaskedChange,
  displayMaskedPreview,
  displayVault,
  displayPiiTotal,
  previewError,
  submitError,
  loading,
  llmConfigured,
  domainPack,
  manualKeys,
  onManualConfirm,
  onSubmit,
  onClear,
  onSelectSample,
  onJumpToSource,
  onOpenFields,
  onOpenConnections,
  onOpenClients,
  clients,
  selectedClientId,
  onSelectClient,
  onAddQuickNote,
  onUpdateNote,
  onDeleteNote,
  onToggleNote,
  activeThread,
  onClearActiveThread,
  inbox,
  onLoadThread,
}: DashboardViewProps) {
  const [filter, setFilter] = React.useState<string>("all");
  const [lowerTab, setLowerTab] = React.useState<"fields" | "explain">("explain");
  const showComposer = false;
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [editingKey, setEditingKey] = React.useState<string | null>(null);
  const [editDraft, setEditDraft] = React.useState("");
  const [revealedChips, setRevealedChips] = React.useState<Set<string>>(() => new Set());
  const [showThreadTimeline, setShowThreadTimeline] = React.useState(false);
  const [clientQuery, setClientQuery] = React.useState("");
  const [clientFilter, setClientFilter] = React.useState<ClientFilterState>(
    DEFAULT_CLIENT_FILTER,
  );
  const [scratchNotes, setScratchNotes] = React.useState<MorphNoteItem[]>([
    {
      id: "scratch-1",
      title: "Design sync",
      body: "Review onboarding flow and confirm final copy owner.",
      timestamp: new Date().toISOString(),
      useInMessages: false,
    },
    {
      id: "scratch-2",
      title: "Scope reminder",
      body: "Flag vague dates before sending a fixed price quote.",
      timestamp: new Date(Date.now() - 86_400_000).toISOString(),
      useInMessages: false,
    },
  ]);

  React.useEffect(() => {
    setRevealedChips(new Set());
  }, [displayMaskedPreview]);

  const activeClient = React.useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId],
  );

  const fields: BriefField[] = result
    ? result.fields
    : MANDATORY_KEYS.map((key) => ({
        key,
        status: "missing" as Status,
        value: null,
        quote: null,
        offsets: null,
      }));

  const confirmedCount = result
    ? result.fields.filter((f) => f.status === "confirmed").length
    : 0;
  const unclearCount = result
    ? result.fields.filter((f) => f.status === "unclear").length
    : 0;
  const missingCount = result
    ? result.fields.filter((f) => f.status === "missing").length
    : MANDATORY_KEYS.length;

  const readinessPct = Math.round((confirmedCount / MANDATORY_KEYS.length) * 100);
  const readyToQuote = result !== null && missingCount === 0 && unclearCount === 0;

  const filteredFields =
    filter === "all" ? fields : fields.filter((f) => f.status === filter);

  const detectedTimestamps = React.useMemo(
    () => (text ? extractTimestampsFromText(text) : []),
    [text],
  );

  const hinglishDetected = React.useMemo(() => isHinglishText(text), [text]);
  const liveVagueTerms = React.useMemo(() => detectVagueTerms(text), [text]);

  const explanation = React.useMemo(
    () =>
      explainClientMessage({
        text,
        result,
        domainPack,
        clientName: activeClient?.name,
        clientNotes: (activeClient?.notes ?? [])
          .filter((n) => n.useInMessages)
          .map((n) => n.content),
        channel: activeThread?.channel ?? activeClient?.preferredChannel,
      }),
    [text, result, domainPack, activeClient, activeThread],
  );

  const isEmpty = text.trim().length === 0;
  const overLimit = text.length > MAX_REQUEST_LENGTH;

  const handleCopyQuestion = async (key: string, question: string) => {
    try {
      await navigator.clipboard.writeText(question);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
    }
  };

  const handleSaveInlineEdit = (key: BriefField["key"]) => {
    const clean = editDraft.trim();
    if (!clean) return;
    onManualConfirm(key, clean);
    setEditingKey(null);
    setEditDraft("");
  };

  const toggleChip = (token: string) => {
    setRevealedChips((prev) => {
      const next = new Set(prev);
      if (next.has(token)) next.delete(token);
      else next.add(token);
      return next;
    });
  };

  const morphNotes = React.useMemo<MorphNoteItem[]>(() => {
    if (!activeClient) return scratchNotes;
    return activeClient.notes.map((n) => {
      const first = n.content.split(/[.!?\n]/)[0]?.trim() ?? "";
      return {
        id: n.id,
        title: first.length > 28 ? `${first.slice(0, 27).trimEnd()}…` : first || "Note",
        body: n.content,
        timestamp: n.updatedAt,
        useInMessages: n.useInMessages,
      };
    });
  }, [activeClient, scratchNotes]);

  const unreadChannels = React.useMemo(() => {
    const s = new Set<string>();
    for (const t of inbox) {
      if (t.unread) s.add(t.channel);
    }
    return s;
  }, [inbox]);

  const filteredClients = React.useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    const list = clients.filter((c) => {
      if (
        clientFilter.platform !== "all" &&
        c.preferredChannel !== clientFilter.platform
      ) {
        return false;
      }
      if (
        clientFilter.withNotesOnly &&
        c.notes.filter((n) => n.useInMessages).length === 0
      ) {
        return false;
      }
      if (
        clientFilter.unreadOnly &&
        !inbox.some(
          (t) =>
            t.unread &&
            (t.channel === c.preferredChannel ||
              t.senderName.toLowerCase().includes(c.name.toLowerCase())),
        ) &&
        !unreadChannels.has(c.preferredChannel)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        c.notes.some((n) => n.content.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      if (clientFilter.sort === "name") return a.name.localeCompare(b.name);
      if (clientFilter.sort === "oldest") {
        return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [clients, clientQuery, clientFilter, inbox, unreadChannels]);

  const sortedInbox = React.useMemo(
    () =>
      [...inbox]
        .filter((t) => {
          if (
            clientFilter.platform !== "all" &&
            t.channel !== clientFilter.platform
          ) {
            return false;
          }
          if (clientFilter.unreadOnly && !t.unread) return false;
          return true;
        })
        .sort(
          (a, b) =>
            new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
        ),
    [inbox, clientFilter.platform, clientFilter.unreadOnly],
  );
  const unreadDmCount = React.useMemo(
    () => inbox.filter((t) => t.unread).length,
    [inbox],
  );

  return (
    <div className="grid grid-cols-1 items-stretch gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[276px_minmax(0,1fr)_328px]">
      <aside className="flex min-w-0 flex-col gap-4 lg:h-full lg:min-h-0">
        <div className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex shrink-0 items-baseline justify-between gap-2 border-b border-white/15 bg-white/[0.03] px-4 pt-3.5 pb-2.5">
            <h2 className="inline-flex items-baseline gap-2 text-[21px] font-medium leading-[26px] tracking-[-0.02em] text-white">
              <span>dms &amp; mail</span>
              {unreadDmCount > 0 && (
                <span className="rounded-full border border-white/20 bg-white/[0.14] px-1.5 py-0.5 text-[11px] leading-none text-white tabular-nums">
                  {unreadDmCount}
                </span>
              )}
            </h2>
            <button
              type="button"
              onClick={onOpenConnections}
              className="cursor-pointer text-[11px] text-white/65 transition-colors hover:text-white"
            >
              apps
            </button>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-white/12 overflow-y-auto no-scrollbar">
            {sortedInbox.length === 0 ? (
              <div className="px-5 py-8 text-center text-[11.5px] leading-[16px] text-white/60">
                no synced threads yet.
              </div>
            ) : (
              sortedInbox.map((thread) => {
                const isActive = activeThread?.id === thread.id;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => onLoadThread(thread)}
                    className={`flex w-full cursor-pointer items-start gap-2.5 px-5 py-3 text-left transition-colors ${
                      isActive ? "bg-white/[0.11]" : "hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border border-white/16 bg-white/[0.08]">
                      <ChannelIcon
                        channel={thread.channel}
                        className={`size-3.5 ${channelAccentClass(thread.channel)}`}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-[14px] font-medium leading-[19px] text-white/95">
                            {thread.senderName.toLowerCase()}
                          </span>
                          {thread.unread && (
                            <span
                              className="size-1.5 shrink-0 rounded-full bg-emerald-300"
                              aria-label="unread"
                            />
                          )}
                        </span>
                        <span className="shrink-0 text-[11.5px] leading-[16px] text-white/50 tabular-nums">
                          {formatRelativeTime(thread.receivedAt).toLowerCase()}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11.5px] leading-[16px] text-white/62">
                        {thread.subject.toLowerCase()}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="surface-card relative z-30 flex max-h-[50%] min-h-0 flex-col !overflow-visible">
          <div className="space-y-2 rounded-t-[18px] border-b border-white/15 bg-white/[0.03] px-4 pt-3.5 pb-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[21px] font-medium leading-[26px] tracking-[-0.02em] text-white">
                clients
              </h2>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenClients}
                  className="cursor-pointer text-[11px] text-white/65 transition-colors hover:text-white"
                >
                  manage
                </button>
                <FilterMorph
                  value={clientFilter}
                  onChange={setClientFilter}
                  resultCount={filteredClients.length}
                  direction="up"
                />
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-white/55" />
              <input
                type="text"
                value={clientQuery}
                onChange={(e) => setClientQuery(e.target.value)}
                placeholder="search clients or notes..."
                aria-label="search clients or notes"
                className="h-8 w-full rounded-full border border-white/16 bg-white/[0.06] pl-8 pr-3 text-[12px] text-white/95 placeholder:text-white/45 transition-colors focus:border-white/32 focus:bg-white/[0.10] focus:outline-none"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-white/12 overflow-y-auto no-scrollbar rounded-b-[18px]">
            {filteredClients.length === 0 ? (
              <div className="px-5 py-8 text-center text-[11.5px] leading-[16px] text-white/60">
                no matching clients.
              </div>
            ) : (
              filteredClients.map((client) => {
                const isSelected = selectedClientId === client.id;
                const activeNotes = client.notes.filter((n) => n.useInMessages).length;
                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => onSelectClient(client.id)}
                    className={`relative flex w-full cursor-pointer items-start justify-between gap-2.5 px-5 py-3 text-left transition-colors ${
                      isSelected ? "text-white" : "hover:bg-white/[0.06]"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="ws-active-client-card"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-x-1.5 inset-y-1 rounded-xl border border-white/22 bg-white/[0.11]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative z-10 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[14px] font-medium leading-[19px] text-white/95">
                          {client.name.toLowerCase()}
                        </span>
                        <ChannelIcon
                          channel={client.preferredChannel}
                          className={`size-3 shrink-0 ${channelAccentClass(client.preferredChannel)}`}
                        />
                      </div>
                      <p className="truncate text-[11.5px] leading-[16px] text-white/62">
                        {(client.company || client.handle).toLowerCase()}
                      </p>
                      <p className="text-[11.5px] leading-[16px] text-white/50 tabular-nums">
                        updated {formatRelativeTime(client.updatedAt).toLowerCase()}
                      </p>
                    </div>
                    {activeNotes > 0 && (
                      <span
                        className={`relative z-10 shrink-0 rounded-full border px-2 py-0.5 text-[11px] leading-none tabular-nums ${
                          isSelected
                            ? "border-white/28 bg-white/[0.16] text-white"
                            : "border-violet-200/28 bg-violet-400/[0.14] text-violet-100"
                        }`}
                      >
                        {activeNotes} {activeNotes === 1 ? "note" : "notes"}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-2.5 lg:h-full lg:min-h-0">
        <MotionCard delay={0.02} className="relative z-20 shrink-0 space-y-2">
          <div className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <GlideSelect
                ariaLabel="Active client"
                placeholder="Attach client"
                value={selectedClientId ?? ""}
                onChange={(val) => onSelectClient(val || null)}
                size="sm"
                radius={999}
                menuWidth={200}
                align="left"
                options={[
                  { value: "", label: "No client", tag: "Clear" },
                  ...clients.map((c) => ({
                    value: c.id,
                    label: c.name,
                    tag: `${c.notes.filter((n) => n.useInMessages).length} notes`,
                  })),
                ]}
              />

              <motion.div whileTap={{ scale: 0.96 }}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 rounded-full border border-transparent px-3 text-xs text-white/75 transition-colors hover:border-white/18 hover:bg-white/[0.08] hover:text-white"
                  onClick={onOpenConnections}
                >
                  <Inbox className="size-3.5" />
                  Import
                </Button>
              </motion.div>

              <AnimatePresence>
                {activeThread && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={SPRING_SNAPPY}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-2.5 py-1 text-[11px] text-white/80"
                  >
                    <ChannelIcon
                      channel={activeThread.channel}
                      className={`size-3 ${channelAccentClass(activeThread.channel)}`}
                    />
                    <span className="font-medium text-white">
                      {getPlatformMeta(activeThread.channel).shortName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowThreadTimeline((v) => !v)}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] hover:text-white"
                    >
                      · {formatRelativeTime(activeThread.receivedAt)}
                    </button>
                    <button
                      type="button"
                      onClick={onClearActiveThread}
                      aria-label="Detach imported thread"
                      className="ml-0.5 cursor-pointer rounded-full hover:text-white"
                    >
                      <X className="size-3" />
                    </button>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-1.5">
              {text.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClear}
                  disabled={loading}
                  className="h-7 rounded-full px-2.5 text-xs text-white/70 hover:bg-white/[0.08] hover:text-white"
                >
                  Clear
                </Button>
              )}
              <GlideSelect
                ariaLabel="Load demo preset"
                placeholder="Samples"
                value=""
                onChange={(id) => {
                  const hit = SAMPLE_REQUESTS.find((s) => s.id === id);
                  if (hit) onSelectSample(hit.text);
                }}
                options={SAMPLE_REQUESTS.map((s) => ({
                  value: s.id,
                  label: s.title,
                }))}
                showTags={false}
                size="sm"
                radius={999}
                menuWidth={248}
                align="right"
              />
            </div>
          </div>

          <AnimatePresence initial={false}>
            {activeThread && showThreadTimeline && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                className="overflow-hidden rounded-xl border border-white/15 bg-white/[0.05]"
              >
                <div className="space-y-1.5 px-4 py-3">
                  {activeThread.messages.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-start justify-between gap-3 text-[11px]"
                    >
                      <div className="min-w-0 truncate text-white/75">
                        <span className="font-medium text-white">{m.sender}: </span>
                        {m.text}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-white/60">
                        {formatDateTime(m.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {(showComposer || (previewMasked && !previewError)) && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] text-white/60">
                paste client chat, dm, or email
              </span>
              {hinglishDetected && (
                <Badge variant="unclear" className="px-2 py-0 text-[9.5px]">
                  Hinglish detected
                </Badge>
              )}
            </div>

            {previewMasked && !previewError ? (
              <div className="max-h-[140px] overflow-y-auto no-scrollbar whitespace-pre-wrap rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 text-[13px] leading-6 text-white/95">
                {displayMaskedPreview ? (
                  displayMaskedPreview
                    .split(/(\[(?:EMAIL|PHONE|PERSON)_\d+\])/g)
                    .map((part, idx) => {
                      if (/^\[(EMAIL|PHONE|PERSON)_\d+\]$/.test(part)) {
                        const canReveal = Boolean(displayVault?.has(part));
                        const revealed = revealedChips.has(part) && canReveal;
                        return (
                          <Tooltip key={`${part}-${idx}`}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => {
                                  if (canReveal) toggleChip(part);
                                }}
                                className={`mx-0.5 inline-flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11.5px] font-medium align-baseline transition-colors ${
                                  revealed
                                    ? "border-emerald-200/45 bg-emerald-400/22 text-emerald-50 hover:bg-emerald-400/30"
                                    : "border-white/30 bg-white/16 text-white hover:bg-white/24"
                                }`}
                              >
                                {canReveal &&
                                  (revealed ? (
                                    <EyeOff className="size-3" />
                                  ) : (
                                    <Eye className="size-3" />
                                  ))}
                                {revealed ? displayVault!.get(part) : part}
                              </button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {revealed
                                ? "Unmasked locally from browser vault. Click to re-mask."
                                : "Masked locally — click to unmask in browser only."}
                            </TooltipContent>
                          </Tooltip>
                        );
                      }
                      return <React.Fragment key={`t-${idx}`}>{part}</React.Fragment>;
                    })
                ) : (
                  <span className="text-white/55">
                    Paste a message to preview interactive PII chips.
                  </span>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/15 bg-white/[0.04] transition-colors focus-within:border-white/30 focus-within:bg-white/[0.06]">
                <Textarea
                  value={text}
                  onChange={(e) => onTextChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      (e.metaKey || e.ctrlKey) &&
                      e.key === "Enter" &&
                      !isEmpty &&
                      !overLimit &&
                      !loading &&
                      !previewError
                    ) {
                      e.preventDefault();
                      onSubmit();
                    }
                  }}
                  placeholder="Paste a WhatsApp chat, Hinglish DM, email, or pick a demo preset from Samples..."
                  className="min-h-[96px] max-h-[124px] resize-none rounded-2xl border-0 bg-transparent px-4 py-3 text-[13.5px] leading-6 text-white/95 shadow-none placeholder:text-white/45 focus-visible:ring-0"
                  disabled={loading}
                />
              </div>
            )}

            <AnimatePresence>
              {liveVagueTerms.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span className="font-mono text-[10px] text-white/60">
                    Vague radar:
                  </span>
                  {liveVagueTerms.slice(0, 5).map((v) => (
                    <span
                      key={v.term}
                      title={v.reason}
                      className="rounded-full border border-amber-200/35 bg-amber-300/[0.16] px-2 py-0.5 text-[10px] font-medium text-amber-50"
                    >
                      {v.term}
                    </span>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {detectedTimestamps.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <Clock className="size-3 text-white/60" />
                  {detectedTimestamps.slice(0, 3).map((ts, i) => (
                    <span
                      key={`${ts.raw}-${i}`}
                      className="rounded-full border border-white/18 bg-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-white/80"
                    >
                      {ts.label}
                    </span>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {(previewError || submitError) && (
              <motion.p
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-xs text-rose-200"
              >
                {previewError ?? submitError}
              </motion.p>
            )}
          </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 text-[11.5px] text-white/75">
              <label className="inline-flex cursor-pointer items-center gap-2.5 transition-colors hover:text-white">
                <Switch
                  checked={previewMasked}
                  onCheckedChange={onPreviewMaskedChange}
                  aria-label="Preview masked PII chips"
                />
                <span>Masked PII</span>
              </label>
              <span className="h-3.5 w-px bg-white/18" aria-hidden="true" />
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="size-3.5 text-emerald-200" />
                <AnimatedNumber value={displayPiiTotal} className="font-medium text-white" />
              </span>
              <span className="h-3.5 w-px bg-white/18" aria-hidden="true" />
              <span className="font-mono tabular-nums text-white/75">
                {text.trim() ? text.trim().split(/\s+/).length : 0} words
              </span>
              {analyzedAt && (
                <>
                  <span className="hidden h-3.5 w-px bg-white/18 sm:inline-block" aria-hidden="true" />
                  <span className="hidden font-mono text-white/65 sm:inline">
                    {formatDateTime(analyzedAt)}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              {loading ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-white/70">
                  <Loader2 className="size-3 animate-spin" />
                  analyzing…
                </span>
              ) : analyzedAt && !isEmpty ? (
                <span className="text-[11px] text-white/55">
                  auto-analyzed
                </span>
              ) : null}
            </div>
          </div>
        </MotionCard>

        <MotionCard delay={0.04} className="shrink-0 border-y border-white/15 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
              <span
                className={`size-2 rounded-full ${
                  readyToQuote
                    ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.65)]"
                    : unclearCount > 0
                      ? "bg-amber-200 shadow-[0_0_8px_rgba(253,230,138,0.5)]"
                      : "bg-white/45"
                }`}
              />
              <span className="font-mono font-semibold tracking-tight text-white">
                <AnimatedNumber value={`${readinessPct}%`} /> Quote Readiness
              </span>
              <span className="text-white/40">·</span>
              <span
                className={`font-medium ${
                  readyToQuote ? "text-emerald-100" : "text-white/85"
                }`}
              >
                {readyToQuote
                  ? "Ready to Quote"
                  : result
                    ? `Do Not Quote Yet — ${missingCount} Missing, ${unclearCount} Unclear`
                    : "Do Not Quote Yet — Analyze a request to verify scope"}
              </span>
            </div>

            <span className="rounded-full border border-white/18 bg-white/[0.08] px-2.5 py-0.5 font-mono text-[10px] text-white/85">
              {confirmedCount}/6 confirmed
            </span>
          </div>

          <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-white/16">
            <motion.div
              initial={false}
              animate={{ width: `${(confirmedCount / 6) * 100}%` }}
              transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
              className="h-full bg-emerald-300/95"
            />
            <motion.div
              initial={false}
              animate={{ width: `${(unclearCount / 6) * 100}%` }}
              transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
              className="h-full bg-amber-200/85"
            />
          </div>
        </MotionCard>

        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/15">
            <div className="-mb-px flex items-center gap-6">
              <button
                type="button"
                onClick={() => setLowerTab("explain")}
                className={`relative cursor-pointer pb-2 text-[13px] transition-colors ${
                  lowerTab === "explain"
                    ? "font-medium text-white"
                    : "text-white/65 hover:text-white"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Lightbulb className="size-3.5" />
                  plain english
                  {explanation.replyOptions.length > 0 && (
                    <span className="font-mono text-[10.5px] text-white/70">
                      {explanation.replyOptions.length}
                    </span>
                  )}
                </span>
                {lowerTab === "explain" && (
                  <motion.span
                    layoutId="visionos-lower-underline"
                    transition={SPRING_SNAPPY}
                    className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-white shadow-[0_1px_6px_rgba(255,255,255,0.45)]"
                    aria-hidden="true"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setLowerTab("fields")}
                className={`relative cursor-pointer pb-2 text-[13px] transition-colors ${
                  lowerTab === "fields"
                    ? "font-medium text-white"
                    : "text-white/65 hover:text-white"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  scope
                  <span className="font-mono text-[10.5px] text-white/70">
                    {confirmedCount}/6
                  </span>
                </span>
                {lowerTab === "fields" && (
                  <motion.span
                    layoutId="visionos-lower-underline"
                    transition={SPRING_SNAPPY}
                    className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-white shadow-[0_1px_6px_rgba(255,255,255,0.45)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            {lowerTab === "fields" && (
              <div className="flex items-center gap-2 pb-2">
                <GlideSelect
                  ariaLabel="Filter by status"
                  value={filter}
                  onChange={setFilter}
                  size="sm"
                  radius={999}
                  menuWidth={168}
                  align="right"
                  options={[
                    { value: "all", label: "All", tag: "6" },
                    { value: "confirmed", label: "Confirmed", tag: String(confirmedCount) },
                    { value: "unclear", label: "Unclear", tag: String(unclearCount) },
                    { value: "missing", label: "To be confirmed", tag: String(missingCount) },
                  ]}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onOpenFields}
                  className="h-8 rounded-full px-3 text-xs text-white/70 hover:bg-white/[0.08] hover:text-white"
                >
                  Domain packs
                </Button>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar">
          <AnimatePresence mode="wait">
            {lowerTab === "fields" ? (
              <motion.div
                key="lower-fields"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              >
                {filteredFields.length === 0 ? (
                  <div className="rounded-2xl border border-white/12 bg-white/[0.03] px-5 py-10 text-center text-xs text-white/65">
                    No fields match the current filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {filteredFields.map((field) => {
                      const meta = getFieldMeta(field.key, domainPack);
                      const isManual = manualKeys.includes(field.key);
                      const isEditing = editingKey === field.key;
                      const vagueInField =
                        field.status === "unclear" && field.quote
                          ? detectVagueTerms(field.quote)
                          : [];

                      const StatusIcon =
                        field.status === "confirmed"
                          ? CheckCircle2
                          : field.status === "unclear"
                            ? AlertCircle
                            : Lock;

                      return (
                        <motion.div
                          key={field.key}
                          layout
                          whileHover={{ y: -1 }}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            if (field.offsets && !isEditing) {
                              onJumpToSource(field.offsets);
                            } else if (field.status === "missing" && !isEditing) {
                              setEditingKey(field.key);
                              setEditDraft("");
                            }
                          }}
                          className={`group relative flex flex-col justify-between gap-2.5 rounded-2xl border border-white/14 bg-white/[0.045] p-4 transition-colors hover:border-white/26 hover:bg-white/[0.08] ${
                            field.offsets || field.status === "missing"
                              ? "cursor-pointer"
                              : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[13px] font-medium tracking-tight text-white/95">
                              {meta.label}
                            </span>
                            <Badge
                              variant={field.status}
                              className="shrink-0 gap-1 px-2 py-0.5 text-[10px]"
                            >
                              <StatusIcon className="size-3" />
                              {field.status === "missing"
                                ? "Locked: To be confirmed"
                                : isManual
                                  ? "Confirmed (manual)"
                                  : STATUS_LABELS[field.status]}
                            </Badge>
                          </div>

                          {isEditing ? (
                            <div
                              className="flex items-center gap-1.5 pt-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSaveInlineEdit(field.key);
                                  if (e.key === "Escape") setEditingKey(null);
                                }}
                                placeholder="Type clarified value..."
                                className="h-8 min-w-0 flex-1 rounded-xl border border-white/24 bg-white/[0.1] px-2.5 text-xs text-white placeholder:text-white/45 focus:border-white/45 focus:outline-none"
                              />
                              <Button
                                size="sm"
                                className="h-8 rounded-full bg-white/92 px-3 text-[10.5px] font-medium text-slate-900 hover:bg-white"
                                disabled={!editDraft.trim()}
                                onClick={() => handleSaveInlineEdit(field.key)}
                              >
                                Save
                              </Button>
                              <button
                                type="button"
                                onClick={() => setEditingKey(null)}
                                className="cursor-pointer rounded-full p-1 text-white/65 transition-colors hover:bg-white/12 hover:text-white"
                              >
                                <X className="size-3" />
                              </button>
                            </div>
                          ) : (
                            <p className="line-clamp-2 text-xs leading-relaxed text-white/74">
                              {field.status === "missing"
                                ? `Click to confirm manually · ${meta.description}`
                                : field.value}
                            </p>
                          )}

                          {vagueInField.length > 0 && !isEditing && (
                            <div className="flex flex-wrap gap-1">
                              {vagueInField.slice(0, 2).map((v) => (
                                <span
                                  key={v.term}
                                  className="rounded-full border border-amber-200/35 bg-amber-300/[0.16] px-2 py-0 text-[9.5px] font-medium text-amber-50"
                                >
                                  &ldquo;{v.term}&rdquo;
                                </span>
                              ))}
                            </div>
                          )}

                          <div
                            className="mt-0.5 flex items-center justify-between gap-2 border-t border-white/12 pt-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {field.offsets ? (
                              <button
                                type="button"
                                onClick={() => onJumpToSource(field.offsets!)}
                                className="cursor-pointer font-mono text-[10.5px] text-white/72 underline-offset-4 hover:text-white hover:underline"
                              >
                                [chars {field.offsets[0]}–{field.offsets[1]}]
                              </button>
                            ) : isManual ? (
                              <span className="font-mono text-[10px] text-emerald-200">
                                Verified manually
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingKey(field.key);
                                  setEditDraft(field.value ?? "");
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 text-[10.5px] text-white/72 hover:text-white"
                              >
                                <Pencil className="size-2.5" />
                                Edit manually
                              </button>
                            )}

                            {!field.offsets && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyQuestion(field.key, meta.question)
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-white/72 transition-colors hover:text-white"
                                    aria-label={`Copy follow-up question for ${meta.label}`}
                                  >
                                    {copiedKey === field.key ? (
                                      <>
                                        <Check className="size-3 text-emerald-200" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="size-3" />
                                        Copy Q
                                      </>
                                    )}
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent>Copy follow-up question</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="lower-explain"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                className="h-full min-h-0"
              >
                <ExplainPanel
                  explanation={explanation}
                  clientName={activeClient?.name}
                  sourceText={text}
                  hasText={!isEmpty}
                />
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </div>
      </div>

      <aside className="relative z-10 flex min-w-0 flex-col gap-4 lg:h-full lg:min-h-0">
        <MotionCard delay={0.05} className="relative z-20 shrink-0">
          <NotesCardMorph
            heading={activeClient ? `${activeClient.name.toLowerCase()} notes` : "notes"}
            notes={morphNotes}
            onManage={onOpenClients}
            onAddNote={(title, body, useInMessages) => {
              if (activeClient) {
                onAddQuickNote(activeClient.id, body, useInMessages);
              } else {
                setScratchNotes((prev) => [
                  {
                    id: `scratch-${Date.now()}`,
                    title,
                    body,
                    timestamp: new Date().toISOString(),
                    useInMessages,
                  },
                  ...prev,
                ]);
              }
            }}
            onTogglePin={
              activeClient
                ? (noteId) => onToggleNote(activeClient.id, noteId)
                : (noteId) =>
                    setScratchNotes((prev) =>
                      prev.map((n) =>
                        n.id === noteId
                          ? { ...n, useInMessages: !n.useInMessages }
                          : n,
                      ),
                    )
            }
            onUpdateNote={
              activeClient
                ? (noteId, body) => onUpdateNote(activeClient.id, noteId, body)
                : (noteId, body) =>
                    setScratchNotes((prev) =>
                      prev.map((n) =>
                        n.id === noteId
                          ? { ...n, body, timestamp: new Date().toISOString() }
                          : n,
                      ),
                    )
            }
            onDeleteNote={
              activeClient
                ? (noteId) => onDeleteNote(activeClient.id, noteId)
                : (noteId) =>
                    setScratchNotes((prev) => prev.filter((n) => n.id !== noteId))
            }
          />
        </MotionCard>

        <MotionCard delay={0.07} className="flex min-h-0 flex-1 flex-col">
          <ClientVault activeClient={activeClient} displayVault={displayVault} />
        </MotionCard>
      </aside>
    </div>
  );
}
