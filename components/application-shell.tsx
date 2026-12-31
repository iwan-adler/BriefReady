"use client";

import * as React from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { MANDATORY_KEYS, type BriefField, type Status } from "@/schema/briefField";
import { maskPII, type MaskResult } from "@/lib/pii";
import { maskDisplayPII, type DisplayMaskResult } from "@/lib/pii-display";
import { runLocalFallback } from "@/lib/local-extractor";
import { DOMAIN_PACKS, type DomainPackId } from "@/lib/domains";
import type { BriefResult } from "@/lib/pipeline";
import { getFieldMeta } from "@/lib/brief";
import {
  createNoteId,
  createSeedClients,
  loadClients,
  saveClients,
  type ChannelId,
  type ClientProfile,
} from "@/lib/clients";
import {
  createDefaultConnections,
  createSeedInbox,
  loadConnections,
  loadInbox,
  saveConnections,
  saveInbox,
  type ConnectionState,
  type ImportedThread,
} from "@/lib/connections";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Header, type NavSection } from "@/components/app-header";
import { GlassDock } from "@/components/navigation-bar";
import { Galaxy } from "@/components/ambient-backdrop";
import { DashboardView, type SessionRun } from "@/components/workspace-view";
import { ConnectionsView } from "@/components/integrations-view";
import { ClientsView } from "@/components/client-directory-view";
import { FieldCard } from "@/components/brief-field-card";
import { SourceViewer } from "@/components/source-evidence-viewer";
import { ExportDialog } from "@/components/brief-export-dialog";
import { MotionPage, SPRING_SNAPPY } from "@/components/transition-primitives";

const HISTORY_STORAGE_KEY = "briefready.history.v1";

interface WorkspaceProps {
  llmConfigured: boolean;
}

function safeMask(input: string): { result: MaskResult | null; error: string | null } {
  try {
    const out = maskPII(input.normalize("NFC"));
    if (!out || typeof out.masked !== "string") {
      return {
        result: null,
        error: "Client-side PII masking returned invalid output. Request blocked.",
      };
    }
    return { result: out, error: null };
  } catch {
    return {
      result: null,
      error: "Client-side PII masking failed. Request blocked.",
    };
  }
}

function safeDisplayMask(input: string): DisplayMaskResult | null {
  try {
    return maskDisplayPII(input.normalize("NFC"));
  } catch {
    return null;
  }
}

export function Workspace({ llmConfigured }: WorkspaceProps) {
  const [section, setSection] = React.useState<NavSection>("workspace");
  const [darkMode, setDarkMode] = React.useState(true);
  const [text, setText] = React.useState("");
  const [previewMasked, setPreviewMasked] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<BriefResult | null>(null);
  const [analyzedAt, setAnalyzedAt] = React.useState<string | null>(null);
  const [submittedMaskedText, setSubmittedMaskedText] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<SessionRun[]>([]);
  const [activeOffsets, setActiveOffsets] = React.useState<[number, number] | null>(null);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [domainPack, setDomainPack] = React.useState<DomainPackId>("web");
  const [manualKeys, setManualKeys] = React.useState<string[]>([]);

  const [hydrated, setHydrated] = React.useState(false);
  const [connections, setConnections] = React.useState<Record<ChannelId, ConnectionState>>(
    () => createDefaultConnections(),
  );
  const [inbox, setInbox] = React.useState<ImportedThread[]>(() => createSeedInbox());
  const [clients, setClients] = React.useState<ClientProfile[]>(() => createSeedClients());
  const [selectedClientId, setSelectedClientId] = React.useState<string | null>("client-riya");
  const [activeThread, setActiveThread] = React.useState<ImportedThread | null>(null);
  const lastAutoTextRef = React.useRef<string>("");

  React.useEffect(() => {
    const loadedConnections = loadConnections();
    const loadedInbox = loadInbox();
    const loadedClients = loadClients();
    setConnections(loadedConnections);
    setInbox(loadedInbox);
    setClients(loadedClients);
    if (loadedInbox.length > 0) {
      const initial = loadedInbox[0];
      setActiveThread(initial);
      setText(initial.rawText);
      if (initial.clientId) setSelectedClientId(initial.clientId);
    }
    try {
      const rawHistory = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (rawHistory) {
        const parsed = JSON.parse(rawHistory) as SessionRun[];
        if (Array.isArray(parsed)) setHistory(parsed);
      }
    } catch {
    }
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    saveConnections(connections);
  }, [connections, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    saveInbox(inbox);
  }, [inbox, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    saveClients(clients);
  }, [clients, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
    }
  }, [history, hydrated]);

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const preview = React.useMemo(() => {
    if (text.length === 0) return { result: null, error: null };
    return safeMask(text);
  }, [text]);

  const displayPreview = React.useMemo(() => {
    if (text.length === 0) return null;
    return safeDisplayMask(text);
  }, [text]);

  React.useEffect(() => {
    return () => {
      preview.result?.vault.clear();
    };
  }, [preview.result]);

  React.useEffect(() => {
    return () => {
      displayPreview?.vault.clear();
    };
  }, [displayPreview]);

  const activeClient = React.useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId],
  );

  React.useEffect(() => {
    const trimmed = text.trim();
    if (!trimmed) {
      lastAutoTextRef.current = "";
      return;
    }
    if (preview.error) return;
    const runKey = `${trimmed}::${llmConfigured ? "llm" : "local"}`;
    if (lastAutoTextRef.current === runKey) return;

    const timer = window.setTimeout(() => {
      const masked = safeMask(text);
      if (masked.error || !masked.result) return;
      const payloadText = masked.result.masked;
      masked.result.vault.clear();

      lastAutoTextRef.current = runKey;

      if (!llmConfigured) {
        const localResult = runLocalFallback(text);
        const nowIso = new Date().toISOString();
        setSubmittedMaskedText(payloadText);
        setResult(localResult);
        setManualKeys([]);
        setAnalyzedAt(nowIso);
        setActiveOffsets(null);
        setSubmitError(null);
        return;
      }

      void handleSubmit();
    }, 180);

    return () => window.clearTimeout(timer);
  }, [text, preview.error, llmConfigured]);

  const handleSubmit = async () => {
    setSubmitError(null);

    const masked = safeMask(text);
    if (masked.error || !masked.result) {
      setSubmitError(masked.error ?? "Masking failed. Request blocked.");
      return;
    }

    const payloadText = masked.result.masked;
    const localCounts = { ...masked.result.counts };
    masked.result.vault.clear();

    if (payloadText.trim().length === 0) {
      setSubmitError("Request text cannot be empty.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: payloadText,
          fallback: !llmConfigured,
        }),
      });

      if (!res.ok) {
        let message = `Request failed (${res.status}).`;
        try {
          const errBody = (await res.json()) as { error?: string };
          if (typeof errBody.error === "string") message = errBody.error;
        } catch {
        }
        setSubmitError(message);
        return;
      }

      const data = (await res.json()) as BriefResult;
      const merged: BriefResult = {
        ...data,
        pii: {
          EMAIL: localCounts.EMAIL + (data.pii?.EMAIL ?? 0),
          PHONE: localCounts.PHONE + (data.pii?.PHONE ?? 0),
        },
      };

      const now = new Date();
      const nowIso = now.toISOString();
      setSubmittedMaskedText(payloadText);
      setResult(merged);
      setManualKeys([]);
      setAnalyzedAt(nowIso);
      setActiveOffsets(null);

      const snippet =
        payloadText.replace(/\s+/g, " ").trim().slice(0, 56) +
        (payloadText.trim().length > 56 ? "…" : "");
      const run: SessionRun = {
        id: `${now.getTime()}`,
        timestamp: now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        createdAt: nowIso,
        snippet,
        maskedText: payloadText,
        clientId: selectedClientId,
        channel: activeThread?.channel ?? null,
        result: merged,
      };
      setHistory((prev) => [run, ...prev].slice(0, 12));
    } catch {
      setSubmitError("Could not reach /api/brief. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualConfirm = (key: BriefField["key"], value: string) => {
    setResult((prev) => {
      const baseFields: BriefField[] = prev
        ? prev.fields
        : MANDATORY_KEYS.map((k) => ({
            key: k,
            status: "missing" as Status,
            value: null,
            quote: null,
            offsets: null,
          }));
      const nextFields = baseFields.map((f) =>
        f.key === key
          ? {
              key,
              status: "confirmed" as Status,
              value,
              quote: f.quote ?? value,
              offsets: f.offsets,
            }
          : f,
      );
      const confirmed = nextFields.filter((f) => f.status === "confirmed").length;
      return {
        fields: nextFields,
        readiness: {
          confirmed,
          mandatory: MANDATORY_KEYS.length,
          ratio: confirmed / MANDATORY_KEYS.length,
        },
        rejected: prev?.rejected ?? [],
        pii: prev?.pii ?? {
          EMAIL: preview.result?.counts.EMAIL ?? 0,
          PHONE: preview.result?.counts.PHONE ?? 0,
        },
      };
    });
    setManualKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    if (!analyzedAt) setAnalyzedAt(new Date().toISOString());
  };

  const handleClear = () => {
    preview.result?.vault.clear();
    displayPreview?.vault.clear();
    setText("");
    setResult(null);
    setManualKeys([]);
    setAnalyzedAt(null);
    setSubmittedMaskedText(null);
    setSubmitError(null);
    setActiveOffsets(null);
    setActiveThread(null);
  };

  const handleSelectSample = (sampleText: string) => {
    setText(sampleText);
    setResult(null);
    setManualKeys([]);
    setSubmittedMaskedText(null);
    setSubmitError(null);
    setPreviewMasked(false);
    setActiveThread(null);
    setSection("workspace");
  };

  const handleJumpToSource = (offsets: [number, number]) => {
    setActiveOffsets(offsets);
    setSection("source");
  };

  const handleUpdateConnection = (id: ChannelId, patch: Partial<ConnectionState>) => {
    setConnections((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  const handleAddThread = (thread: ImportedThread) => {
    setInbox((prev) => [thread, ...prev]);
  };

  const handleDeleteThread = (threadId: string) => {
    setInbox((prev) => prev.filter((t) => t.id !== threadId));
    if (activeThread?.id === threadId) setActiveThread(null);
  };

  const handleImportToWorkspace = (thread: ImportedThread) => {
    setInbox((prev) =>
      prev.map((t) => (t.id === thread.id ? { ...t, unread: false } : t)),
    );
    setActiveThread(thread);
    setText(thread.rawText);
    setResult(null);
    setManualKeys([]);
    if (thread.clientId) setSelectedClientId(thread.clientId);
    setPreviewMasked(false);
    setSubmitError(null);
    setSection("workspace");
  };

  const handleAddClient = (client: ClientProfile) => {
    setClients((prev) => [client, ...prev]);
  };

  const handleDeleteClient = (clientId: string) => {
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    if (selectedClientId === clientId) setSelectedClientId(null);
  };

  const handleUpdateClient = (clientId: string, patch: Partial<ClientProfile>) => {
    const nowIso = new Date().toISOString();
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, ...patch, updatedAt: nowIso } : c)),
    );
  };

  const handleAddNote = (clientId: string, content: string, useInMessages = true) => {
    const nowIso = new Date().toISOString();
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? {
              ...c,
              updatedAt: nowIso,
              notes: [
                {
                  id: createNoteId(),
                  content,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                  useInMessages,
                },
                ...c.notes,
              ],
            }
          : c,
      ),
    );
  };

  const handleUpdateNote = (clientId: string, noteId: string, content: string) => {
    const nowIso = new Date().toISOString();
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? {
              ...c,
              updatedAt: nowIso,
              notes: c.notes.map((n) =>
                n.id === noteId ? { ...n, content, updatedAt: nowIso } : n,
              ),
            }
          : c,
      ),
    );
  };

  const handleToggleNote = (clientId: string, noteId: string) => {
    const nowIso = new Date().toISOString();
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? {
              ...c,
              updatedAt: nowIso,
              notes: c.notes.map((n) =>
                n.id === noteId
                  ? { ...n, useInMessages: !n.useInMessages, updatedAt: nowIso }
                  : n,
              ),
            }
          : c,
      ),
    );
  };

  const handleDeleteNote = (clientId: string, noteId: string) => {
    const nowIso = new Date().toISOString();
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? { ...c, updatedAt: nowIso, notes: c.notes.filter((n) => n.id !== noteId) }
          : c,
      ),
    );
  };

  const allFields: BriefField[] = result
    ? result.fields
    : MANDATORY_KEYS.map((key) => ({
        key,
        status: "missing" as Status,
        value: null,
        quote: null,
        offsets: null,
      }));

  const rejectedCount = result ? result.rejected.length : 0;
  const unreadInboxCount = inbox.filter((t) => t.unread).length;
  const displayPiiTotal = displayPreview
    ? displayPreview.counts.EMAIL + displayPreview.counts.PHONE + displayPreview.counts.PERSON
    : (result ? result.pii.EMAIL + result.pii.PHONE : 0);

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={150}>
        <div className="relative min-h-dvh w-full lg:h-dvh lg:overflow-hidden">
          {darkMode && (
            <div
              className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
              aria-hidden="true"
            >
              <Galaxy
                density={0.9}
                glowIntensity={0.45}
                flareIntensity={0.4}
                saturation={0.35}
                starSpeed={0.35}
                mouseInteraction={false}
                mouseRepulsion={false}
                clickWarp={false}
                transparent={false}
                backgroundColor="#06080a"
                className="scale-110 blur-[68px] opacity-80"
              />
            </div>
          )}
          <div className="visionos-window relative z-10 flex min-h-dvh w-full flex-col lg:h-dvh lg:overflow-hidden">
          <Header
            active={section}
            onSelect={setSection}
            llmConfigured={llmConfigured}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((prev) => !prev)}
            canExport={result !== null}
            onOpenExport={() => setExportOpen(true)}
            rejectedCount={rejectedCount}
            unreadInboxCount={unreadInboxCount}
            clientsCount={clients.length}
          />

          <main className="flex-1 min-h-0 overflow-y-auto px-5 py-3.5 no-scrollbar sm:px-7 lg:overflow-hidden lg:px-8">
            <AnimatePresence mode="wait">
              {section === "workspace" && (
                <MotionPage key="workspace" className="lg:h-full lg:min-h-0">
                  <DashboardView
                    result={result}
                    analyzedAt={analyzedAt}
                    history={history}
                    onSelectRun={(run) => {
                      setResult(run.result);
                      setAnalyzedAt(run.createdAt);
                      setSubmittedMaskedText(run.maskedText);
                      setManualKeys([]);
                      if (run.clientId) setSelectedClientId(run.clientId);
                      setActiveOffsets(null);
                    }}
                    text={text}
                    onTextChange={(v) => {
                      setText(v);
                      if (submitError) setSubmitError(null);
                    }}
                    previewMasked={previewMasked}
                    onPreviewMaskedChange={setPreviewMasked}
                    displayMaskedPreview={displayPreview?.masked ?? null}
                    displayVault={displayPreview?.vault ?? null}
                    displayPiiTotal={displayPiiTotal}
                    previewError={preview.error}
                    submitError={submitError}
                    loading={loading}
                    llmConfigured={llmConfigured}
                    domainPack={domainPack}
                    manualKeys={manualKeys}
                    onManualConfirm={handleManualConfirm}
                    onSubmit={handleSubmit}
                    onClear={handleClear}
                    onSelectSample={handleSelectSample}
                    onJumpToSource={handleJumpToSource}
                    onOpenFields={() => setSection("fields")}
                    onOpenConnections={() => setSection("connections")}
                    onOpenClients={() => setSection("clients")}
                    clients={clients}
                    selectedClientId={selectedClientId}
                    onSelectClient={setSelectedClientId}
                    onAddQuickNote={(clientId, content, useInMessages = true) =>
                      handleAddNote(clientId, content, useInMessages)
                    }
                    onUpdateNote={handleUpdateNote}
                    onDeleteNote={handleDeleteNote}
                    onToggleNote={handleToggleNote}
                    activeThread={activeThread}
                    onClearActiveThread={() => setActiveThread(null)}
                    inbox={inbox}
                    onLoadThread={handleImportToWorkspace}
                  />
                </MotionPage>
              )}

              {section === "connections" && (
                <MotionPage key="connections" className="lg:h-full lg:min-h-0 lg:overflow-y-auto no-scrollbar">
                  <ConnectionsView
                    connections={connections}
                    onUpdateConnection={handleUpdateConnection}
                    inbox={inbox}
                    onAddThread={handleAddThread}
                    onDeleteThread={handleDeleteThread}
                    onImportToWorkspace={handleImportToWorkspace}
                    clients={clients}
                  />
                </MotionPage>
              )}

              {section === "clients" && (
                <MotionPage key="clients" className="lg:h-full lg:min-h-0 lg:overflow-y-auto no-scrollbar">
                  <ClientsView
                    clients={clients}
                    selectedClientId={selectedClientId}
                    onSelectClient={setSelectedClientId}
                    onAddClient={handleAddClient}
                    onDeleteClient={handleDeleteClient}
                    onAddNote={handleAddNote}
                    onToggleNote={handleToggleNote}
                    onDeleteNote={handleDeleteNote}
                    onUpdateClient={handleUpdateClient}
                    onOpenInWorkspace={(clientId) => {
                      setSelectedClientId(clientId);
                      setSection("workspace");
                    }}
                  />
                </MotionPage>
              )}

              {section === "fields" && (
                <MotionPage key="fields" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h1 className="text-xl font-semibold tracking-tight text-white/95">
                        Mandatory fields
                      </h1>
                      <p className="mt-1 text-xs text-white/65">
                        Swap domain checklist presets without changing the core 6-slot verification pipeline.
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-0.5 rounded-full border border-white/18 bg-white/[0.06] p-1">
                      {DOMAIN_PACKS.map((pack) => {
                        const active = domainPack === pack.id;
                        return (
                          <button
                            key={pack.id}
                            type="button"
                            onClick={() => setDomainPack(pack.id)}
                            className={`relative cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? "text-white"
                                : "text-white/65 hover:text-white"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="domain-pack-pill"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-full border border-white/25 bg-white/18"
                                aria-hidden="true"
                              />
                            )}
                            <span className="relative z-10">{pack.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="surface-card overflow-hidden divide-y divide-white/12">
                    {allFields.map((field, index) => (
                      <FieldCard
                        key={field.key}
                        field={field}
                        index={index}
                        domainPack={domainPack}
                        isManual={manualKeys.includes(field.key)}
                        onJumpToSource={handleJumpToSource}
                        onManualConfirm={handleManualConfirm}
                      />
                    ))}
                  </div>
                </MotionPage>
              )}

              {section === "source" && (
                <MotionPage key="source" className="space-y-4">
                  <div>
                    <h1 className="text-xl font-semibold tracking-tight text-white/95">
                      Source highlights
                    </h1>
                    <p className="mt-1 text-xs text-white/65">
                      UTF-16 quote anchors and interactive PII chips unmasked strictly from local browser memory.
                    </p>
                  </div>
                  <div className="surface-card overflow-hidden">
                    <SourceViewer
                      maskedText={
                        displayPreview?.masked ??
                        submittedMaskedText ??
                        preview.result?.masked ??
                        ""
                      }
                      fields={allFields}
                      activeOffsets={activeOffsets}
                      activeThread={activeThread}
                      piiVault={displayPreview?.vault}
                      domainPack={domainPack}
                    />
                  </div>
                </MotionPage>
              )}

              {section === "rejected" && (
                <MotionPage key="rejected" className="space-y-4">
                  <div>
                    <h1 className="text-xl font-semibold tracking-tight text-white/95">
                      Rejected claims
                    </h1>
                    <p className="mt-1 text-xs text-white/65">
                      Audit trail of unverified quotes and prompt-injection attempts blocked by the code gate.
                    </p>
                  </div>
                  <div className="surface-card overflow-hidden">
                    {!result || result.rejected.length === 0 ? (
                      <div className="px-6 py-14 text-center text-xs text-white/60">
                        No claims were rejected by the verification gate.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/12">
                        {result.rejected.map((r, idx) => (
                          <div
                            key={`${r.key}-${idx}`}
                            className="flex items-start justify-between gap-4 px-6 py-4 text-xs"
                          >
                            <span className="font-medium text-white/92">
                              {r.key === "security_gate"
                                ? "Security Gate"
                                : getFieldMeta(r.key, domainPack).label}
                            </span>
                            <span className="font-mono text-rose-200">{r.reason}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </MotionPage>
              )}
            </AnimatePresence>
          </main>
          </div>

          <GlassDock
            active={section}
            onSelect={setSection}
            unreadInboxCount={unreadInboxCount}
            clientsCount={clients.length}
          />

          <ExportDialog
            open={exportOpen}
            onOpenChange={setExportOpen}
            result={result}
            analyzedAt={analyzedAt}
            activeClient={activeClient}
            domainPack={domainPack}
            manualKeys={manualKeys}
          />
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}
