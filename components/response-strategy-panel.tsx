"use client";

import * as React from "react";
import type { ClientExplanation, ReplyOption } from "@/lib/explain";
import "./response-strategy-panel.css";

type StrategyKey = "yes" | "no" | "maybe";
type ChannelMode = "whatsapp" | "email";

interface PredictionCardProps {
  explanation: ClientExplanation;
  clientName?: string | null;
}

const KEYS: StrategyKey[] = ["yes", "no", "maybe"];
const STEPS = ["open", "ask", "scope", "edits", "date", "price", "close"];

function DigitPop({
  value,
  className = "",
}: {
  value: string;
  className?: string;
}) {
  const prevRef = React.useRef(value);
  const [animKey, setAnimKey] = React.useState(0);
  const prev = prevRef.current;

  React.useEffect(() => {
    if (prevRef.current !== value) {
      prevRef.current = value;
      setAnimKey((k) => k + 1);
    }
  }, [value]);

  let same = 0;
  while (same < prev.length && same < value.length && prev[same] === value[same]) {
    same++;
  }

  return (
    <span
      key={animKey}
      className={`pc-digit-group${animKey > 0 ? " is-animating" : ""} ${className}`}
    >
      {value.split("").map((ch, i) => (
        <span
          key={`${i}-${ch}`}
          className="pc-digit"
          data-same={i < same ? "" : undefined}
          data-stagger={
            i === value.length - 2 ? "1" : i === value.length - 1 ? "2" : undefined
          }
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

function TextSwap({ text, className = "" }: { text: string; className?: string }) {
  const [display, setDisplay] = React.useState(text);
  const [phase, setPhase] = React.useState<"idle" | "exit" | "enter">("idle");
  const timerRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (text === display) return;
    window.clearTimeout(timerRef.current);
    setPhase("exit");
    timerRef.current = window.setTimeout(() => {
      setDisplay(text);
      setPhase("enter");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setPhase("idle"));
      });
    }, 150);
    return () => window.clearTimeout(timerRef.current);
  }, [text, display]);

  const cls =
    phase === "exit"
      ? " is-exit"
      : phase === "enter"
        ? " is-enter-start"
        : "";

  return <span className={`pc-text-swap${cls} ${className}`}>{display}</span>;
}

function adaptReplyForChannelAndRounds(
  baseText: string,
  channel: ChannelMode,
  rounds: number,
  clientName?: string | null,
): string {
  let out = baseText.replace(/\b2 rounds of revisions\b/gi, `${rounds} ${rounds === 1 ? "round" : "rounds"} of revisions`);
  if (channel === "email") {
    out = out
      .replace(/^Hey\s+/i, "Hi ")
      .replace(/^Yo\s+/i, "Hello ");
    if (!/\b(best|thanks)\b/i.test(out.slice(-40))) {
      out = `${out}\n\nBest,\n${clientName ? "Happy to finalize once confirmed." : "Looking forward to hearing back."}`;
    }
  } else {
    out = out
      .replace(/^Hello\s+/i, "Hey ")
      .replace(/\n\nBest,[\s\S]*$/i, "");
  }
  return out;
}

function buildStrategyMap(explanation: ClientExplanation): Record<StrategyKey, ReplyOption> {
  const opts = explanation.replyOptions;
  const fallback: ReplyOption = {
    id: "fallback",
    label: "clarify",
    bestFor: "get missing basics confirmed",
    tone: "warm",
    score: 82,
    text: "Hey! Before I quote this accurately, could you confirm the pages, target launch date, and who supplies photos?",
  };
  return {
    yes: opts[0] ?? fallback,
    no: opts[1] ?? opts[0] ?? fallback,
    maybe: opts[2] ?? opts[0] ?? fallback,
  };
}

function buildOdds(riskLevel: ClientExplanation["riskLevel"]) {
  if (riskLevel === "high") {
    return {
      pct: { yes: 46, no: 33, maybe: 21 },
      hist: {
        yes: [34, 38, 42, 44, 43, 45, 46],
        no: [24, 27, 30, 35, 34, 33, 33],
        maybe: [42, 35, 28, 21, 23, 22, 21],
      },
    };
  }
  if (riskLevel === "medium") {
    return {
      pct: { yes: 56, no: 24, maybe: 20 },
      hist: {
        yes: [44, 47, 50, 52, 54, 55, 56],
        no: [30, 29, 27, 26, 25, 24, 24],
        maybe: [26, 24, 23, 22, 21, 21, 20],
      },
    };
  }
  return {
    pct: { yes: 72, no: 16, maybe: 12 },
    hist: {
      yes: [58, 61, 64, 67, 69, 71, 72],
      no: [24, 22, 20, 19, 18, 17, 16],
      maybe: [18, 17, 16, 14, 13, 12, 12],
    },
  };
}

const LABELS: Record<StrategyKey, string> = {
  yes: "clarify",
  no: "boundary",
  maybe: "call",
};

export function PredictionCard({
  explanation,
  clientName,
}: PredictionCardProps) {
  const [page, setPage] = React.useState<1 | 2>(1);
  const [selected, setSelected] = React.useState<StrategyKey>("yes");
  const [channel, setChannel] = React.useState<ChannelMode>("whatsapp");
  const [roundsInput, setRoundsInput] = React.useState("2");
  const [rounds, setRounds] = React.useState(2);
  const [error, setError] = React.useState(false);
  const [shaking, setShaking] = React.useState(false);
  const [drawn, setDrawn] = React.useState(false);
  const [hoverIdx, setHoverIdx] = React.useState(STEPS.length - 1);
  const [copied, setCopied] = React.useState(false);
  const [sentFlash, setSentFlash] = React.useState(false);

  const mainSegRef = React.useRef<HTMLDivElement>(null);
  const mainPillRef = React.useRef<HTMLSpanElement>(null);
  const sideSegRef = React.useRef<HTMLDivElement>(null);
  const sidePillRef = React.useRef<HTMLSpanElement>(null);
  const sliderRef = React.useRef<HTMLDivElement>(null);
  const p1Ref = React.useRef<HTMLElement>(null);
  const p2Ref = React.useRef<HTMLElement>(null);
  const errTimerRef = React.useRef<number>(0);
  const flashTimerRef = React.useRef<number>(0);

  const strategies = React.useMemo(
    () => buildStrategyMap(explanation),
    [explanation],
  );
  const odds = React.useMemo(
    () => buildOdds(explanation.riskLevel),
    [explanation.riskLevel],
  );

  const activeReply = strategies[selected];
  const adaptedText = React.useMemo(
    () => adaptReplyForChannelAndRounds(activeReply.text, channel, rounds, clientName),
    [activeReply.text, channel, rounds, clientName],
  );

  const movePill = React.useCallback(
    (
      bar: HTMLDivElement | null,
      pill: HTMLSpanElement | null,
      idx: number,
      animate: boolean,
    ) => {
      if (!bar || !pill) return;
      const tabs = bar.querySelectorAll<HTMLButtonElement>(".pc-seg-tab");
      const tab = tabs[idx];
      if (!tab) return;
      const prev = pill.style.transition;
      if (!animate) pill.style.transition = "none";
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
      pill.style.width = `${tab.offsetWidth}px`;
      if (!animate) {
        void pill.offsetWidth;
        pill.style.transition = prev;
      }
    },
    [],
  );

  const fitHeight = React.useCallback(() => {
    const target = page === 1 ? p1Ref.current : p2Ref.current;
    if (sliderRef.current && target) {
      sliderRef.current.style.height = `${target.offsetHeight}px`;
    }
  }, [page]);

  React.useLayoutEffect(() => {
    movePill(mainSegRef.current, mainPillRef.current, page - 1, false);
    movePill(sideSegRef.current, sidePillRef.current, channel === "whatsapp" ? 0 : 1, false);
    fitHeight();
    const raf = requestAnimationFrame(() => setDrawn(true));
    const onResize = () => {
      movePill(mainSegRef.current, mainPillRef.current, page - 1, false);
      movePill(sideSegRef.current, sidePillRef.current, channel === "whatsapp" ? 0 : 1, false);
      fitHeight();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [movePill, fitHeight, page, channel]);

  React.useEffect(() => {
    fitHeight();
  }, [fitHeight, adaptedText, selected, error, explanation]);

  React.useEffect(() => {
    return () => {
      window.clearTimeout(errTimerRef.current);
      window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const W = 280;
  const H = 76;
  const PAD = 6;
  const MIN = 15;
  const MAX = 62;
  const X = (i: number) => (i * W) / (STEPS.length - 1);
  const Y = (v: number) =>
    H - PAD - ((Math.max(MIN, Math.min(MAX, v)) - MIN) / (MAX - MIN)) * (H - PAD * 2);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const idx = Math.round(((e.clientX - rect.left) / rect.width) * (STEPS.length - 1));
    setHoverIdx(Math.max(0, Math.min(STEPS.length - 1, idx)));
  };

  const triggerError = () => {
    setError(true);
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
    window.clearTimeout(errTimerRef.current);
    errTimerRef.current = window.setTimeout(() => {
      setShaking(false);
      setError(false);
    }, 3300);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(roundsInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 9) {
      triggerError();
      return;
    }
    setRounds(parsed);
    const finalReply = adaptReplyForChannelAndRounds(
      activeReply.text,
      channel,
      parsed,
      clientName,
    );
    void navigator.clipboard?.writeText(finalReply).catch(() => {});
    setSentFlash(true);
    window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setSentFlash(false), 1800);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(adaptedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
    }
  };

  return (
    <form className="pc-card" onSubmit={handleSubmit} noValidate>
      <div className="pc-head">
        <h2 className="pc-q">
          {clientName ? `best reply for ${clientName.toLowerCase()}` : "best reply odds"}
        </h2>
        <p className="pc-meta">
          <DigitPop value={`${odds.pct[selected]}%`} />
          <span>fit</span>
        </p>
      </div>

      <div ref={mainSegRef} className="pc-seg" role="tablist" aria-label="reply view">
        <span ref={mainPillRef} className="pc-seg-pill" aria-hidden="true" />
        <button
          type="button"
          className="pc-seg-tab"
          role="tab"
          aria-selected={page === 1}
          onClick={() => {
            setPage(1);
            movePill(mainSegRef.current, mainPillRef.current, 0, true);
          }}
        >
          replies
        </button>
        <button
          type="button"
          className="pc-seg-tab"
          role="tab"
          aria-selected={page === 2}
          onClick={() => {
            setPage(2);
            movePill(mainSegRef.current, mainPillRef.current, 1, true);
          }}
        >
          details
        </button>
      </div>

      <div ref={sliderRef} className="pc-slide" data-page={page}>
        <section
          ref={p1Ref}
          className="pc-page"
          data-page-id="1"
          inert={page !== 1}
        >
          <div className={`pc-chart${drawn ? " is-drawn" : ""}`}>
            <div className="pc-read">
              <span className="pc-rvs">
                {KEYS.map((k) => (
                  <span key={k} className="pc-rv" data-k={k}>
                    <i className="pc-sw" />
                    <span>{odds.hist[k][hoverIdx]}%</span>
                  </span>
                ))}
              </span>
              <span className="pc-day">{STEPS[hoverIdx]}</span>
            </div>

            <svg
              className="pc-svg"
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="xMidYMid meet"
              aria-label="clarity odds by reply strategy"
              role="img"
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setHoverIdx(STEPS.length - 1)}
            >
              {KEYS.map((k) => (
                <path
                  key={`ln-${k}`}
                  className={`pc-ln${selected === k ? " is-sel" : ""}`}
                  data-k={k}
                  pathLength={1}
                  d={odds.hist[k]
                    .map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(2)} ${Y(v).toFixed(2)}`)
                    .join("")}
                />
              ))}
              {KEYS.map((k) => (
                <circle
                  key={`dot-${k}`}
                  className={`pc-dot${selected === k ? " is-sel" : ""}`}
                  data-k={k}
                  r={3.5}
                  cx={X(hoverIdx)}
                  cy={Y(odds.hist[k][hoverIdx])}
                />
              ))}
            </svg>
          </div>

          <div className="pc-opts" role="group" aria-label="reply strategy">
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className={`pc-opt${selected === k ? " is-sel" : ""}`}
                data-k={k}
                aria-pressed={selected === k}
                onClick={() => setSelected(k)}
              >
                <span
                  className="pc-fill"
                  style={{ transform: `scaleX(${odds.pct[k] / 100})` }}
                />
                <span className="pc-lab">{LABELS[k]}</span>
                <DigitPop value={`${odds.pct[k]}%`} className="pc-pct" />
              </button>
            ))}
          </div>

          <div
            ref={sideSegRef}
            className="pc-seg pc-seg-sm"
            role="tablist"
            aria-label="reply channel"
          >
            <span ref={sidePillRef} className="pc-seg-pill" aria-hidden="true" />
            <button
              type="button"
              className="pc-seg-tab"
              role="tab"
              aria-selected={channel === "whatsapp"}
              onClick={() => {
                setChannel("whatsapp");
                movePill(sideSegRef.current, sidePillRef.current, 0, true);
              }}
            >
              whatsapp
            </button>
            <button
              type="button"
              className="pc-seg-tab"
              role="tab"
              aria-selected={channel === "email"}
              onClick={() => {
                setChannel("email");
                movePill(sideSegRef.current, sidePillRef.current, 1, true);
              }}
            >
              email
            </button>
          </div>

          <div data-preserve-case className="pc-preview">
            {adaptedText}
          </div>

          <div className={`pc-wrap${error ? " is-error" : ""}`}>
            <div className="pc-bidrow">
              <div
                className={`pc-input pc-field${error ? " is-error" : ""}${shaking ? " is-shaking" : ""}`}
              >
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  value={roundsInput}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, "");
                    setRoundsInput(clean);
                    setError(false);
                    const n = Number.parseInt(clean, 10);
                    if (n >= 1 && n <= 9) setRounds(n);
                  }}
                  placeholder="rev cap"
                  aria-label="revision rounds cap"
                />
                <span className="pc-unit">revs</span>
              </div>
              <button type="submit" className="pc-cta">
                <TextSwap
                  text={sentFlash ? "copied" : `copy ${LABELS[selected]}`}
                />
              </button>
            </div>
            <div className="pc-foot">
              <span className="pc-cell pc-stat">
                <TextSwap text={`${activeReply.label} · ${channel}`} />
              </span>
              <p className="pc-cell pc-err">enter a revision cap from 1 to 9.</p>
            </div>
          </div>
        </section>

        <section
          ref={p2Ref}
          className="pc-page"
          data-page-id="2"
          inert={page !== 2}
        >
          <p data-preserve-case className="pc-about">
            {explanation.summary}
          </p>
          <dl className="pc-facts">
            <div>
              <dt>risk level</dt>
              <dd>{explanation.riskLevel}</dd>
            </div>
            <div>
              <dt>open questions</dt>
              <dd>{explanation.openQuestions.length}</dd>
            </div>
            <div>
              <dt>decoded phrases</dt>
              <dd>{explanation.whatTheyMean.length}</dd>
            </div>
            <div>
              <dt>revision cap</dt>
              <dd>{rounds} {rounds === 1 ? "round" : "rounds"}</dd>
            </div>
          </dl>
          <div data-preserve-case className="pc-preview">
            {adaptedText}
          </div>
          <div className="pc-bidrow">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="pc-cta"
              style={{ width: "100%" }}
            >
              <TextSwap text={copied ? "copied reply" : "copy selected reply"} />
            </button>
          </div>
        </section>
      </div>
    </form>
  );
}
