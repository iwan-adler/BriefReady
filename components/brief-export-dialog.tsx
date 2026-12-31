"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, Copy, Download, Printer, Wand2 } from "lucide-react";
import type { BriefResult } from "@/lib/pipeline";
import type { ClientProfile } from "@/lib/clients";
import type { DomainPackId } from "@/lib/domains";
import {
  formatFollowUpMessage,
  formatMarkdownBrief,
  formatSignOffMarkdown,
} from "@/lib/brief";
import { formatDateTime } from "@/lib/timestamps";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import GlideSelect from "@/components/select-control";
import { HumanizerPanel } from "@/components/reply-composer-panel";
import { EASE_OUT_EXPO } from "@/components/transition-primitives";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  result: BriefResult | null;
  analyzedAt?: string | null;
  activeClient?: ClientProfile | null;
  domainPack?: DomainPackId;
  manualKeys?: string[];
}

type ExportFormat = "signoff" | "markdown" | "followup" | "json";

const FORMAT_OPTIONS = [
  { value: "signoff", label: "Sign-Off", tag: "Client" },
  { value: "markdown", label: "Markdown", tag: "Brief" },
  { value: "followup", label: "Follow-up", tag: "Reply" },
  { value: "json", label: "JSON", tag: "Raw" },
];

export function ExportDialog({
  open,
  onOpenChange,
  result,
  analyzedAt = null,
  activeClient = null,
  domainPack = "web",
  manualKeys = [],
}: ExportDialogProps) {
  const [format, setFormat] = React.useState<ExportFormat>("signoff");
  const [copied, setCopied] = React.useState(false);
  const [humanizeOpen, setHumanizeOpen] = React.useState(false);

  const contents = React.useMemo(() => {
    if (!result) return { signoff: "", markdown: "", followup: "", json: "" };
    const formattedTs = analyzedAt ? formatDateTime(analyzedAt) : undefined;
    return {
      signoff: formatSignOffMarkdown(result, {
        domainPack,
        clientName: activeClient?.name,
        timestamp: formattedTs,
        manualKeys,
      }),
      markdown: formatMarkdownBrief(result, domainPack),
      followup: formatFollowUpMessage(result, domainPack),
      json: JSON.stringify(
        {
          ...result,
          domainPack,
          manualKeys,
          analyzedAt: analyzedAt ?? undefined,
          client: activeClient
            ? { id: activeClient.id, name: activeClient.name, company: activeClient.company }
            : undefined,
        },
        null,
        2,
      ),
    };
  }, [result, analyzedAt, activeClient, domainPack, manualKeys]);

  const activeContent = contents[format];
  const fileExt = format === "json" ? "json" : "md";
  const fileName =
    format === "signoff"
      ? "client-sign-off.md"
      : format === "markdown"
        ? "project-brief.md"
        : format === "followup"
          ? "client-follow-up.md"
          : "brief-result.json";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeContent], {
      type: fileExt === "json" ? "application/json" : "text/markdown",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=760,height=900");
    if (!win) return;
    const escaped = activeContent
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    win.document.write(
      `<!doctype html><html><head><title>Client Scope Sign-Off</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","Helvetica Neue",sans-serif;max-width:720px;margin:40px auto;padding:0 24px;color:#111;line-height:1.6}pre{white-space:pre-wrap;font-family:inherit;font-size:14px}</style></head><body><pre>${escaped}</pre><script>window.print();</script></body></html>`,
    );
    win.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
            <div>
              <DialogTitle className="text-white">Export &amp; client sign-off</DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-2 pt-1 text-white/70">
                <span>Read-only confirmation summary, follow-up reply, or JSON.</span>
                {analyzedAt && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/18 bg-white/[0.08] px-2 py-0.5 font-mono text-[10.5px] text-white/80">
                    <Clock className="size-3" />
                    {formatDateTime(analyzedAt)}
                  </span>
                )}
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              {format === "followup" && (
                <Button
                  variant={humanizeOpen ? "default" : "outline"}
                  size="sm"
                  className={`h-8 rounded-full px-3 text-xs ${
                    humanizeOpen
                      ? ""
                      : "border-white/20 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] hover:text-white"
                  }`}
                  onClick={() => setHumanizeOpen((v) => !v)}
                >
                  <Wand2 className="size-3.5" />
                  Humanize
                </Button>
              )}
              <GlideSelect
                ariaLabel="Export format"
                value={format}
                onChange={(val) => {
                  setFormat(val as ExportFormat);
                  setCopied(false);
                }}
                options={FORMAT_OPTIONS}
                size="sm"
                menuWidth={172}
                align="right"
              />
            </div>
          </div>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {format === "followup" && humanizeOpen ? (
            <motion.div
              key="humanize-view"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="max-h-[420px] overflow-auto pr-1"
            >
              <HumanizerPanel
                initialDraft={contents.followup}
                activeClient={activeClient}
                compact
              />
            </motion.div>
          ) : (
            <motion.pre
              key={format}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              className="h-72 overflow-auto rounded-xl border border-white/16 bg-white/[0.06] p-4 font-mono text-xs leading-relaxed text-white/92 whitespace-pre-wrap"
            >
              {activeContent}
            </motion.pre>
          )}
        </AnimatePresence>

        <DialogFooter className="border-t border-white/15 pt-3.5">
          {format === "signoff" && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full border-white/20 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] hover:text-white"
              onClick={handlePrint}
              disabled={!result}
            >
              <Printer className="size-3.5" />
              Print / PDF
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="rounded-full border-white/20 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] hover:text-white"
            onClick={handleCopy}
            disabled={!result}
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-200" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button
            size="sm"
            className="rounded-full"
            onClick={handleDownload}
            disabled={!result}
          >
            <Download className="size-3.5" />
            Download {fileName}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
