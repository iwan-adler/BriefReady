"use client";

import { motion } from "motion/react";
import { Download, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SPRING_SNAPPY } from "@/components/transition-primitives";

export type NavSection =
  | "workspace"
  | "connections"
  | "clients"
  | "fields"
  | "source"
  | "rejected";

interface HeaderProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  llmConfigured: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  canExport: boolean;
  onOpenExport: () => void;
  rejectedCount: number;
  unreadInboxCount: number;
  clientsCount: number;
}

export function Header({
  onSelect,
  darkMode,
  onToggleDarkMode,
  canExport,
  onOpenExport,
}: HeaderProps) {
  return (
    <motion.header
      initial={{ y: -6, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="shrink-0 border-b border-white/12 bg-transparent px-5 py-2.5 sm:px-7 lg:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3.5">
          <motion.button
            type="button"
            whileHover={{ opacity: 0.92 }}
            whileTap={{ scale: 0.985 }}
            onClick={() => onSelect("workspace")}
            className="flex cursor-pointer items-center gap-3 text-left"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 18 18"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-white"
            >
              <rect x="1.5" y="2.5" width="15" height="2.4" rx="1.2" fill="currentColor" />
              <rect
                x="1.5"
                y="7.8"
                width="10.5"
                height="2.4"
                rx="1.2"
                fill="currentColor"
                fillOpacity="0.72"
              />
              <rect
                x="1.5"
                y="13.1"
                width="6.5"
                height="2.4"
                rx="1.2"
                fill="currentColor"
                fillOpacity="0.38"
              />
            </svg>
            <span className="text-[22px] font-medium leading-none tracking-[-0.025em] text-white sm:text-[24px]">
              briefready
            </span>
          </motion.button>
        </div>

        <div className="flex items-center gap-2">
          <motion.div whileTap={{ scale: 0.96 }}>
            <Button
              variant="outline"
              size="sm"
              disabled={!canExport}
              onClick={onOpenExport}
              className="h-8 rounded-full border border-white/22 bg-white/[0.1] px-3.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)] hover:bg-white/[0.18] hover:text-white disabled:opacity-45"
            >
              <Download className="size-3.5" />
              export
            </Button>
          </motion.div>
          <Tooltip>
            <TooltipTrigger asChild>
              <motion.div whileTap={{ scale: 0.92 }}>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={onToggleDarkMode}
                  aria-label={darkMode ? "Switch to sunlit day" : "Switch to dusk mode"}
                  className="size-8 rounded-full border border-white/22 bg-white/[0.1] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)] hover:bg-white/[0.18] hover:text-white"
                >
                  <motion.span
                    key={darkMode ? "sun" : "moon"}
                    initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    transition={SPRING_SNAPPY}
                  >
                    {darkMode ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
                  </motion.span>
                </Button>
              </motion.div>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="end">
              {darkMode ? "Sunlit day" : "Dusk mode"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </motion.header>
  );
}
