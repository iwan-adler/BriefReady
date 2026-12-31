"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bookmark,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Link2,
  Lock,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { ClientProfile } from "@/lib/clients";
import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/transition-primitives";

export type VaultAssetKind = "link" | "file" | "fact";

export interface ClientVaultAsset {
  id: string;
  label: string;
  value: string;
  kind: VaultAssetKind;
}

export interface ClientVaultProps {
  activeClient: ClientProfile | null;
  displayVault: Map<string, string> | null;
}

const VAULT_STORAGE_KEY = "briefready.clientVault.v1";

const SEED_VAULT_ASSETS: Record<string, ClientVaultAsset[]> = {
  "client-riya": [
    {
      id: "asset-riya-1",
      label: "Brand kit",
      value: "Figma · Quiet Flow v2",
      kind: "link",
    },
    {
      id: "asset-riya-2",
      label: "Asset folder",
      value: "Drive · Studio Photos",
      kind: "link",
    },
    {
      id: "asset-riya-3",
      label: "Contract",
      value: "Signed · PDF",
      kind: "file",
    },
  ],
  "client-maya": [
    {
      id: "asset-maya-1",
      label: "Brand kit",
      value: "Figma · Crumb & Grain",
      kind: "link",
    },
    {
      id: "asset-maya-2",
      label: "Asset folder",
      value: "Drive · Sunday Cake Shots",
      kind: "link",
    },
    {
      id: "asset-maya-3",
      label: "Order preference",
      value: "WhatsApp · 2-step checkout",
      kind: "fact",
    },
  ],
  "client-arjun": [
    {
      id: "asset-arjun-1",
      label: "Staging URL",
      value: "https://staging.example.studio",
      kind: "link",
    },
    {
      id: "asset-arjun-2",
      label: "Design tokens",
      value: "Figma · Product UI",
      kind: "link",
    },
    {
      id: "asset-arjun-3",
      label: "Contract",
      value: "Signed · PDF",
      kind: "file",
    },
  ],
};

function kindIcon(kind: VaultAssetKind) {
  switch (kind) {
    case "link":
      return <Link2 className="size-3.5 text-white/75" />;
    case "file":
      return <FileText className="size-3.5 text-white/75" />;
    case "fact":
      return <Bookmark className="size-3.5 text-white/75" />;
  }
}

export function ClientVault({ activeClient, displayVault }: ClientVaultProps) {
  const [tab, setTab] = React.useState<"pii" | "assets">("pii");
  const [revealedTokens, setRevealedTokens] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [assetsByClient, setAssetsByClient] = React.useState<
    Record<string, ClientVaultAsset[]>
  >(SEED_VAULT_ASSETS);
  const [hydrated, setHydrated] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [draftLabel, setDraftLabel] = React.useState("");
  const [draftValue, setDraftValue] = React.useState("");
  const [draftKind, setDraftKind] = React.useState<VaultAssetKind>("link");

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, ClientVaultAsset[]>;
        if (parsed && typeof parsed === "object") {
          setAssetsByClient({ ...SEED_VAULT_ASSETS, ...parsed });
        }
      }
    } catch {
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        VAULT_STORAGE_KEY,
        JSON.stringify(assetsByClient),
      );
    } catch {
    }
  }, [assetsByClient, hydrated]);

  React.useEffect(() => {
    setRevealedTokens(new Set());
  }, [displayVault]);

  React.useEffect(() => {
    setAdding(false);
    setDraftLabel("");
    setDraftValue("");
    setDraftKind("link");
  }, [activeClient?.id]);

  const piiEntries = React.useMemo(
    () => (displayVault ? Array.from(displayVault.entries()) : []),
    [displayVault],
  );

  const clientAssets = React.useMemo(
    () => (activeClient ? assetsByClient[activeClient.id] ?? [] : []),
    [activeClient, assetsByClient],
  );

  const toggleReveal = (token: string) => {
    setRevealedTokens((prev) => {
      const next = new Set(prev);
      if (next.has(token)) next.delete(token);
      else next.add(token);
      return next;
    });
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1400);
    } catch {
    }
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClient) return;
    const label = draftLabel.trim();
    const value = draftValue.trim();
    if (!label || !value) return;

    const entry: ClientVaultAsset = {
      id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      value,
      kind: draftKind,
    };

    setAssetsByClient((prev) => ({
      ...prev,
      [activeClient.id]: [entry, ...(prev[activeClient.id] ?? [])],
    }));
    setDraftLabel("");
    setDraftValue("");
    setDraftKind("link");
    setAdding(false);
  };

  const handleDeleteAsset = (assetId: string) => {
    if (!activeClient) return;
    setAssetsByClient((prev) => ({
      ...prev,
      [activeClient.id]: (prev[activeClient.id] ?? []).filter(
        (item) => item.id !== assetId,
      ),
    }));
  };

  return (
    <div className="surface-card flex h-full min-h-0 flex-col overflow-hidden">
      <div className="shrink-0 border-b border-white/15 px-5 pt-4">
        <div className="flex items-baseline justify-between gap-2 pb-2">
          <h2 className="text-[21px] font-medium leading-[26px] tracking-[-0.02em] text-white">
            client vault
          </h2>
          {tab === "assets" && activeClient && (
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-white/65 transition-colors hover:text-white"
            >
              {adding ? (
                <>
                  <X className="size-3" />
                  close
                </>
              ) : (
                <>
                  <Plus className="size-3" />
                  add
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setTab("pii")}
            className={`relative cursor-pointer pb-2 text-[12px] font-medium transition-colors ${
              tab === "pii" ? "text-white" : "text-white/60 hover:text-white/85"
            }`}
          >
            <span>pii</span>
            <span className="ml-1 tabular-nums text-[11px] text-white/55">
              {piiEntries.length}
            </span>
            {tab === "pii" && (
              <motion.span
                layoutId="client-vault-tab-underline"
                transition={SPRING_SNAPPY}
                className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-white"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab("assets")}
            className={`relative cursor-pointer pb-2 text-[12px] font-medium transition-colors ${
              tab === "assets"
                ? "text-white"
                : "text-white/60 hover:text-white/85"
            }`}
          >
            <span>assets</span>
            <span className="ml-1 tabular-nums text-[11px] text-white/55">
              {clientAssets.length}
            </span>
            {tab === "assets" && (
              <motion.span
                layoutId="client-vault-tab-underline"
                transition={SPRING_SNAPPY}
                className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-white"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "pii" ? (
          <motion.div
            key="vault-pii"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {piiEntries.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-5 py-6 text-[11.5px] leading-[16px] text-white/60">
                no pii detected in current request
              </div>
            ) : (
              <div className="min-h-0 flex-1 divide-y divide-white/12 overflow-y-auto no-scrollbar">
                {piiEntries.map(([token, realValue]) => {
                  const isRevealed = revealedTokens.has(token);
                  return (
                    <button
                      key={token}
                      type="button"
                      onClick={() => toggleReveal(token)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2.5 px-5 py-2.5 text-left transition-colors hover:bg-white/[0.08]"
                      title={
                        isRevealed
                          ? "click to re-mask locally"
                          : "click to unmask locally from browser memory"
                      }
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[14px] font-medium leading-[19px] tabular-nums transition-colors ${
                            isRevealed ? "text-emerald-100" : "text-white/95"
                          }`}
                        >
                          {isRevealed ? (
                            <EyeOff className="size-3 shrink-0 text-emerald-200" />
                          ) : (
                            <Lock className="size-3 shrink-0 text-white/65" />
                          )}
                          {token.toLowerCase()}
                        </span>
                        <p className="truncate text-[11.5px] leading-[16px] text-white/62 tabular-nums">
                          {isRevealed ? realValue : "••••••••••"}
                        </p>
                      </div>
                      <span className="shrink-0 text-white/60">
                        {isRevealed ? (
                          <EyeOff className="size-3.5" />
                        ) : (
                          <Eye className="size-3.5" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="mt-auto shrink-0 border-t border-white/12 px-5 py-3 text-[12px] leading-[16px] text-white/62">
              unmasked locally only · never sent
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="vault-assets"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <AnimatePresence initial={false}>
              {adding && activeClient && (
                <motion.form
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                  onSubmit={handleAddAsset}
                  className="overflow-hidden border-b border-white/12 bg-white/[0.03]"
                >
                  <div className="space-y-2 p-4">
                    <div className="flex items-center gap-1">
                      {(["link", "file", "fact"] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setDraftKind(k)}
                          className={`cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            draftKind === k
                              ? "border-white/30 bg-white/20 text-white"
                              : "border-white/14 bg-white/[0.05] text-white/65 hover:text-white"
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={draftLabel}
                      onChange={(e) => setDraftLabel(e.target.value)}
                      placeholder="label (e.g. brand kit)"
                      className="h-8 w-full rounded-lg border border-white/16 bg-white/[0.06] px-2.5 text-[12px] text-white/95 placeholder:text-white/45 focus:border-white/32 focus:bg-white/[0.10] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      placeholder="link, file note, or quick fact..."
                      className="h-8 w-full rounded-lg border border-white/16 bg-white/[0.06] px-2.5 text-[12px] text-white/95 placeholder:text-white/45 focus:border-white/32 focus:bg-white/[0.10] focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setAdding(false)}
                        className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] text-white/65 hover:bg-white/[0.08] hover:text-white"
                      >
                        cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!draftLabel.trim() || !draftValue.trim()}
                        className="cursor-pointer rounded-full border border-white/25 bg-white/18 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/26 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        save
                      </button>
                    </div>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {!activeClient ? (
              <div className="flex flex-1 items-center justify-center px-5 py-6 text-[11.5px] leading-[16px] text-white/60">
                select a client to view saved assets
              </div>
            ) : clientAssets.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-5 py-6 text-[11.5px] leading-[16px] text-white/60">
                no saved assets for {activeClient.name.toLowerCase()} yet.
              </div>
            ) : (
              <div className="min-h-0 flex-1 divide-y divide-white/12 overflow-y-auto no-scrollbar">
                {clientAssets.map((item) => {
                  const isCopied = copiedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="group flex items-center justify-between gap-2 px-5 py-2.5 transition-colors hover:bg-white/[0.07]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg border border-white/14 bg-white/[0.06]">
                          {kindIcon(item.kind)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium leading-[19px] text-white/95">
                            {item.label.toLowerCase()}
                          </p>
                          <p className="truncate text-[11.5px] leading-[16px] text-white/62">
                            {item.value.toLowerCase()}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.value)}
                          aria-label={`copy ${item.label.toLowerCase()}`}
                          className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/[0.12] hover:text-white"
                        >
                          {isCopied ? (
                            <Check className="size-3 text-emerald-200" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAsset(item.id)}
                          aria-label={`delete ${item.label.toLowerCase()}`}
                          className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-white/50 opacity-0 transition-all hover:bg-white/[0.12] hover:text-rose-200 focus-visible:opacity-100 group-hover:opacity-100"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
