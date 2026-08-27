"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { HOPS, type JourneyState } from "@/lib/sim/cache/journey";
import type { RendererProps } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   A request walking the stack, drawn as a journey rather than a chart.

   The layout is deliberately flat and wide: five stops in a row, dashed track
   between them, packets running along whichever leg is live. Everything the
   request never touched stays visibly switched off, because that absence is
   the actual lesson.
   ═══════════════════════════════════════════════════════════════════════════ */

const W = 660;
const H = 252;

const CY = 116;
const GAP = 132;
const X0 = 66;

const cx = (i: number) => X0 + i * GAP;
/** endpoints are boxes, the stops between them are discs */
const isBox = (i: number) => i === 0 || i === HOPS.length - 1;
const rOf = (i: number) => (isBox(i) ? 42 : 36);

const TRACK_Y = CY;
const LABEL_Y = CY + 74;
const COST_Y = CY - 58;
const BADGE_Y = CY - 76;
const NOTE_Y = H - 12;

const DIM = 0.16;

/* ── node glyphs ─────────────────────────────────────────────────────────────
   Deliberately plain line art. An icon set would drift from the palette and
   would not inherit the topic accent the way `stroke="currentColor"` does. */

function Glyph({ id, x, y }: { id: string; x: number; y: number }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (id) {
    case "browser": // a laptop
      return (
        <g transform={`translate(${x - 17} ${y - 13})`} {...common}>
          <rect x={2} y={0} width={30} height={20} rx={2.5} />
          <path d="M0 24 h34" />
          <path d="M6 20 l-4 4 M28 20 l4 4" />
        </g>
      );
    case "cdn": // a globe
      return (
        <g transform={`translate(${x} ${y})`} {...common}>
          <circle cx={0} cy={0} r={15} />
          <ellipse cx={0} cy={0} rx={6.5} ry={15} />
          <path d="M-15 0 h30 M-13 -7 h26 M-13 7 h26" />
        </g>
      );
    case "app": // a server rack
      return (
        <g transform={`translate(${x - 15} ${y - 15})`} {...common}>
          <rect x={0} y={0} width={30} height={30} rx={3} />
          <path d="M0 10 h30 M0 20 h30" />
          <circle cx={6} cy={5} r={1.4} fill="currentColor" stroke="none" />
          <circle cx={6} cy={15} r={1.4} fill="currentColor" stroke="none" />
          <circle cx={6} cy={25} r={1.4} fill="currentColor" stroke="none" />
        </g>
      );
    case "redis": // a bolt: the fast one
      return (
        <g transform={`translate(${x} ${y})`} {...common}>
          <path d="M3 -16 L-8 2 H0 L-3 16 L8 -2 H0 Z" />
        </g>
      );
    default: // a database cylinder
      return (
        <g transform={`translate(${x} ${y - 15})`} {...common}>
          <ellipse cx={0} cy={5} rx={14} ry={5} />
          <path d="M-14 5 v20 a14 5 0 0 0 28 0 v-20" />
          <path d="M-14 15 a14 5 0 0 0 28 0" />
        </g>
      );
  }
}

export function CacheJourneyViz({ frame, player }: RendererProps<JourneyState>) {
  const t = useTranslations("viz");
  const s = frame.state;
  const dur = Math.min(0.42, (player.frameMs / 1000) * 0.8);
  const spring = { duration: dur, ease: [0.2, 0.9, 0.15, 1] as const };

  const dead = (i: number) => s.deadFrom !== null && i > s.deadFrom;

  const noteKey =
    s.note === "tradeoff"
      ? s.warm
        ? `tradeoff.${s.cacheAt}`
        : "tradeoff.cold"
      : s.note;

  return (
    <div className="px-1 pt-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img">
        {/* ── the track, drawn under everything ───────────────────────────── */}
        {HOPS.slice(0, -1).map((hop, i) => {
          const x1 = cx(i) + rOf(i) + 7;
          const x2 = cx(i + 1) - rOf(i + 1) - 7;
          const walked = i < s.reached;
          const live = s.flight?.from === i;
          const off = dead(i + 1);

          const stroke = off
            ? "var(--color-line)"
            : walked || live
              ? "var(--accent-line)"
              : "var(--color-line-bright)";

          return (
            <g key={`edge-${hop.id}`}>
              <motion.line
                x1={x1}
                y1={TRACK_Y}
                x2={x2}
                y2={TRACK_Y}
                stroke={stroke}
                strokeWidth={1.5}
                strokeDasharray="4 5"
                initial={{ opacity: off ? DIM : 1 }}
                animate={{ opacity: off ? DIM : 1 }}
                transition={spring}
              />

              {/* what this leg costs you */}
              <motion.text
                x={(x1 + x2) / 2}
                y={COST_Y + 44}
                textAnchor="middle"
                className="font-mono"
                fontSize={9}
                fill={
                  walked || live
                    ? "var(--color-ink-faint)"
                    : "var(--color-line-bright)"
                }
                initial={{ opacity: off ? DIM : 1 }}
                animate={{ opacity: off ? DIM : 1 }}
                transition={spring}
              >
                +{HOPS[i + 1].ms}ms
              </motion.text>

              {/* packets, only on the leg currently in flight */}
              {live &&
                [0, 1, 2].map((n) => {
                  const from = s.flight?.dir === "out" ? x1 : x2;
                  const to = s.flight?.dir === "out" ? x2 : x1;
                  return (
                    <motion.circle
                      key={n}
                      cy={TRACK_Y}
                      r={3.2}
                      fill={
                        s.flight?.dir === "out"
                          ? "var(--accent)"
                          : "var(--color-hit)"
                      }
                      className="glow"
                      initial={{ cx: from, opacity: 0 }}
                      animate={{ cx: to, opacity: [0, 1, 1, 0] }}
                      transition={{
                        duration: dur,
                        delay: n * dur * 0.16,
                        ease: "linear",
                      }}
                    />
                  );
                })}
            </g>
          );
        })}

        {/* ── the stops ───────────────────────────────────────────────────── */}
        {HOPS.map((hop, i) => {
          const x = cx(i);
          const r = rOf(i);
          const here = s.at === i;
          const serves = s.servedBy === i;
          const off = dead(i);
          const touched = i <= s.reached;

          const tone = serves
            ? s.outcome === "hit"
              ? "var(--color-hit)"
              : "var(--color-miss)"
            : here
              ? "var(--accent)"
              : touched
                ? "var(--color-ink-dim)"
                : "var(--color-line-bright)";

          return (
            <motion.g
              key={hop.id}
              initial={{ opacity: off ? DIM : 1 }}
              animate={{ opacity: off ? DIM : 1 }}
              transition={spring}
            >
              {isBox(i) ? (
                <motion.rect
                  x={x - r}
                  y={CY - r}
                  width={r * 2}
                  height={r * 2}
                  rx={9}
                  fill="var(--color-surface)"
                  stroke={tone}
                  strokeWidth={here || serves ? 1.8 : 1}
                  className={here || serves ? "glow" : undefined}
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  transition={spring}
                />
              ) : (
                <motion.circle
                  cx={x}
                  cy={CY}
                  r={r}
                  fill="var(--color-surface)"
                  stroke={tone}
                  strokeWidth={here || serves ? 1.8 : 1}
                  className={here || serves ? "glow" : undefined}
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  transition={spring}
                />
              )}

              <g style={{ color: tone }}>
                <Glyph id={hop.id} x={x} y={CY} />
              </g>

              <text
                x={x}
                y={LABEL_Y}
                textAnchor="middle"
                fontSize={12}
                fill={
                  here || serves ? "var(--color-ink)" : "var(--color-ink-dim)"
                }
              >
                {t(`options.hop.${hop.id}`)}
              </text>

              {/* the callout, in the reference's position: above the stop */}
              {serves && (
                <motion.g
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={spring}
                >
                  <text
                    x={x}
                    y={BADGE_Y}
                    textAnchor="middle"
                    className="font-mono"
                    fontSize={11}
                    letterSpacing={2.2}
                    fill={
                      s.outcome === "hit"
                        ? "var(--color-hit)"
                        : "var(--color-miss)"
                    }
                  >
                    {t(s.outcome === "hit" ? "labels.hit" : "labels.origin")}
                  </text>
                  <path
                    d={`M${x} ${BADGE_Y + 8} v10`}
                    stroke={
                      s.outcome === "hit"
                        ? "var(--color-hit)"
                        : "var(--color-miss)"
                    }
                    strokeWidth={1.2}
                  />
                </motion.g>
              )}
            </motion.g>
          );
        })}

        {/* ── the standing line, the reference's closing sentence ──────────── */}
        {noteKey && (
          <motion.text
            key={noteKey}
            x={W / 2}
            y={NOTE_Y}
            textAnchor="middle"
            fontSize={13}
            fontStyle="italic"
            fill={
              s.note === "tradeoff"
                ? "var(--color-warn)"
                : "var(--color-ink-faint)"
            }
            initial={{ opacity: 0, y: NOTE_Y + 5 }}
            animate={{ opacity: 1, y: NOTE_Y }}
            transition={spring}
          >
            {t(`cacheJourney.note.${noteKey}`)}
          </motion.text>
        )}
      </svg>
    </div>
  );
}
