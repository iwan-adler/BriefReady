"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Clock, Eye, EyeOff, ShieldCheck } from "lucide-react";
import type { BriefField } from "@/schema/briefField";
import type { ImportedThread } from "@/lib/connections";
import { getPlatformMeta } from "@/lib/connections";
import type { DomainPackId } from "@/lib/domains";
import { getFieldMeta } from "@/lib/brief";
import { formatDateTime } from "@/lib/timestamps";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ChannelIcon } from "@/components/channel-badge-icon";
import { EASE_OUT_EXPO } from "@/components/transition-primitives";

interface SourceViewerProps {
  maskedText: string;
  fields: BriefField[];
  activeOffsets: [number, number] | null;
  activeThread?: ImportedThread | null;
  piiVault?: Map<string, string>;
  domainPack?: DomainPackId;
}

interface HighlightRange {
  start: number;
  end: number;
  kind: "confirmed" | "unclear" | "pii";
  label: string;
  token?: string;
  active: boolean;
}

export function SourceViewer({
  maskedText,
  fields,
  activeOffsets,
  activeThread = null,
  piiVault,
  domainPack = "web",
}: SourceViewerProps) {
  const [revealedTokens, setRevealedTokens] = React.useState<Set<string>>(
    () => new Set(),
  );
  const activeMarkRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    setRevealedTokens(new Set());
  }, [maskedText]);

  React.useEffect(() => {
    if (activeOffsets && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeOffsets]);

  const toggleToken = (token: string) => {
    setRevealedTokens((prev) => {
      const next = new Set(prev);
      if (next.has(token)) next.delete(token);
      else next.add(token);
      return next;
    });
  };

  const ranges = React.useMemo<HighlightRange[]>(() => {
    const out: HighlightRange[] = [];

    const tokenRe = /\[(EMAIL|PHONE|PERSON)_\d+\]/g;
    let m: RegExpExecArray | null;
    while ((m = tokenRe.exec(maskedText)) !== null) {
      const token = m[0];
      const kindLabel =
        m[1] === "EMAIL"
          ? "Email address"
          : m[1] === "PHONE"
            ? "Phone/account number"
            : "Personal name";
      out.push({
        start: m.index,
        end: m.index + token.length,
        kind: "pii",
        token,
        label: piiVault?.has(token)
          ? `${kindLabel} masked locally — click to unmask from browser vault`
          : `${kindLabel} masked locally`,
        active: false,
      });
    }

    const findNearestQuoteOffsets = (
      haystack: string,
      needle: string,
      hintStart: number,
    ): [number, number] | null => {
      if (!needle) return null;
      const findBest = (src: string, q: string): [number, number] | null => {
        if (!q) return null;
        let best: [number, number] | null = null;
        let bestDist = Number.POSITIVE_INFINITY;
        let from = 0;
        while (from <= src.length - q.length) {
          const idx = src.indexOf(q, from);
          if (idx === -1) break;
          const dist = hintStart >= 0 ? Math.abs(idx - hintStart) : idx;
          if (dist < bestDist) {
            bestDist = dist;
            best = [idx, idx + q.length];
          }
          from = idx + 1;
        }
        return best;
      };

      const exact = findBest(haystack, needle);
      if (exact) return exact;

      const lowerHaystack = haystack.toLowerCase();
      const lowerNeedle = needle.toLowerCase();
      const ci = findBest(lowerHaystack, lowerNeedle);
      if (ci) return ci;

      const trimmed = needle.trim();
      if (trimmed && trimmed !== needle) {
        return (
          findBest(haystack, trimmed) ??
          findBest(lowerHaystack, trimmed.toLowerCase())
        );
      }

      return null;
    };

    for (const f of fields) {
      if (f.status === "missing") continue;

      const origStart = f.offsets?.[0] ?? -1;
      const origEnd = f.offsets?.[1] ?? -1;
      const hasValidOrig =
        origStart >= 0 && origEnd <= maskedText.length && origEnd > origStart;

      let resolved: [number, number] | null = null;
      if (f.quote) {
        if (hasValidOrig && maskedText.slice(origStart, origEnd) === f.quote) {
          resolved = [origStart, origEnd];
        } else {
          resolved = findNearestQuoteOffsets(maskedText, f.quote, origStart);
        }
      }

      if (!resolved && hasValidOrig) {
        resolved = [origStart, origEnd];
      }

      if (!resolved) continue;
      const [start, end] = resolved;
      const isActive =
        activeOffsets !== null &&
        ((activeOffsets[0] === start && activeOffsets[1] === end) ||
          (f.offsets !== null &&
            activeOffsets[0] === f.offsets[0] &&
            activeOffsets[1] === f.offsets[1]));

      out.push({
        start,
        end,
        kind: f.status,
        label: `${getFieldMeta(f.key, domainPack).label} (${f.status}) · [chars ${start}–${end}]`,
        active: isActive,
      });
    }

    return out;
  }, [maskedText, fields, activeOffsets, piiVault, domainPack]);

  const renderedNodes = React.useMemo(() => {
    if (ranges.length === 0) return [maskedText];

    const sorted = [...ranges].sort((a, b) => {
      if (a.start !== b.start) return a.start - b.start;
      if (a.kind === "pii" && b.kind !== "pii") return -1;
      if (b.kind === "pii" && a.kind !== "pii") return 1;
      return b.end - a.end;
    });

    const nonOverlapping: HighlightRange[] = [];
    let cursor = 0;

    for (const r of sorted) {
      if (r.start < cursor || r.end <= r.start) continue;
      nonOverlapping.push(r);
      cursor = r.end;
    }

    const nodes: React.ReactNode[] = [];
    let pos = 0;

    for (const r of nonOverlapping) {
      if (r.start > pos) {
        nodes.push(
          <React.Fragment key={`t-${pos}`}>{maskedText.slice(pos, r.start)}</React.Fragment>,
        );
      }

      const slice = maskedText.slice(r.start, r.end);

      if (r.kind === "pii" && r.token) {
        const hasVaultValue = Boolean(piiVault?.has(r.token));
        const isRevealed = revealedTokens.has(r.token) && hasVaultValue;
        const displayValue = isRevealed ? piiVault!.get(r.token)! : slice;

        nodes.push(
          <Tooltip key={`p-${r.start}-${r.end}`}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => {
                  if (hasVaultValue) toggleToken(r.token!);
                }}
                className={`mx-0.5 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[12px] font-medium align-baseline transition-all ${
                  hasVaultValue ? "cursor-pointer active:scale-[0.97]" : "cursor-default"
                } ${
                  isRevealed
                    ? "border-emerald-200/40 bg-emerald-400/[0.20] text-emerald-100"
                    : "border-violet-200/40 bg-violet-400/[0.20] text-violet-100 hover:border-violet-200/55 hover:bg-violet-400/[0.30]"
                }`}
              >
                {hasVaultValue &&
                  (isRevealed ? (
                    <EyeOff className="size-3 shrink-0" />
                  ) : (
                    <Eye className="size-3 shrink-0" />
                  ))}
                <span>{displayValue}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isRevealed
                ? "Unmasked locally from in-memory vault (never sent to server). Click to re-mask."
                : r.label}
            </TooltipContent>
          </Tooltip>,
        );
      } else {
        const toneClass =
          r.kind === "confirmed"
            ? "bg-emerald-400/[0.16] text-white border-b-2 border-emerald-300/80"
            : "bg-violet-400/[0.18] text-white border-b-2 border-violet-200/80";

        nodes.push(
          <Tooltip key={`h-${r.start}-${r.end}`}>
            <TooltipTrigger asChild>
              <mark
                ref={r.active ? activeMarkRef : undefined}
                className={`cursor-default rounded-[5px] px-1 py-0.5 transition-all ${toneClass} ${
                  r.active
                    ? r.kind === "confirmed"
                      ? "bg-emerald-400/[0.26] ring-1 ring-white/60"
                      : "bg-violet-400/[0.28] ring-1 ring-white/60"
                    : ""
                }`}
              >
                {slice}
              </mark>
            </TooltipTrigger>
            <TooltipContent>{r.label}</TooltipContent>
          </Tooltip>,
        );
      }

      pos = r.end;
    }

    if (pos < maskedText.length) {
      nodes.push(
        <React.Fragment key={`t-${pos}`}>{maskedText.slice(pos)}</React.Fragment>,
      );
    }

    return nodes;
  }, [maskedText, ranges, piiVault, revealedTokens]);

  const piiCount = ranges.filter((r) => r.kind === "pii").length;

  return (
    <div className="space-y-4 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-white/75">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-300/90" />
            Confirmed quote
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-violet-200/90" />
            Unclear quote
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-violet-200" />
            Clickable PII chip ({piiCount})
          </span>
          {activeOffsets && (
            <span className="rounded-full border border-white/20 bg-white/[0.12] px-2.5 py-0.5 font-mono text-[10.5px] text-white">
              Focused: [chars {activeOffsets[0]}–{activeOffsets[1]}]
            </span>
          )}
        </div>

        {activeThread && (
          <div className="flex items-center gap-2 rounded-full border border-white/16 bg-white/[0.08] px-3 py-1 text-[11px] text-white/80">
            <ChannelIcon
              channel={activeThread.channel}
              className="size-3 text-white/85"
            />
            <span>{getPlatformMeta(activeThread.channel).name}</span>
            <span className="opacity-45">·</span>
            <Clock className="size-3" />
            <span className="font-mono">{formatDateTime(activeThread.receivedAt)}</span>
          </div>
        )}
      </div>

      {piiCount > 0 && (
        <p className="px-0.5 text-[11px] text-white/70">
          Click any{" "}
          <span className="rounded border border-violet-200/30 bg-violet-400/[0.16] px-1 py-0.5 font-mono text-[10.5px] text-violet-100">
            [PERSON_1]
          </span>{" "}
          /{" "}
          <span className="rounded border border-violet-200/30 bg-violet-400/[0.16] px-1 py-0.5 font-mono text-[10.5px] text-violet-100">
            [EMAIL_1]
          </span>{" "}
          /{" "}
          <span className="rounded border border-violet-200/30 bg-violet-400/[0.16] px-1 py-0.5 font-mono text-[10.5px] text-violet-100">
            [PHONE_1]
          </span>{" "}
          chip to unmask locally from your in-memory browser vault.
        </p>
      )}

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
        className="rounded-xl border border-white/15 bg-white/[0.05] p-4 whitespace-pre-wrap text-[15px] leading-8 text-white/95"
      >
        {maskedText ? renderedNodes : "No source text submitted."}
      </motion.div>

      {activeThread && activeThread.messages.length > 0 && (
        <div className="space-y-2.5 border-t border-white/15 pt-4">
          <span className="text-[11px] font-medium text-white/70">
            Message timeline ({activeThread.messages.length})
          </span>
          <div className="space-y-2">
            {activeThread.messages.map((msg, idx) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.22, ease: EASE_OUT_EXPO }}
                className="flex items-start justify-between gap-4 rounded-xl border border-white/14 bg-white/[0.055] px-3.5 py-2.5 text-xs transition-colors hover:bg-white/[0.09]"
              >
                <div className="min-w-0 space-y-0.5">
                  <span className="font-medium text-white/95">{msg.sender}</span>
                  <p className="text-white/75">{msg.text}</p>
                </div>
                <span className="shrink-0 rounded-full border border-white/14 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-white/65">
                  {formatDateTime(msg.timestamp)}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
