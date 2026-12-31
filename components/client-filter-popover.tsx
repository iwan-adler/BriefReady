"use client";

import * as React from "react";
import type { ChannelId } from "@/lib/clients";
import "./client-filter-popover.css";

export type ClientSortMode = "recent" | "oldest" | "name";

export interface ClientFilterState {
  sort: ClientSortMode;
  withNotesOnly: boolean;
  unreadOnly: boolean;
  platform: ChannelId | "all";
}

interface FilterMorphProps {
  value: ClientFilterState;
  onChange: (next: ClientFilterState) => void;
  resultCount: number;
  menuWidth?: number;
  direction?: "down" | "up";
}

const SORT_OPTIONS: { value: ClientSortMode; label: string }[] = [
  { value: "recent", label: "recent" },
  { value: "oldest", label: "oldest" },
  { value: "name", label: "name" },
];

const PLATFORM_OPTIONS: { value: ChannelId | "all"; label: string }[] = [
  { value: "all", label: "all" },
  { value: "whatsapp", label: "whatsapp" },
  { value: "email", label: "email" },
  { value: "instagram", label: "instagram" },
  { value: "slack", label: "slack" },
  { value: "linkedin", label: "linkedin" },
  { value: "discord", label: "discord" },
];

export const DEFAULT_CLIENT_FILTER: ClientFilterState = {
  sort: "recent",
  withNotesOnly: false,
  unreadOnly: false,
  platform: "all",
};

export function FilterMorph({
  value,
  onChange,
  resultCount,
  menuWidth = 268,
  direction = "down",
}: FilterMorphProps) {
  const [open, setOpen] = React.useState(false);
  const [menuHeight, setMenuHeight] = React.useState(396);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const doneRef = React.useRef<HTMLSpanElement>(null);
  const dotRef = React.useRef<HTMLSpanElement>(null);
  const mountedRef = React.useRef(false);

  const activeCount =
    (value.sort !== "recent" ? 1 : 0) +
    (value.withNotesOnly ? 1 : 0) +
    (value.unreadOnly ? 1 : 0) +
    (value.platform !== "all" ? 1 : 0);

  const measure = React.useCallback(() => {
    const el = menuRef.current;
    if (!el) return;
    const prev = el.style.height;
    el.style.height = "auto";
    const h = Math.min(el.scrollHeight || 396, 440);
    el.style.height = prev;
    setMenuHeight(h);
  }, []);

  React.useLayoutEffect(() => {
    measure();
  }, [measure, open]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus({ preventScroll: true });
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!open) return;
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  React.useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    doneRef.current?.animate(
      [
        { opacity: 0.25, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 220, easing: "cubic-bezier(0.23,1,0.32,1)" },
    );
    if (activeCount > 0) {
      dotRef.current?.animate(
        [
          { opacity: 0.3, transform: "scale(0.7)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 220, easing: "cubic-bezier(0.23,1,0.32,1)" },
      );
    }
  }, [resultCount, activeCount]);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    if (next) {
      measure();
      window.setTimeout(() => {
        const first = menuRef.current?.querySelector<HTMLButtonElement>(".fm-opt");
        first?.focus({ preventScroll: true });
      }, 260);
    } else {
      btnRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <div ref={rootRef} className="fm-root" data-dir={direction}>
      <div
        className={`fm-fx${open ? " is-open" : ""}`}
        style={
          {
            "--fm-w": `${menuWidth}px`,
            "--fm-h": `${menuHeight}px`,
          } as React.CSSProperties
        }
      >
        <button
          ref={btnRef}
          type="button"
          className="fm-btn"
          aria-label="filter clients by platform"
          title="filter clients by platform"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpenState(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2.2" />
            <circle cx="8" cy="17" r="2.2" />
          </svg>
        </button>

        {activeCount > 0 && (
          <span ref={dotRef} className="fm-dot" aria-hidden="true">
            {activeCount}
          </span>
        )}

        <div
          ref={menuRef}
          className="fm-menu"
          role="dialog"
          aria-label="filter clients"
        >
          <div className="fm-mh fm-stg" style={{ "--i": 0 } as React.CSSProperties}>
            <h3>filters</h3>
            <button
              type="button"
              className="fm-reset"
              onClick={() => onChange(DEFAULT_CLIENT_FILTER)}
            >
              reset
            </button>
          </div>

          <div className="fm-lab fm-stg" style={{ "--i": 1 } as React.CSSProperties}>
            sort by
          </div>
          <div
            className="fm-grp fm-stg"
            role="radiogroup"
            aria-label="sort clients"
            style={{ "--i": 2 } as React.CSSProperties}
          >
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                className="fm-opt"
                aria-checked={value.sort === opt.value}
                onClick={() => onChange({ ...value, sort: opt.value })}
              >
                <span>{opt.label}</span>
                <svg className="fm-ck" viewBox="0 0 24 24" aria-hidden="true">
                  <path pathLength={1} d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </button>
            ))}
          </div>

          <div className="fm-lab fm-stg" style={{ "--i": 3 } as React.CSSProperties}>
            show
          </div>
          <div className="fm-grp fm-stg" style={{ "--i": 4 } as React.CSSProperties}>
            <button
              type="button"
              role="switch"
              className="fm-opt"
              aria-checked={value.withNotesOnly}
              onClick={() =>
                onChange({ ...value, withNotesOnly: !value.withNotesOnly })
              }
            >
              <span>with notes only</span>
              <span className="fm-sw" aria-hidden="true" />
            </button>
            <button
              type="button"
              role="switch"
              className="fm-opt"
              aria-checked={value.unreadOnly}
              onClick={() => onChange({ ...value, unreadOnly: !value.unreadOnly })}
            >
              <span>unread dms only</span>
              <span className="fm-sw" aria-hidden="true" />
            </button>
          </div>

          <div className="fm-lab fm-stg" style={{ "--i": 5 } as React.CSSProperties}>
            platform
          </div>
          <div
            className="fm-chips fm-stg"
            style={{ "--i": 6 } as React.CSSProperties}
          >
            {PLATFORM_OPTIONS.map((plat) => (
              <button
                key={plat.value}
                type="button"
                className="fm-chip"
                aria-pressed={value.platform === plat.value}
                onClick={() => onChange({ ...value, platform: plat.value })}
              >
                {plat.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="fm-done fm-stg"
            style={{ "--i": 7 } as React.CSSProperties}
            onClick={() => setOpenState(false)}
          >
            <span ref={doneRef}>
              show {resultCount} {resultCount === 1 ? "client" : "clients"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
