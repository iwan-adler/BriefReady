"use client";

import * as React from "react";
import { formatDateTime, formatRelativeTime } from "@/lib/timestamps";
import "./client-notes-panel.css";

export interface MorphNoteItem {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  useInMessages?: boolean;
}

interface NotesCardMorphProps {
  heading?: string;
  notes: MorphNoteItem[];
  onManage?: () => void;
  onAddNote: (title: string, body: string, useInMessages: boolean) => void;
  onTogglePin?: (noteId: string) => void;
  onUpdateNote?: (noteId: string, body: string) => void;
  onDeleteNote?: (noteId: string) => void;
  maxVisible?: number;
}

const MENU_ACTIONS = [
  {
    id: "note",
    label: "New note",
    defaultTitle: "Client preference",
    defaultBody: "",
    icon: (
      <svg
        className="hi"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.25"
        aria-hidden="true"
      >
        <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
      </svg>
    ),
  },
  {
    id: "checklist",
    label: "Checklist",
    defaultTitle: "Reply checklist",
    defaultBody: "Confirm scope, timeline, and revision rounds before sending quote.",
    icon: (
      <svg
        className="hi"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.25"
        aria-hidden="true"
      >
        <path d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
      </svg>
    ),
  },
  {
    id: "folder",
    label: "Tone rule",
    defaultTitle: "Tone & style",
    defaultBody: "Keep messages warm, short, and jargon-free on chat.",
    icon: (
      <svg
        className="hi"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.25"
        aria-hidden="true"
      >
        <path d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.69-6.44-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z" />
      </svg>
    ),
  },
];

function summarizeNoteTitle(body: string, fallback = "Personal note"): string {
  const first = body.split(/[.!?\n]/)[0]?.trim() ?? "";
  if (!first) return fallback;
  return first.length > 28 ? `${first.slice(0, 27).trimEnd()}…` : first;
}

export function NotesCardMorph({
  heading = "notes",
  notes,
  onManage,
  onAddNote,
  onTogglePin,
  onUpdateNote,
  onDeleteNote,
  maxVisible = 4,
}: NotesCardMorphProps) {
  const [page, setPage] = React.useState<1 | 2>(1);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [isClosing, setIsClosing] = React.useState(false);
  const [activeNote, setActiveNote] = React.useState<MorphNoteItem | null>(null);
  const [draftMode, setDraftMode] = React.useState<"view" | "new">("view");
  const [draftTitle, setDraftTitle] = React.useState("");
  const [draftBody, setDraftBody] = React.useState("");
  const [enteringIds, setEnteringIds] = React.useState<string[]>([]);

  const morphRef = React.useRef<HTMLDivElement>(null);
  const page1InnerRef = React.useRef<HTMLDivElement>(null);
  const page2InnerRef = React.useRef<HTMLDivElement>(null);
  const sliderRef = React.useRef<HTMLDivElement>(null);
  const countRef = React.useRef<HTMLSpanElement>(null);
  const prevCountRef = React.useRef<string>("");
  const prevIdsRef = React.useRef<string[]>(notes.map((n) => n.id));
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const visibleNotes = React.useMemo(
    () => notes.slice(0, maxVisible),
    [notes, maxVisible],
  );
  const displayCount = Math.min(notes.length, maxVisible);

  const fitHeight = React.useCallback(() => {
    const slider = sliderRef.current;
    const activeInner = page === 2 ? page2InnerRef.current : page1InnerRef.current;
    if (!slider || !activeInner) return;
    const nextH = activeInner.offsetHeight;
    if (nextH > 0) slider.style.height = `${nextH}px`;
  }, [page]);

  React.useEffect(() => {
    fitHeight();
    const ro = new ResizeObserver(fitHeight);
    if (page1InnerRef.current) ro.observe(page1InnerRef.current);
    if (page2InnerRef.current) ro.observe(page2InnerRef.current);
    return () => ro.disconnect();
  }, [fitHeight, visibleNotes.length, activeNote, draftMode]);

  React.useEffect(() => {
    const group = countRef.current;
    if (!group) return;
    const next = String(notes.length);
    const prev = prevCountRef.current;
    if (prev === next) return;
    prevCountRef.current = next;

    if (!prev) {
      group.textContent = next;
      return;
    }

    group.classList.remove("is-animating");
    group.textContent = "";
    let k = 0;
    const off = prev.length - next.length;
    for (let i = 0; i < next.length; i++) {
      const o = prev[i + off];
      const slot = document.createElement("span");
      slot.className = "t-digit-slot";
      const d = document.createElement("span");
      d.className = "t-digit";
      d.textContent = next[i];
      if (o === next[i]) {
        d.setAttribute("data-same", "");
      } else {
        slot.setAttribute("data-stagger", String(Math.min(k, 2)));
        k++;
        if (o !== undefined) {
          const od = document.createElement("span");
          od.className = "t-digit-old";
          od.setAttribute("aria-hidden", "true");
          od.textContent = o;
          slot.appendChild(od);
        }
      }
      slot.appendChild(d);
      group.appendChild(slot);
    }
    void group.offsetWidth;
    group.classList.add("is-animating");
  }, [notes.length, displayCount]);

  React.useEffect(() => {
    const prevIds = prevIdsRef.current;
    const newIds = notes.map((n) => n.id).filter((id) => !prevIds.includes(id));
    prevIdsRef.current = notes.map((n) => n.id);
    if (newIds.length === 0) return;

    setEnteringIds((cur) => [...cur, ...newIds]);
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setEnteringIds((cur) => cur.filter((id) => !newIds.includes(id)));
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [notes]);

  const setOpen = React.useCallback(
    (open: boolean) => {
      if (open === menuOpen) return;
      setMenuOpen(open);
      if (!open) {
        setIsClosing(false);
        requestAnimationFrame(() => setIsClosing(true));
      } else {
        setIsClosing(false);
      }
    },
    [menuOpen],
  );

  React.useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (morphRef.current && !morphRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, setOpen]);

  React.useEffect(() => {
    const min = 150;
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "button,[role='menuitem']",
      );
      if (!el || (el as HTMLButtonElement).disabled) return;
      const t0 = performance.now();
      el.classList.add("is-pressed");
      const up = () => {
        document.removeEventListener("pointerup", up, true);
        document.removeEventListener("pointercancel", up, true);
        setTimeout(
          () => el.classList.remove("is-pressed"),
          Math.max(0, min - (performance.now() - t0)),
        );
      };
      document.addEventListener("pointerup", up, true);
      document.addEventListener("pointercancel", up, true);
    };
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const handleOpenDetail = (note: MorphNoteItem) => {
    setActiveNote(note);
    setDraftMode("view");
    setDraftTitle(note.title || summarizeNoteTitle(note.body));
    setDraftBody(note.body);
    setOpen(false);
    setPage(2);
  };

  const handleMenuPick = (action: (typeof MENU_ACTIONS)[number]) => {
    setOpen(false);
    if (action.defaultBody) {
      onAddNote(action.defaultTitle, action.defaultBody, true);
    } else {
      setActiveNote(null);
      setDraftMode("new");
      setDraftTitle(action.defaultTitle);
      setDraftBody("");
      setPage(2);
      setTimeout(() => textareaRef.current?.focus(), 220);
    }
  };

  const handleSaveDetail = () => {
    const cleanBody = draftBody.trim();
    if (!cleanBody) return;
    if (draftMode === "new") {
      onAddNote(draftTitle || summarizeNoteTitle(cleanBody), cleanBody, true);
      setPage(1);
      setDraftBody("");
    } else if (activeNote && onUpdateNote) {
      onUpdateNote(activeNote.id, cleanBody);
      setActiveNote({ ...activeNote, body: cleanBody });
      setPage(1);
    } else {
      setPage(1);
    }
  };

  const liveActiveNote = activeNote
    ? notes.find((n) => n.id === activeNote.id) ?? activeNote
    : null;

  return (
    <div className="ncm-card" data-page={page}>
      <div className="ncm-grain" aria-hidden="true" />

      <div
        className="t-page-slide t-resize"
        ref={sliderRef}
        data-page={page}
      >
        <section
          className="t-page"
          data-page-id="1"
          aria-hidden={page !== 1}
          inert={page !== 1}
        >
          <div className="t-page-in" ref={page1InnerRef}>
            <div className="ncm-header-row">
              <h2>{heading}</h2>
              {onManage && (
                <button
                  type="button"
                  className="ncm-manage-link"
                  onClick={onManage}
                >
                  manage
                </button>
              )}
            </div>

            {visibleNotes.length === 0 ? (
              <p className="ncm-empty">
                No personal notes yet. Tap + to add one for replies.
              </p>
            ) : (
              <ul className="ncm-notes">
                {visibleNotes.map((note) => {
                  const isEntering = enteringIds.includes(note.id);
                  const title = note.title || summarizeNoteTitle(note.body);
                  const rel = formatRelativeTime(note.timestamp) || "Just now";
                  return (
                    <li
                      key={note.id}
                      className={`ncm-note${isEntering ? " is-enter" : ""}`}
                    >
                      <div className="ncm-note-in">
                        <button
                          type="button"
                          className="ncm-note-body"
                          onClick={() => handleOpenDetail(note)}
                        >
                          <span className="ncm-n-t">
                            <span className="ncm-n-t-text">{title}</span>
                            {note.useInMessages && (
                              <span
                                className="ncm-pin-dot"
                                title="Active in humanized replies"
                                aria-label="Active in humanized replies"
                              />
                            )}
                          </span>
                          <span className="ncm-n-m">
                            {rel}
                            {note.useInMessages ? " · Active in replies" : " · Private note"}
                          </span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="ncm-foot">
              <span className="ncm-count">
                <span className="t-digit-group" ref={countRef}>
                  {notes.length}
                </span>{" "}
                {notes.length === 1 ? "note" : "notes"}
              </span>
            </div>
          </div>
        </section>

        <section
          className="t-page"
          data-page-id="2"
          aria-hidden={page !== 2}
          inert={page !== 2}
        >
          <div className="t-page-in" ref={page2InnerRef}>
            <div className="ncm-detail-head">
              <button
                type="button"
                className="ncm-back"
                aria-label="Back to notes"
                onClick={() => setPage(1)}
              >
                <svg
                  className="hi"
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    d="M4.46967 6.46967C4.76256 6.17678 5.23744 6.17678 5.53033 6.46967L8 8.93934L10.4697 6.46967C10.7626 6.17678 11.2374 6.17678 11.5303 6.46967C11.8232 6.76256 11.8232 7.23744 11.5303 7.53033L8.53033 10.5303C8.23744 10.8232 7.76256 10.8232 7.46967 10.5303L4.46967 7.53033C4.17678 7.23744 4.17678 6.76256 4.46967 6.46967Z"
                    transform="rotate(90 8 8)"
                  />
                </svg>
              </button>

              {draftMode === "view" && liveActiveNote && onTogglePin && (
                <div className="ncm-detail-actions">
                  <button
                    type="button"
                    className="ncm-chip-btn"
                    data-active={liveActiveNote.useInMessages ? "true" : "false"}
                    onClick={() => onTogglePin(liveActiveNote.id)}
                  >
                    {liveActiveNote.useInMessages ? "Pinned in replies" : "Pin to replies"}
                  </button>
                </div>
              )}
            </div>

            <h2 className="ncm-d-title">
              {draftMode === "new" ? draftTitle : liveActiveNote?.title || draftTitle}
            </h2>
            <p className="ncm-d-meta">
              {draftMode === "new"
                ? `Just now · Will personalize replies`
                : liveActiveNote
                  ? formatDateTime(liveActiveNote.timestamp)
                  : ""}
            </p>

            {draftMode === "new" || onUpdateNote ? (
              <>
                <textarea
                  ref={textareaRef}
                  className="ncm-d-textarea"
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      handleSaveDetail();
                    }
                  }}
                  placeholder="Write a personal detail about this client (e.g. prefers WhatsApp after 6 PM)..."
                />
                <div className="ncm-d-save-row">
                  {draftMode === "view" && liveActiveNote && onDeleteNote ? (
                    <button
                      type="button"
                      className="ncm-delete-btn"
                      onClick={() => {
                        onDeleteNote(liveActiveNote.id);
                        setPage(1);
                      }}
                    >
                      Delete
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    className="ncm-save-btn"
                    disabled={!draftBody.trim()}
                    onClick={handleSaveDetail}
                  >
                    {draftMode === "new" ? "Save note" : "Update"}
                  </button>
                </div>
              </>
            ) : (
              <p className="ncm-d-body">{liveActiveNote?.body}</p>
            )}
          </div>
        </section>
      </div>

      <div className="ncm-fab">
        <div
          ref={morphRef}
          className={`t-morph${isClosing ? " is-closing" : ""}`}
          data-open={menuOpen ? "true" : "false"}
          data-origin="bottom-right"
          onAnimationEnd={(e) => {
            if (e.target === morphRef.current) setIsClosing(false);
          }}
        >
          <div
            className="t-morph-menu"
            role="menu"
            aria-label="Add note"
            inert={!menuOpen}
          >
            {MENU_ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                className="ncm-mi"
                role="menuitem"
                onClick={() => handleMenuPick(action)}
              >
                {action.icon}
                {action.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="t-morph-plus"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Add note"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(!menuOpen);
            }}
          >
            <svg
              className="hi"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
