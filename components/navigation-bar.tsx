"use client";

import { motion } from "motion/react";
import { LayoutGrid, Plug, Users } from "lucide-react";
import type { NavSection } from "@/components/app-header";
import { SPRING_SNAPPY } from "@/components/transition-primitives";

interface GlassDockProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  unreadInboxCount: number;
  clientsCount: number;
}

const DOCK_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "workspace", label: "workspace", icon: LayoutGrid },
  { id: "clients", label: "clients", icon: Users },
  { id: "connections", label: "apps", icon: Plug },
];

export function GlassDock({
  active,
  onSelect,
  unreadInboxCount,
  clientsCount,
}: GlassDockProps) {
  return (
    <motion.nav
      aria-label="primary"
      initial={{ y: 18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2"
    >
      <div
        className="relative flex items-center gap-1 rounded-full border border-white/22 border-t-white/40 bg-white/[0.08] p-1.5 backdrop-blur-2xl backdrop-saturate-150"
        style={{
          boxShadow:
            "0 16px 36px -10px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.32), inset 0 -1px 0 rgba(255,255,255,0.08)",
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-px rounded-full bg-gradient-to-r from-transparent via-white/45 to-transparent"
        />

        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          const badge =
            item.id === "connections"
              ? unreadInboxCount
              : item.id === "clients"
                ? clientsCount
                : 0;

          return (
            <motion.button
              key={item.id}
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] transition-colors ${
                isActive
                  ? "font-medium text-white"
                  : "font-normal text-white/68 hover:text-white"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="glass-dock-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border border-white/28 border-t-white/45 bg-white/[0.16]"
                  style={{
                    boxShadow:
                      "0 4px 14px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.38), inset 0 -1px 0 rgba(255,255,255,0.08)",
                  }}
                />
              )}

              <span className="relative z-10 flex items-center gap-2">
                <Icon className={`size-4 ${isActive ? "text-white" : "text-white/70"}`} />
                <span>{item.label}</span>
                {badge > 0 && item.id === "connections" && (
                  <span className="rounded-full border border-white/24 bg-white/[0.18] px-1.5 text-[10px] leading-4 text-white tabular-nums">
                    {badge}
                  </span>
                )}
              </span>
            </motion.button>
          );
        })}
      </div>
    </motion.nav>
  );
}
