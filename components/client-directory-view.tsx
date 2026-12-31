"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Clock,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  createClientId,
  createNoteId,
  type ChannelId,
  type ClientProfile,
  type MessageTone,
} from "@/lib/clients";
import { PLATFORMS, getPlatformMeta } from "@/lib/connections";
import { formatDateTime, formatRelativeTime } from "@/lib/timestamps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChannelIcon } from "@/components/channel-badge-icon";
import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/transition-primitives";

interface ClientsViewProps {
  clients: ClientProfile[];
  selectedClientId: string | null;
  onSelectClient: (clientId: string) => void;
  onAddClient: (client: ClientProfile) => void;
  onDeleteClient: (clientId: string) => void;
  onAddNote: (clientId: string, content: string, useInMessages: boolean) => void;
  onToggleNote: (clientId: string, noteId: string) => void;
  onDeleteNote: (clientId: string, noteId: string) => void;
  onUpdateClient: (clientId: string, patch: Partial<ClientProfile>) => void;
  onOpenInWorkspace: (clientId: string) => void;
}

const TONES: MessageTone[] = ["warm", "casual", "direct", "professional"];

export function ClientsView({
  clients,
  selectedClientId,
  onSelectClient,
  onAddClient,
  onDeleteClient,
  onAddNote,
  onToggleNote,
  onDeleteNote,
  onUpdateClient,
  onOpenInWorkspace,
}: ClientsViewProps) {
  const [query, setQuery] = React.useState("");
  const [noteDraft, setNoteDraft] = React.useState("");
  const [useForPersonalize, setUseForPersonalize] = React.useState(true);
  const [newOpen, setNewOpen] = React.useState(false);

  const [newName, setNewName] = React.useState("");
  const [newCompany, setNewCompany] = React.useState("");
  const [newChannel, setNewChannel] = React.useState<ChannelId>("whatsapp");
  const [newTone, setNewTone] = React.useState<MessageTone>("warm");
  const [newHandle, setNewHandle] = React.useState("");
  const [newInitialNote, setNewInitialNote] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.notes.some((n) => n.content.toLowerCase().includes(q)),
    );
  }, [clients, query]);

  const activeClient =
    clients.find((c) => c.id === selectedClientId) ?? filtered[0] ?? null;

  const handleCreateClient = () => {
    if (!newName.trim()) return;
    const nowIso = new Date().toISOString();
    const client: ClientProfile = {
      id: createClientId(),
      name: newName.trim(),
      company: newCompany.trim() || "Independent client",
      preferredChannel: newChannel,
      preferredTone: newTone,
      handle: newHandle.trim() || getPlatformMeta(newChannel).name,
      timezone: "Local",
      tags: [],
      notes: newInitialNote.trim()
        ? [
            {
              id: createNoteId(),
              content: newInitialNote.trim(),
              createdAt: nowIso,
              updatedAt: nowIso,
              useInMessages: true,
            },
          ]
        : [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    onAddClient(client);
    onSelectClient(client.id);
    setNewName("");
    setNewCompany("");
    setNewHandle("");
    setNewInitialNote("");
    setNewOpen(false);
  };

  const handleSubmitNote = () => {
    if (!activeClient || !noteDraft.trim()) return;
    onAddNote(activeClient.id, noteDraft.trim(), useForPersonalize);
    setNoteDraft("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-medium tracking-tight text-white/95">
            Clients &amp; personal notes
          </h1>
          <Badge
            variant="outline"
            className="border-white/18 bg-white/[0.08] font-mono tabular-nums text-[11px] text-white/85"
          >
            {clients.length}
          </Badge>
        </div>
        <Button
          size="sm"
          className="rounded-full"
          onClick={() => setNewOpen(true)}
        >
          <UserPlus className="size-3.5" />
          New client
        </Button>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
        <div className="surface-card overflow-hidden">
          <div className="border-b border-white/15 bg-white/[0.03] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-white/60" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search clients or notes..."
                className="h-8.5 w-full rounded-xl border border-white/16 bg-white/[0.06] pl-8 pr-3 text-xs text-white/95 placeholder:text-white/45 transition-colors focus:border-white/32 focus:bg-white/[0.10] focus:outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-white/12">
            {filtered.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-white/65">
                No matching clients.
              </div>
            ) : (
              filtered.map((client) => {
                const isSelected = activeClient?.id === client.id;
                const activeNotes = client.notes.filter((n) => n.useInMessages).length;
                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => onSelectClient(client.id)}
                    className={`relative flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? "text-white"
                        : "hover:bg-white/[0.07]"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="active-client-row"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-x-1.5 inset-y-1 rounded-xl border border-white/22 bg-white/[0.13]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative z-10 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-medium text-white/95">
                          {client.name}
                        </span>
                        <ChannelIcon
                          channel={client.preferredChannel}
                          className="size-3 shrink-0 text-white/75"
                        />
                      </div>
                      <p className="truncate text-[11px] text-white/65">
                        {client.company}
                      </p>
                      <p className="font-mono tabular-nums text-[10px] text-white/50">
                        Updated {formatRelativeTime(client.updatedAt)}
                      </p>
                    </div>
                    {activeNotes > 0 && (
                      <Badge
                        variant="unclear"
                        className="relative z-10 shrink-0 border-violet-200/30 bg-violet-400/[0.16] px-1.5 py-0 text-[10px] text-violet-100"
                      >
                        {activeNotes} note{activeNotes === 1 ? "" : "s"}
                      </Badge>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {activeClient ? (
          <div className="space-y-5">
            <div className="surface-card space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-medium tracking-tight text-white/95">
                      {activeClient.name}
                    </h2>
                    <span className="rounded-full border border-white/15 bg-white/[0.07] px-2 py-0.5 text-[11px] text-white/75">
                      {activeClient.company}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/65">
                    <span className="inline-flex items-center gap-1">
                      <ChannelIcon
                        channel={activeClient.preferredChannel}
                        className="size-3 text-white/75"
                      />
                      {activeClient.handle}
                    </span>
                    <span className="opacity-45">·</span>
                    <span>{activeClient.timezone}</span>
                    <span className="opacity-45">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[10.5px]">
                      <Clock className="size-3" />
                      Added {formatDateTime(activeClient.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    className="h-8 rounded-full px-3.5 text-xs"
                    onClick={() => onOpenInWorkspace(activeClient.id)}
                  >
                    Open in workspace
                    <ArrowUpRight className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-full text-white/65 hover:bg-white/[0.12] hover:text-rose-200"
                    aria-label={`Delete ${activeClient.name}`}
                    onClick={() => onDeleteClient(activeClient.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-white/15 pt-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-white/65">Channel:</span>
                  {PLATFORMS.slice(0, 4).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onUpdateClient(activeClient.id, { preferredChannel: p.id })
                      }
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all ${
                        activeClient.preferredChannel === p.id
                          ? "border-white/30 bg-white/22 text-white"
                          : "border-white/15 bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white"
                      }`}
                    >
                      <ChannelIcon channel={p.id} className="size-3" />
                      {p.shortName}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-white/65">Default tone:</span>
                  {TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() =>
                        onUpdateClient(activeClient.id, { preferredTone: tone })
                      }
                      className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all ${
                        activeClient.preferredTone === tone
                          ? "border-violet-200/35 bg-violet-400/[0.20] text-violet-100"
                          : "border-white/15 bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white"
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-white/[0.03] px-5 py-3">
                <span className="flex items-center gap-2 text-[13px] font-medium text-white/95">
                  <span className="inline-flex size-6 items-center justify-center rounded-lg border border-violet-200/30 bg-violet-400/[0.16]">
                    <Sparkles className="size-3.5 text-violet-100" />
                  </span>
                  Personal notes
                </span>
                <span className="text-[11px] text-white/60">
                  Pinned notes auto-personalize your humanized replies
                </span>
              </div>

              <div className="space-y-3 p-5">
                <Textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      handleSubmitNote();
                    }
                  }}
                  placeholder={`Add something personal about ${activeClient.name} (e.g. prefers WhatsApp voice notes, launching before an event, hates jargon, likes clear price ranges)...`}
                  className="min-h-[82px] rounded-xl border border-white/16 bg-white/[0.055] p-3 text-xs leading-relaxed text-white/95 placeholder:text-white/45 focus-visible:border-white/32 focus-visible:bg-white/[0.09]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setUseForPersonalize((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                      useForPersonalize
                        ? "border-violet-200/35 bg-violet-400/[0.18] text-violet-100"
                        : "border-white/15 bg-white/[0.06] text-white/70 hover:bg-white/[0.10]"
                    }`}
                  >
                    <Pin className="size-3" />
                    {useForPersonalize ? "Use in messages" : "Private note only"}
                  </button>
                  <Button
                    size="sm"
                    className="h-7 rounded-full px-3 text-xs"
                    disabled={!noteDraft.trim()}
                    onClick={handleSubmitNote}
                  >
                    <Plus className="size-3.5" />
                    Save note
                  </Button>
                </div>
              </div>

              <div className="space-y-2 border-t border-white/15 p-4">
                {activeClient.notes.length === 0 ? (
                  <div className="px-5 py-6 text-center text-xs text-white/60">
                    No personal notes yet for {activeClient.name}.
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {activeClient.notes.map((note) => (
                      <motion.div
                        key={note.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12, height: 0 }}
                        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/14 bg-white/[0.055] px-4 py-3 transition-colors hover:bg-white/[0.09]"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <p className="text-xs leading-relaxed text-white/92">
                            {note.content}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-[10px] text-white/60">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-2.5" />
                              {formatDateTime(note.updatedAt)}
                            </span>
                            {note.useInMessages && (
                              <Badge
                                variant="unclear"
                                className="border-violet-200/30 bg-violet-400/[0.16] px-1.5 py-0 font-sans text-[9px] text-violet-100"
                              >
                                Active in replies
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className={`size-7 rounded-full hover:bg-white/[0.12] ${
                              note.useInMessages
                                ? "text-violet-200"
                                : "text-white/60"
                            }`}
                            aria-label={
                              note.useInMessages
                                ? "Stop using note in messages"
                                : "Use note in messages"
                            }
                            onClick={() => onToggleNote(activeClient.id, note.id)}
                          >
                            {note.useInMessages ? (
                              <Pin className="size-3.5" />
                            ) : (
                              <PinOff className="size-3.5" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full text-white/60 hover:bg-white/[0.12] hover:text-rose-200"
                            aria-label="Delete note"
                            onClick={() => onDeleteNote(activeClient.id, note.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="surface-card flex min-h-[260px] items-center justify-center p-8 text-xs text-white/65">
            Select or create a client to manage personal notes.
          </div>
        )}
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">New client</DialogTitle>
            <DialogDescription className="text-white/70">
              Save personal notes once and reuse them whenever you draft or humanize messages.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-white/90">Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Riya"
                  className="h-9 w-full rounded-xl border border-white/18 bg-white/[0.07] px-3 text-xs text-white placeholder:text-white/45 focus:border-white/35 focus:bg-white/[0.11] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-white/90">Company / project</label>
                <input
                  type="text"
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="Quiet Flow Studio"
                  className="h-9 w-full rounded-xl border border-white/18 bg-white/[0.07] px-3 text-xs text-white placeholder:text-white/45 focus:border-white/35 focus:bg-white/[0.11] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-white/90">Preferred channel</label>
                <select
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value as ChannelId)}
                  className="h-9 w-full rounded-xl border border-white/18 bg-white/[0.07] px-3 text-xs text-white focus:border-white/35 focus:bg-white/[0.11] focus:outline-none"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#142022] text-white">
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-white/90">Tone</label>
                <select
                  value={newTone}
                  onChange={(e) => setNewTone(e.target.value as MessageTone)}
                  className="h-9 w-full rounded-xl border border-white/18 bg-white/[0.07] px-3 text-xs text-white focus:border-white/35 focus:bg-white/[0.11] focus:outline-none"
                >
                  {TONES.map((t) => (
                    <option key={t} value={t} className="bg-[#142022] text-white">
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-white/90">Handle or contact label</label>
              <input
                type="text"
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="@handle or channel label"
                className="h-9 w-full rounded-xl border border-white/18 bg-white/[0.07] px-3 text-xs text-white placeholder:text-white/45 focus:border-white/35 focus:bg-white/[0.11] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-white/90">First personal note (optional)</label>
              <Textarea
                value={newInitialNote}
                onChange={(e) => setNewInitialNote(e.target.value)}
                placeholder="e.g. Replies fastest on WhatsApp after 6pm, likes concise messages."
                className="min-h-[70px] rounded-xl border border-white/18 bg-white/[0.07] p-2.5 text-xs text-white placeholder:text-white/45 focus-visible:border-white/35 focus-visible:bg-white/[0.11]"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-white/15 pt-3.5">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full border-white/20 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] hover:text-white"
              onClick={() => setNewOpen(false)}
            >
              Cancel
            </Button>
            <Button size="sm" className="rounded-full" disabled={!newName.trim()} onClick={handleCreateClient}>
              Create client
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
