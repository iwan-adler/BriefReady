"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Lock,
  Pin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wand2,
} from "lucide-react";
import type { ChannelId, ClientProfile, MessageTone } from "@/lib/clients";
import { PLATFORMS } from "@/lib/connections";
import {
  humanizeMessage,
  type HumanizeLength,
  type HumanizeResult,
} from "@/lib/humanize";
import { formatDateTime } from "@/lib/timestamps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import GlideSelect from "@/components/select-control";
import {
  AnimatedNumber,
  EASE_OUT_EXPO,
  SPRING_SNAPPY,
} from "@/components/transition-primitives";

export interface FlaggedUnclearItem {
  key: string;
  label: string;
  value: string;
  terms: string[];
}

interface HumanizerPanelProps {
  initialDraft: string;
  activeClient: ClientProfile | null;
  defaultChannel?: ChannelId;
  defaultTone?: MessageTone;
  compact?: boolean;
  flaggedItems?: FlaggedUnclearItem[];
}

const TONE_OPTIONS: { id: MessageTone; label: string }[] = [
  { id: "warm", label: "Warm" },
  { id: "casual", label: "Casual" },
  { id: "direct", label: "Direct" },
  { id: "professional", label: "Pro" },
];

const LENGTH_OPTIONS: { id: HumanizeLength; label: string }[] = [
  { id: "shorter", label: "Shorter" },
  { id: "balanced", label: "Balanced" },
  { id: "detailed", label: "Detailed" },
];

export function HumanizerPanel({
  initialDraft,
  activeClient,
  defaultChannel,
  defaultTone,
  compact = false,
  flaggedItems = [],
}: HumanizerPanelProps) {
  const [draft, setDraft] = React.useState(initialDraft);
  const [presetMode, setPresetMode] = React.useState<"whatsapp" | "email">("whatsapp");
  const [tone, setTone] = React.useState<MessageTone>(
    defaultTone ?? activeClient?.preferredTone ?? "casual",
  );
  const [channel, setChannel] = React.useState<ChannelId>(
    defaultChannel ?? activeClient?.preferredChannel ?? "whatsapp",
  );
  const [length, setLength] = React.useState<HumanizeLength>("balanced");
  const [variation, setVariation] = React.useState(0);
  const [disabledNoteIds, setDisabledNoteIds] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<HumanizeResult | null>(null);
  const [copied, setCopied] = React.useState(false);

  const [reviewOpen, setReviewOpen] = React.useState(false);
  const [acknowledgedKeys, setAcknowledgedKeys] = React.useState<string[]>([]);

  const flaggedSignature = flaggedItems.map((f) => f.key).join(",");

  React.useEffect(() => {
    setAcknowledgedKeys([]);
    setReviewOpen(false);
  }, [flaggedSignature]);

  React.useEffect(() => {
    if (initialDraft) setDraft(initialDraft);
  }, [initialDraft]);

  React.useEffect(() => {
    if (activeClient) {
      setTone(activeClient.preferredTone);
      if (!defaultChannel) setChannel(activeClient.preferredChannel);
    }
  }, [activeClient, defaultChannel]);

  React.useEffect(() => {
    if (defaultChannel) setChannel(defaultChannel);
  }, [defaultChannel]);

  React.useEffect(() => {
    if (defaultTone) setTone(defaultTone);
  }, [defaultTone]);

  const applyPresetMode = (mode: "whatsapp" | "email") => {
    setPresetMode(mode);
    if (mode === "whatsapp") {
      setChannel("whatsapp");
      setTone("casual");
      setLength("shorter");
    } else {
      setChannel("email");
      setTone("professional");
      setLength("balanced");
    }
  };

  const availableNotes = React.useMemo(
    () => (activeClient?.notes ?? []).filter((n) => n.useInMessages),
    [activeClient],
  );

  const selectedNotes = React.useMemo(
    () =>
      availableNotes
        .filter((n) => !disabledNoteIds.includes(n.id))
        .map((n) => n.content),
    [availableNotes, disabledNoteIds],
  );

  const toggleNote = (noteId: string) => {
    setDisabledNoteIds((prev) =>
      prev.includes(noteId) ? prev.filter((id) => id !== noteId) : [...prev, noteId],
    );
  };

  const allFlaggedReviewed =
    flaggedItems.length === 0 ||
    flaggedItems.every((it) => acknowledgedKeys.includes(it.key));

  const copyLocked = flaggedItems.length > 0 && !allFlaggedReviewed;

  const runHumanize = async (nextVariation = variation) => {
    if (!draft.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/humanize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: draft,
          tone,
          channel,
          length,
          clientName: activeClient?.name,
          personalNotes: selectedNotes,
          variation: nextVariation,
        }),
      });
      if (res.ok) {
        setResult((await res.json()) as HumanizeResult);
        return;
      }
      setResult(
        humanizeMessage({
          text: draft,
          tone,
          channel,
          length,
          clientName: activeClient?.name,
          personalNotes: selectedNotes,
          variation: nextVariation,
        }),
      );
    } catch {
      setResult(
        humanizeMessage({
          text: draft,
          tone,
          channel,
          length,
          clientName: activeClient?.name,
          personalNotes: selectedNotes,
          variation: nextVariation,
        }),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (copyLocked) {
      setReviewOpen(true);
      return;
    }
    const content = result?.output || draft;
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
    }
  };

  return (
    <div className={compact ? "space-y-3" : "surface-card relative z-10 overflow-hidden"}>
      {!compact && (
        <div className="relative z-30 flex flex-wrap items-center justify-between gap-3 rounded-t-[20px] border-b border-white/15 bg-white/[0.03] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-6 items-center justify-center rounded-lg border border-violet-200/30 bg-violet-400/[0.16]">
              <Wand2 className="size-3.5 text-violet-100" />
            </span>
            <h2 className="text-[13px] font-medium tracking-tight text-white/95">
              Humanize reply
            </h2>
            {activeClient && (
              <Badge
                variant="unclear"
                className="border-violet-200/30 bg-violet-400/[0.16] px-1.5 py-0 text-[10px] text-violet-100"
              >
                For {activeClient.name}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GlideSelect
              ariaLabel="Reply channel"
              value={channel}
              onChange={(v) => setChannel(v as ChannelId)}
              size="sm"
              radius={999}
              menuWidth={164}
              align="right"
              options={PLATFORMS.map((p) => ({
                value: p.id,
                label: p.name,
                tag: p.shortName,
              }))}
            />
          </div>
        </div>
      )}

      <div className={compact ? "space-y-3" : "space-y-4 p-5"}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-white/[0.06] p-0.5">
            <button
              type="button"
              onClick={() => applyPresetMode("whatsapp")}
              className={`relative cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                presetMode === "whatsapp"
                  ? "text-white"
                  : "text-white/65 hover:text-white"
              }`}
            >
              {presetMode === "whatsapp" && (
                <motion.span
                  layoutId={compact ? "reply-preset-c" : "reply-preset-m"}
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full border border-white/25 bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">WhatsApp Casual</span>
            </button>
            <button
              type="button"
              onClick={() => applyPresetMode("email")}
              className={`relative cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                presetMode === "email"
                  ? "text-white"
                  : "text-white/65 hover:text-white"
              }`}
            >
              {presetMode === "email" && (
                <motion.span
                  layoutId={compact ? "reply-preset-c" : "reply-preset-m"}
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full border border-white/25 bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">Formal Email</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {TONE_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTone(t.id)}
                className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition-all ${
                  tone === t.id
                    ? "border-violet-200/35 bg-violet-400/[0.20] text-violet-100"
                    : "border-white/15 bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
            <span className="mx-0.5 h-3 w-px bg-white/18" aria-hidden="true" />
            {LENGTH_OPTIONS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLength(l.id)}
                className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-all ${
                  length === l.id
                    ? "border-white/25 bg-white/[0.16] text-white"
                    : "border-transparent text-white/65 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {flaggedItems.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                copyLocked
                  ? "border-amber-200/35 bg-amber-300/[0.14]"
                  : "border-emerald-200/35 bg-emerald-400/[0.14]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-white/95">
                  {copyLocked ? (
                    <>
                      <AlertTriangle className="size-3.5 text-amber-200" />
                      <span>
                        Copy locked — review {flaggedItems.length} flagged unclear item
                        {flaggedItems.length === 1 ? "" : "s"}
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="size-3.5 text-emerald-200" />
                      <span>
                        All {flaggedItems.length} flagged item
                        {flaggedItems.length === 1 ? "" : "s"} reviewed · Copy unlocked
                      </span>
                    </>
                  )}
                </span>

                {copyLocked && (
                  <button
                    type="button"
                    onClick={() => setReviewOpen((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-violet-200/35 bg-violet-400/[0.22] px-2.5 py-1 text-[10.5px] font-medium text-white transition-colors hover:bg-violet-400/[0.32]"
                  >
                    <Unlock className="size-3" />
                    {reviewOpen ? "Hide checklist" : `Review ${flaggedItems.length} Flagged`}
                  </button>
                )}
              </div>

              <AnimatePresence initial={false}>
                {copyLocked && reviewOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                    className="mt-2.5 space-y-1.5 overflow-hidden border-t border-white/15 pt-2.5"
                  >
                    {flaggedItems.map((it) => {
                      const checked = acknowledgedKeys.includes(it.key);
                      return (
                        <label
                          key={it.key}
                          className="flex cursor-pointer items-start gap-2 rounded-lg border border-transparent px-2 py-1.5 text-[11px] transition-colors hover:border-white/15 hover:bg-white/[0.08]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setAcknowledgedKeys((prev) =>
                                prev.includes(it.key)
                                  ? prev.filter((k) => k !== it.key)
                                  : [...prev, it.key],
                              )
                            }
                            className="mt-0.5 accent-violet-300"
                          />
                          <div className="min-w-0">
                            <span className="font-medium text-white/95">{it.label}:</span>{" "}
                            <span className="text-white/75">{it.value}</span>
                            {it.terms.length > 0 && (
                              <span className="ml-1.5 rounded border border-amber-200/30 bg-amber-300/[0.16] px-1 py-0.5 font-mono text-[9.5px] text-amber-100">
                                {it.terms.join(", ")}
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                    <div className="flex justify-end pt-1">
                      <Button
                        size="sm"
                        className="h-7 rounded-full px-3 text-[11px]"
                        onClick={() => {
                          setAcknowledgedKeys(flaggedItems.map((it) => it.key));
                          setReviewOpen(false);
                        }}
                      >
                        <CheckCircle2 className="size-3" />
                        Acknowledge all &amp; unlock copy
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {availableNotes.length > 0 && (
          <div className="space-y-1.5">
            <span className="flex items-center gap-1 text-[11px] text-white/70">
              <Pin className="size-3 text-violet-200" />
              Client notes applied ({selectedNotes.length}/{availableNotes.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {availableNotes.map((note) => {
                const active = !disabledNoteIds.includes(note.id);
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => toggleNote(note.id)}
                    className={`max-w-full cursor-pointer truncate rounded-full border px-2.5 py-0.5 text-[11px] transition-all ${
                      active
                        ? "border-violet-200/30 bg-violet-400/[0.16] text-violet-100"
                        : "border-white/15 bg-white/[0.04] text-white/50 line-through"
                    }`}
                  >
                    {note.content}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className={`grid grid-cols-1 gap-3 ${compact ? "" : "md:grid-cols-2"}`}>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5 text-[11px] text-white/70">
              <span className="font-medium">Draft</span>
              <span className="font-mono text-[10.5px] text-white/55">{draft.length} chars</span>
            </div>
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Paste any stiff draft, email, or Hinglish WhatsApp reply here to humanize it..."
              className="min-h-[144px] rounded-xl border border-white/16 bg-white/[0.055] p-3.5 text-xs leading-relaxed text-white/95 placeholder:text-white/45 transition-colors focus-visible:border-white/32 focus-visible:bg-white/[0.09]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5 text-[11px] text-white/70">
              <span className="flex items-center gap-1.5 font-medium">
                <Sparkles className="size-3 text-violet-200" />
                Humanized output
              </span>
              {result && (
                <span className="inline-flex items-center gap-2 font-mono text-[10.5px] font-medium text-emerald-100">
                  <span className="relative h-1.5 w-16 overflow-hidden rounded-full border border-white/15 bg-white/[0.10]">
                    <motion.span
                      initial={{ width: 0 }}
                      animate={{ width: `${result.score}%` }}
                      transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
                      className="absolute inset-y-0 left-0 rounded-full bg-emerald-300/90"
                    />
                  </span>
                  <AnimatedNumber value={`${result.score}%`} />
                </span>
              )}
            </div>
            <div className="min-h-[144px] whitespace-pre-wrap rounded-xl border border-white/16 bg-white/[0.055] p-3.5 text-xs leading-relaxed text-white/95">
              <AnimatePresence mode="wait">
                {result?.output ? (
                  <motion.span
                    key={result.generatedAt}
                    initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    className="block"
                  >
                    {result.output}
                  </motion.span>
                ) : (
                  <motion.span
                    key="placeholder"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-white/50"
                  >
                    Hit Humanize to rewrite this in {presetMode === "whatsapp" ? "WhatsApp Casual" : "Formal Email"} style
                    {activeClient ? ` personalized for ${activeClient.name}` : ""}.
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {result && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {result.changes.slice(0, 4).map((c) => (
                <Badge
                  key={c}
                  variant="confirmed"
                  className="border-emerald-200/35 bg-emerald-400/[0.16] px-1.5 py-0 text-[10px] text-emerald-100"
                >
                  {c}
                </Badge>
              ))}
              {result.mode === "llm" && (
                <Badge
                  variant="unclear"
                  className="border-violet-200/35 bg-violet-400/[0.18] px-1.5 py-0 text-[10px] text-violet-100"
                >
                  LLM
                </Badge>
              )}
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-white/60">
              <Clock className="size-2.5" />
              {formatDateTime(result.generatedAt)}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
          <div className="flex items-center gap-1.5">
            {result && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 rounded-full border-white/18 bg-white/[0.08] px-3 text-[11px] text-white/90 hover:bg-white/[0.14] hover:text-white"
                disabled={loading || !draft.trim()}
                onClick={() => {
                  const next = variation + 1;
                  setVariation(next);
                  void runHumanize(next);
                }}
              >
                <RefreshCw className="size-3" />
                Re-roll
              </Button>
            )}
            <Button
              variant={copyLocked ? "secondary" : "outline"}
              size="sm"
              className={`h-7 rounded-full px-3 text-[11px] ${
                copyLocked
                  ? "border border-amber-200/35 bg-amber-300/[0.16] text-amber-100 hover:bg-amber-300/[0.24]"
                  : "border-white/18 bg-white/[0.08] text-white/90 hover:bg-white/[0.14] hover:text-white"
              }`}
              disabled={!draft.trim() && !result?.output}
              onClick={handleCopy}
            >
              {copyLocked ? (
                <>
                  <Lock className="size-3 text-amber-200" />
                  Review {flaggedItems.length} Flagged → Unlock Copy
                </>
              ) : copied ? (
                <>
                  <Check className="size-3 text-emerald-200" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  Copy reply
                </>
              )}
            </Button>
          </div>

          <motion.div whileTap={{ scale: 0.96 }}>
            <Button
              size="sm"
              className="h-8 rounded-full px-4 text-xs"
              disabled={loading || !draft.trim()}
              onClick={() => void runHumanize(variation)}
            >
              {loading ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Humanizing
                </>
              ) : (
                <>
                  <Wand2 className="size-3.5" />
                  Humanize
                </>
              )}
            </Button>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
