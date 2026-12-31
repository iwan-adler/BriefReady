"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  Clock,
  Inbox,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import type { ChannelId, ClientProfile } from "@/lib/clients";
import {
  PLATFORMS,
  createSyncBatch,
  getPlatformMeta,
  parseImportedContent,
  type ConnectionState,
  type ImportedThread,
} from "@/lib/connections";
import { formatDateTime, formatRelativeTime } from "@/lib/timestamps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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

interface ConnectionsViewProps {
  connections: Record<ChannelId, ConnectionState>;
  onUpdateConnection: (id: ChannelId, patch: Partial<ConnectionState>) => void;
  inbox: ImportedThread[];
  onAddThread: (thread: ImportedThread) => void;
  onDeleteThread: (threadId: string) => void;
  onImportToWorkspace: (thread: ImportedThread) => void;
  clients: ClientProfile[];
}

export function ConnectionsView({
  connections,
  onUpdateConnection,
  inbox,
  onAddThread,
  onDeleteThread,
  onImportToWorkspace,
  clients,
}: ConnectionsViewProps) {
  const [filterChannel, setFilterChannel] = React.useState<ChannelId | "all">("all");
  const [syncingId, setSyncingId] = React.useState<ChannelId | "all" | null>(null);
  const [importModalChannel, setImportModalChannel] = React.useState<ChannelId | null>(null);
  const [pasteText, setPasteText] = React.useState("");
  const [configChannel, setConfigChannel] = React.useState<ChannelId | null>(null);
  const [accountDraft, setAccountDraft] = React.useState("");
  const [statusNote, setStatusNote] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const uploadTargetRef = React.useRef<ChannelId>("whatsapp");

  const connectedCount = Object.values(connections).filter((c) => c.connected).length;

  const filteredInbox = React.useMemo(() => {
    const sorted = [...inbox].sort(
      (a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt),
    );
    if (filterChannel === "all") return sorted;
    return sorted.filter((t) => t.channel === filterChannel);
  }, [inbox, filterChannel]);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(null), 3000);
  };

  const handleSync = (channel: ChannelId) => {
    setSyncingId(channel);
    setTimeout(() => {
      const thread = createSyncBatch(channel);
      onAddThread(thread);
      onUpdateConnection(channel, {
        connected: true,
        lastSyncedAt: new Date().toISOString(),
      });
      setSyncingId(null);
      flashNote(`Synced 1 new ${getPlatformMeta(channel).name} message`);
    }, 450);
  };

  const handleSyncAll = () => {
    const targets = Object.values(connections)
      .filter((c) => c.connected)
      .map((c) => c.id);
    if (targets.length === 0) {
      flashNote("Connect at least one app to sync.");
      return;
    }
    setSyncingId("all");
    setTimeout(() => {
      const nowIso = new Date().toISOString();
      const target = targets[Math.floor(Math.random() * targets.length)];
      onAddThread(createSyncBatch(target));
      for (const id of targets) {
        onUpdateConnection(id, { lastSyncedAt: nowIso });
      }
      setSyncingId(null);
      flashNote(`Synced across ${targets.length} connected apps`);
    }, 550);
  };

  const handleTriggerUpload = (channel: ChannelId) => {
    uploadTargetRef.current = channel;
    if (fileInputRef.current) {
      fileInputRef.current.accept = getPlatformMeta(channel).acceptedExtensions;
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const channel = uploadTargetRef.current;
    try {
      const content = await file.text();
      const thread = parseImportedContent(channel, content, file.name);
      onAddThread(thread);
      onUpdateConnection(channel, {
        connected: true,
        lastSyncedAt: new Date().toISOString(),
      });
      flashNote(`Imported ${thread.messages.length} message(s) from ${file.name}`);
    } catch {
      flashNote("Could not read that file.");
    }
  };

  const handlePasteImport = () => {
    if (!importModalChannel || !pasteText.trim()) return;
    const thread = parseImportedContent(importModalChannel, pasteText);
    onAddThread(thread);
    onUpdateConnection(importModalChannel, {
      connected: true,
      lastSyncedAt: new Date().toISOString(),
    });
    setPasteText("");
    setImportModalChannel(null);
    flashNote(`Imported ${thread.messages.length} message(s) from ${getPlatformMeta(importModalChannel).name}`);
  };

  const openConfig = (channel: ChannelId) => {
    setConfigChannel(channel);
    setAccountDraft(connections[channel].accountLabel);
  };

  const saveConfig = () => {
    if (!configChannel) return;
    onUpdateConnection(configChannel, {
      connected: true,
      accountLabel: accountDraft.trim() || `${getPlatformMeta(configChannel).name} workspace`,
      lastSyncedAt: connections[configChannel].lastSyncedAt ?? new Date().toISOString(),
    });
    setConfigChannel(null);
    flashNote(`Updated ${getPlatformMeta(configChannel).name} connection`);
  };

  const getClientName = (clientId: string | null) =>
    clientId ? clients.find((c) => c.id === clientId)?.name : null;

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-medium tracking-tight text-white/95">
            App connections
          </h1>
          <Badge
            variant="outline"
            className="border-white/18 bg-white/[0.08] font-mono text-[11px] text-white/85"
          >
            {connectedCount}/{PLATFORMS.length} connected
          </Badge>
          {statusNote && (
            <motion.span
              initial={{ opacity: 0, scale: 0.9, x: -6 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={SPRING_SNAPPY}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/35 bg-emerald-400/[0.16] px-2.5 py-0.5 text-[11px] font-medium text-emerald-100"
            >
              <Check className="size-3" />
              {statusNote}
            </motion.span>
          )}
        </div>

        <Button
          size="sm"
          className="rounded-full"
          onClick={handleSyncAll}
          disabled={syncingId !== null}
        >
          <RefreshCw
            className={`size-3.5 ${syncingId === "all" ? "animate-spin" : ""}`}
          />
          Sync all
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {PLATFORMS.map((platform, idx) => {
          const state = connections[platform.id];
          const isSyncing = syncingId === platform.id;
          return (
            <motion.div
              key={platform.id}
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: idx * 0.04, duration: 0.3, ease: EASE_OUT_EXPO }}
              whileHover={{ y: -2, transition: SPRING_SNAPPY }}
              className="surface-card flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-white/[0.09]"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl border border-white/20 bg-white/[0.10] text-white/90">
                      <ChannelIcon
                        channel={platform.id}
                        className="size-4 text-white/90"
                      />
                    </span>
                    <div>
                      <h2 className="text-sm font-medium tracking-tight text-white/95">
                        {platform.name}
                      </h2>
                      <p className="flex items-center gap-1.5 text-[11px] text-white/65">
                        <span
                          className={`size-1.5 rounded-full ${
                            state.connected
                              ? "bg-emerald-300/90"
                              : "bg-white/30"
                          }`}
                          aria-hidden="true"
                        />
                        {state.connected
                          ? state.accountLabel || "Local import active"
                          : "Not connected"}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={state.connected}
                    aria-label={`Toggle ${platform.name} connection`}
                    onCheckedChange={(checked) => {
                      if (checked && !state.accountLabel) {
                        openConfig(platform.id);
                      } else {
                        onUpdateConnection(platform.id, {
                          connected: checked,
                          lastSyncedAt: checked
                            ? state.lastSyncedAt ?? new Date().toISOString()
                            : state.lastSyncedAt,
                        });
                      }
                    }}
                  />
                </div>

                <p className="text-xs leading-relaxed text-white/70">
                  {platform.description}
                </p>

                <div className="flex items-center justify-between gap-2 text-[11px] text-white/65">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] text-white/75">
                    <Clock className="size-3" />
                    {state.lastSyncedAt
                      ? formatRelativeTime(state.lastSyncedAt)
                      : "Never synced"}
                  </span>
                  <button
                    type="button"
                    onClick={() => openConfig(platform.id)}
                    className="cursor-pointer font-medium text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline"
                  >
                    Configure
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-white/15 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 flex-1 rounded-full border-white/18 bg-white/[0.07] px-2.5 text-[11px] text-white/90 hover:bg-white/[0.14] hover:text-white"
                  onClick={() => handleTriggerUpload(platform.id)}
                >
                  <Upload className="size-3" />
                  Import file
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 flex-1 rounded-full border-white/18 bg-white/[0.07] px-2.5 text-[11px] text-white/90 hover:bg-white/[0.14] hover:text-white"
                  onClick={() => {
                    setImportModalChannel(platform.id);
                    setPasteText("");
                  }}
                >
                  <Plus className="size-3" />
                  Paste thread
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 rounded-full text-white/75 hover:bg-white/[0.12] hover:text-white"
                  aria-label={`Sync ${platform.name}`}
                  disabled={syncingId !== null}
                  onClick={() => handleSync(platform.id)}
                >
                  <RefreshCw className={`size-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-white/[0.04] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-6 items-center justify-center rounded-lg border border-white/18 bg-white/[0.08]">
              <Inbox className="size-3.5 text-white/80" />
            </span>
            <h2 className="text-[13px] font-medium tracking-tight text-white/95">
              Imported inbox
            </h2>
            <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] text-white/70">
              {filteredInbox.length}
            </span>
          </div>

          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-full border border-white/15 bg-white/[0.06] p-0.5">
            <button
              type="button"
              onClick={() => setFilterChannel("all")}
              className={`relative cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                filterChannel === "all"
                  ? "text-white"
                  : "text-white/65 hover:text-white"
              }`}
            >
              {filterChannel === "all" && (
                <motion.span
                  layoutId="inbox-filter-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full border border-white/25 bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">All</span>
            </button>
            {PLATFORMS.map((p) => {
              const count = inbox.filter((t) => t.channel === p.id).length;
              if (count === 0 && filterChannel !== p.id) return null;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setFilterChannel(p.id)}
                  className={`relative inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    filterChannel === p.id
                      ? "text-white"
                      : "text-white/65 hover:text-white"
                  }`}
                >
                  {filterChannel === p.id && (
                    <motion.span
                      layoutId="inbox-filter-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full border border-white/25 bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                      aria-hidden="true"
                    />
                  )}
                  <ChannelIcon channel={p.id} className="relative z-10 size-3" />
                  <span className="relative z-10">{p.shortName}</span>
                  <span className="relative z-10 opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredInbox.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-white/65">
            No messages imported for this channel yet. Upload an export, paste a thread, or click Sync.
          </div>
        ) : (
          <div className="divide-y divide-white/12">
            <AnimatePresence initial={false}>
              {filteredInbox.map((thread) => {
                const meta = getPlatformMeta(thread.channel);
                const matchedClient = getClientName(thread.clientId);
                return (
                  <motion.div
                    key={thread.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -16, height: 0 }}
                    transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors duration-200 hover:bg-white/[0.08] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/18 bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-white/85">
                          <ChannelIcon channel={thread.channel} className="size-3 text-white/80" />
                          {meta.name}
                        </span>
                        <span className="text-[13px] font-medium text-white/95">
                          {thread.senderName}
                        </span>
                        <span className="text-xs text-white/65">
                          · {thread.subject}
                        </span>
                        {matchedClient && (
                          <Badge
                            variant="unclear"
                            className="border-violet-200/35 bg-violet-400/[0.18] px-1.5 py-0 text-[10px] text-violet-100"
                          >
                            Linked: {matchedClient}
                          </Badge>
                        )}
                        {thread.unread && (
                          <span className="size-1.5 rounded-full bg-white/90" aria-label="Unread" />
                        )}
                      </div>
                      <p className="line-clamp-1 text-xs text-white/70">
                        {thread.rawText}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-white/55">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-2.5" />
                          {formatDateTime(thread.receivedAt)}
                        </span>
                        <span>({formatRelativeTime(thread.receivedAt)})</span>
                        <span>{thread.messages.length} msg</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <motion.div whileTap={{ scale: 0.96 }}>
                        <Button
                          size="sm"
                          className="h-7 rounded-full px-3 text-[11px]"
                          onClick={() => onImportToWorkspace(thread)}
                        >
                          Open in workspace
                          <ArrowUpRight className="size-3" />
                        </Button>
                      </motion.div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 rounded-full text-white/65 hover:bg-white/[0.12] hover:text-rose-200"
                        aria-label={`Remove thread from ${thread.senderName}`}
                        onClick={() => onDeleteThread(thread.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      <Dialog
        open={importModalChannel !== null}
        onOpenChange={(open) => {
          if (!open) setImportModalChannel(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white">
              Import from {importModalChannel ? getPlatformMeta(importModalChannel).name : ""}
            </DialogTitle>
            <DialogDescription className="text-white/70">
              Paste messages directly (timestamps like{" "}
              <code className="rounded border border-white/15 bg-white/[0.08] px-1 py-0.5 font-mono text-[11px] text-white/90">[12/02/2027, 09:42]</code> or email{" "}
              <code className="rounded border border-white/15 bg-white/[0.08] px-1 py-0.5 font-mono text-[11px] text-white/90">Date:</code> headers are parsed locally).
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={
              importModalChannel === "whatsapp"
                ? "[12/02/2027, 09:42] Riya: Hey! I need a 4-page yoga site by Feb 15."
                : importModalChannel === "email"
                  ? "From: Client <client@example.com>\nSubject: Website brief\nDate: Fri, 01 Jan 2027 09:40:00 GMT\n\nHi, we need..."
                  : "Paste conversation or JSON export here..."
            }
            className="min-h-[160px] rounded-xl border border-white/18 bg-white/[0.07] p-3 text-xs leading-relaxed text-white/95 placeholder:text-white/45 focus-visible:border-white/35 focus-visible:bg-white/[0.11]"
          />
          <DialogFooter className="border-t border-white/15 pt-3.5">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full border-white/20 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] hover:text-white"
              onClick={() => setImportModalChannel(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              disabled={!pasteText.trim()}
              onClick={handlePasteImport}
            >
              Import thread
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={configChannel !== null}
        onOpenChange={(open) => {
          if (!open) setConfigChannel(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-white">
              <Link2 className="size-4" />
              Configure {configChannel ? getPlatformMeta(configChannel).name : ""}
            </DialogTitle>
            <DialogDescription className="text-white/70">
              Local file &amp; paste imports work right away with zero external tokens. You can also wire a webhook endpoint to{" "}
              <code className="rounded border border-white/15 bg-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-white/90">
                {configChannel ? getPlatformMeta(configChannel).webhookPath : ""}
              </code>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-medium text-white/90">
              Workspace / account label
            </label>
            <input
              type="text"
              value={accountDraft}
              onChange={(e) => setAccountDraft(e.target.value)}
              placeholder="e.g. Studio WhatsApp, @yourhandle, hello@..."
              className="h-9 w-full rounded-xl border border-white/18 bg-white/[0.07] px-3 text-sm text-white placeholder:text-white/45 transition-colors focus:border-white/35 focus:bg-white/[0.11] focus:outline-none"
            />
          </div>
          <DialogFooter className="border-t border-white/15 pt-3.5">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full border-white/20 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] hover:text-white"
              onClick={() => setConfigChannel(null)}
            >
              Cancel
            </Button>
            <Button size="sm" className="rounded-full" onClick={saveConfig}>
              Save connection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
