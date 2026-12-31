"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Check, Copy, Lock, Pencil, X } from "lucide-react";
import type { BriefField } from "@/schema/briefField";
import type { DomainPackId } from "@/lib/domains";
import { getFieldMeta, STATUS_LABELS } from "@/lib/brief";
import { detectVagueTerms } from "@/lib/hinglish";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EASE_OUT_EXPO } from "@/components/transition-primitives";

interface FieldCardProps {
  field: BriefField;
  index: number;
  domainPack?: DomainPackId;
  isManual?: boolean;
  onJumpToSource?: (offsets: [number, number]) => void;
  onManualConfirm?: (key: BriefField["key"], value: string) => void;
}

export function FieldCard({
  field,
  index,
  domainPack = "web",
  isManual = false,
  onJumpToSource,
  onManualConfirm,
}: FieldCardProps) {
  const meta = getFieldMeta(field.key, domainPack);
  const [copied, setCopied] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [draftValue, setDraftValue] = React.useState(field.value ?? "");

  const vagueTerms = React.useMemo(
    () => (field.status === "unclear" && field.quote ? detectVagueTerms(field.quote) : []),
    [field.status, field.quote],
  );

  const handleCopyQuestion = async () => {
    try {
      await navigator.clipboard.writeText(meta.question);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
    }
  };

  const handleSaveManual = () => {
    const clean = draftValue.trim();
    if (!clean || !onManualConfirm) return;
    onManualConfirm(field.key, clean);
    setEditing(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.28, ease: EASE_OUT_EXPO }}
      onClick={() => {
        if (field.offsets && !editing) onJumpToSource?.(field.offsets);
      }}
      className={`group px-6 py-4 transition-colors duration-200 hover:bg-white/[0.07] ${
        field.offsets ? "cursor-pointer" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-baseline gap-3">
          <span className="rounded-md border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-white/65">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="text-sm font-medium tracking-tight text-white/95">{meta.label}</h3>

            {editing ? (
              <div
                className="flex flex-wrap items-center gap-2 pt-0.5"
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  type="text"
                  autoFocus
                  value={draftValue}
                  onChange={(e) => setDraftValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveManual();
                    if (e.key === "Escape") setEditing(false);
                  }}
                  placeholder={`Enter confirmed ${meta.label.toLowerCase()}...`}
                  className="h-8.5 min-w-[200px] flex-1 rounded-xl border border-white/22 bg-white/[0.09] px-3 text-xs text-white placeholder:text-white/45 transition-colors focus:border-white/40 focus:bg-white/[0.14] focus:outline-none"
                />
                <Button
                  size="sm"
                  className="h-8 rounded-full px-3.5 text-xs"
                  onClick={handleSaveManual}
                  disabled={!draftValue.trim()}
                >
                  Confirm
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-full text-white/75 hover:bg-white/[0.12] hover:text-white"
                  onClick={() => setEditing(false)}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ) : field.status === "missing" ? (
              <p className="text-xs leading-relaxed text-white/65">
                Locked: To be confirmed — {meta.question}
              </p>
            ) : (
              <p className="text-sm leading-relaxed text-white/90">
                {field.value}
              </p>
            )}

            {vagueTerms.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {vagueTerms.map((v) => (
                  <span
                    key={v.term}
                    className="rounded-full border border-amber-200/35 bg-amber-300/[0.15] px-2 py-0.5 text-[10px] font-medium text-amber-100"
                  >
                    {v.language === "hinglish" ? "Hinglish · " : ""}
                    &ldquo;{v.term}&rdquo; — {v.reason}
                  </span>
                ))}
              </div>
            )}

            {field.status !== "missing" && field.quote && !isManual && (
              <div className="mt-2 rounded-r-lg border-l-2 border-white/25 bg-white/[0.045] py-1.5 pl-3 pr-2.5">
                <p className="font-mono text-xs leading-relaxed text-white/75">
                  &ldquo;{field.quote}&rdquo;
                </p>
                <div className="mt-1.5 flex items-center gap-3">
                  {field.offsets ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToSource?.(field.offsets!);
                      }}
                      className="cursor-pointer font-mono text-[11px] text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline"
                    >
                      [chars {field.offsets[0]}–{field.offsets[1]}] · Jump to source
                    </button>
                  ) : (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-default font-mono text-[11px] text-white/65">
                          Non-exact match (tier 2–4)
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        Verified via whitespace/case normalization or fuzzy match. Exact
                        offsets are omitted.
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
            )}

            {isManual && (
              <span className="block font-mono text-[10.5px] text-emerald-200">
                Manually confirmed after client clarification
              </span>
            )}
          </div>
        </div>

        <div
          className="flex shrink-0 items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {(field.status === "missing" || field.status === "unclear") && onManualConfirm && !editing && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 rounded-full text-white/65 hover:bg-white/[0.12] hover:text-white"
                  onClick={() => {
                    setDraftValue(field.value ?? "");
                    setEditing(true);
                  }}
                  aria-label={`Manually confirm ${meta.label}`}
                >
                  <Pencil className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Edit &amp; confirm manually</TooltipContent>
            </Tooltip>
          )}
          {field.status === "missing" && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 rounded-full text-white/65 hover:bg-white/[0.12] hover:text-white"
                  onClick={handleCopyQuestion}
                  aria-label={`Copy follow-up question for ${meta.label}`}
                >
                  {copied ? (
                    <Check className="size-3.5 text-emerald-200" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{copied ? "Copied" : "Copy question"}</TooltipContent>
            </Tooltip>
          )}
          <Badge variant={field.status}>
            {field.status === "missing" && <Lock className="size-3" />}
            {field.status === "missing"
              ? "Locked: To be confirmed"
              : isManual
                ? "Confirmed (manual)"
                : STATUS_LABELS[field.status]}
          </Badge>
        </div>
      </div>
    </motion.div>
  );
}
