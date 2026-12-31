"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Lightbulb,
  MessageSquareText,
  ShieldAlert,
} from "lucide-react";
import type { ClientExplanation, ReplyOption } from "@/lib/explain";
import { PredictionCard } from "@/components/response-strategy-panel";
import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/transition-primitives";

interface ExplainPanelProps {
  explanation: ClientExplanation;
  clientName?: string | null;
  sourceText?: string;
  hasText: boolean;
}

export function ExplainPanel({
  explanation,
  clientName,
  sourceText,
  hasText,
}: ExplainPanelProps) {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const handleCopy = async (opt: ReplyOption) => {
    try {
      await navigator.clipboard.writeText(opt.text);
      setCopiedId(opt.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
    }
  };

  if (!hasText) {
    return (
      <div className="surface-card flex h-full min-h-[260px] flex-col items-center justify-center px-6 py-10 text-center">
        <Lightbulb className="mb-2.5 size-6 text-white/45" />
        <p className="text-[14px] font-medium leading-[19px] text-white/90">
          select a dm or mail to decode
        </p>
        <p className="mt-1 max-w-sm text-[11.5px] leading-[16px] text-white/58">
          pick any thread from dms &amp; mail on the left (or load a sample above) to see what the client means and the best ways to reply.
        </p>
      </div>
    );
  }

  const riskBadgeClass =
    explanation.riskLevel === "high"
      ? "border-rose-200/35 bg-rose-400/[0.16] text-rose-100"
      : explanation.riskLevel === "medium"
        ? "border-amber-200/35 bg-amber-300/[0.16] text-amber-100"
        : "border-emerald-200/35 bg-emerald-400/[0.16] text-emerald-100";

  const riskLabel =
    explanation.riskLevel === "high"
      ? "high scope risk"
      : explanation.riskLevel === "medium"
        ? "clarify first"
        : "clear to quote";

  return (
    <div className="grid grid-cols-1 items-stretch gap-3 xl:h-full xl:min-h-0 xl:grid-cols-[minmax(0,1fr)_308px]">
      <div className="flex min-w-0 flex-col gap-3 xl:h-full xl:min-h-0">
        <div className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-white/[0.03] px-4 pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <Lightbulb className="size-4 text-white/80" />
              <h2 className="text-[21px] font-medium leading-[26px] tracking-[-0.02em] text-white">
                {clientName ? `what ${clientName.toLowerCase()} means` : "what they mean"}
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              {explanation.hinglish && (
                <span className="rounded-full border border-white/18 bg-white/[0.08] px-2 py-0.5 text-[11px] text-white/80">
                  hinglish
                </span>
              )}
              <span className={`rounded-full border px-2 py-0.5 text-[11px] ${riskBadgeClass}`}>
                {riskLabel}
              </span>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-3.5 no-scrollbar">
            <div className="shrink-0 space-y-1">
              <p
                data-preserve-case
                className="text-[15px] font-medium leading-[21px] text-white/95"
              >
                {explanation.summary}
              </p>
              <p className="text-[11.5px] leading-[16px] text-white/62">
                {explanation.riskNote}
              </p>
            </div>

            {sourceText && (
              <p
                data-preserve-case
                className="shrink-0 line-clamp-2 rounded-xl border border-white/10 bg-white/[0.035] px-3.5 py-2 text-[12px] leading-[17px] text-white/74"
              >
                &ldquo;{sourceText.trim()}&rdquo;
              </p>
            )}

            {explanation.securityWarning && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200/35 bg-rose-400/[0.12] px-3 py-2">
                <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-rose-200" />
                <p className="text-[11.5px] leading-[16px] text-rose-50">
                  {explanation.securityWarning}
                </p>
              </div>
            )}

            {(explanation.clearPoints.length > 0 || explanation.openQuestions.length > 0) && (
              <div className="grid shrink-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-white/12 bg-white/[0.035] px-3.5 py-2.5">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-100">
                    <CheckCircle2 className="size-3.5 text-emerald-200" />
                    confirmed ({explanation.clearPoints.length})
                  </p>
                  {explanation.clearPoints.length === 0 ? (
                    <p className="text-[11.5px] leading-[15px] text-white/55">
                      nothing concrete locked in yet.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {explanation.clearPoints.map((pt) => (
                        <li
                          key={pt}
                          data-preserve-case
                          className="text-[11.5px] leading-[15px] text-white/84"
                        >
                          • {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-white/12 bg-white/[0.035] px-3.5 py-2.5">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-amber-100">
                    <AlertTriangle className="size-3.5 text-amber-200" />
                    still open ({explanation.openQuestions.length})
                  </p>
                  {explanation.openQuestions.length === 0 ? (
                    <p className="text-[11.5px] leading-[15px] text-white/55">
                      no obvious gaps — ready to quote.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {explanation.openQuestions.map((pt) => (
                        <li
                          key={pt}
                          data-preserve-case
                          className="text-[11.5px] leading-[15px] text-white/84"
                        >
                          • {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {explanation.whatTheyMean.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
                {explanation.whatTheyMean.slice(0, 5).map((item) => (
                  <span
                    key={item.phrase}
                    title={item.plainMeaning}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] leading-[15px] ${
                      item.risk === "watch"
                        ? "border-amber-200/25 bg-amber-300/[0.09] text-amber-50/90"
                        : "border-emerald-200/25 bg-emerald-400/[0.09] text-emerald-50/90"
                    }`}
                  >
                    <span className="font-medium">&ldquo;{item.phrase}&rdquo;</span>
                    <span className="text-white/55">→</span>
                    <span className="max-w-[180px] truncate text-white/75">
                      {item.plainMeaning}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="surface-card shrink-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-white/[0.03] px-4 pt-2.5 pb-2">
            <div className="flex items-center gap-2">
              <MessageSquareText className="size-4 text-white/80" />
              <h2 className="text-[21px] font-medium leading-[26px] tracking-[-0.02em] text-white">
                ways to reply
              </h2>
            </div>
            <span className="text-[11px] text-white/58">
              {explanation.replyOptions.length} options
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-2">
            {explanation.replyOptions.map((opt, idx) => (
              <motion.div
                key={opt.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.035, ease: EASE_OUT_EXPO }}
                className="flex flex-col justify-between gap-1.5 rounded-xl border border-white/14 bg-white/[0.04] p-2.5 transition-colors hover:border-white/24 hover:bg-white/[0.075]"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium leading-[17px] text-white/95">
                        {opt.label}
                      </p>
                      <p className="truncate text-[11px] leading-[14px] text-white/58">
                        {opt.bestFor}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-white/16 bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-white/72">
                      {opt.tone}
                    </span>
                  </div>

                  <p
                    data-preserve-case
                    className="line-clamp-3 whitespace-pre-wrap text-[11.5px] leading-[15px] text-white/78"
                  >
                    {opt.text}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-1.5">
                  <span className="text-[10.5px] text-emerald-200/80 tabular-nums">
                    {opt.score}% natural
                  </span>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => void handleCopy(opt)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-white/[0.1] px-2.5 py-0.5 text-[10.5px] font-medium text-white transition-colors hover:bg-white/[0.2]"
                  >
                    {copiedId === opt.id ? (
                      <>
                        <Check className="size-2.5 text-emerald-200" />
                        copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-2.5" />
                        copy
                      </>
                    )}
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <PredictionCard
        explanation={explanation}
        clientName={clientName}
      />
    </div>
  );
}
