"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import type {
  EdgeId,
  NodeId,
  StrategyState,
} from "@/lib/sim/cache/strategies";
import type { RendererProps } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   Three boxes and six arrows. The whole difference between the strategies is
   which arrows fire and in what order, so the arrows are the animation and
   the boxes barely move.
   ═══════════════════════════════════════════════════════════════════════════ */

const W = 660;
const H = 252;
const NOTE_Y = H - 12;

type Box = { x: number; y: number; w: number; h: number };

const BOX: Record<NodeId, Box> = {
  app: { x: 104, y: 92, w: 104, h: 58 },
  cache: { x: 452, y: 38, w: 116, h: 54 },
  db: { x: 452, y: 148, w: 116, h: 54 },
};

const centre = (n: NodeId) => ({
  x: BOX[n].x + BOX[n].w / 2,
  y: BOX[n].y + BOX[n].h / 2,
});

/**
 * Trim a centre-to-centre segment back to each box's edge, so an arrowhead
 * lands on the border rather than in the middle of the label.
 */
function segment(from: NodeId, to: NodeId) {
  const a = centre(from);
  const b = centre(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  const padOf = (n: NodeId) => {
    const { w, h } = BOX[n];
    // distance from centre to the box border along (ux, uy)
    const tx = Math.abs(ux) < 1e-6 ? Infinity : w / 2 / Math.abs(ux);
    const ty = Math.abs(uy) < 1e-6 ? Infinity : h / 2 / Math.abs(uy);
    return Math.min(tx, ty) + 8;
  };

  return {
    x1: a.x + ux * padOf(from),
    y1: a.y + uy * padOf(from),
    x2: b.x - ux * padOf(to),
    y2: b.y - uy * padOf(to),
  };
}

/** Every arrow that can ever light up, drawn once, lit on demand. */
const EDGES: { id: EdgeId; from: NodeId; to: NodeId }[] = [
  { id: "app>cache", from: "app", to: "cache" },
  { id: "cache>app", from: "cache", to: "app" },
  { id: "app>db", from: "app", to: "db" },
  { id: "db>app", from: "db", to: "app" },
  { id: "cache>db", from: "cache", to: "db" },
  { id: "db>cache", from: "db", to: "cache" },
];

/** The two directions of one pair share a track; only the head differs. */
const TRACKS: { key: string; from: NodeId; to: NodeId; ids: EdgeId[] }[] = [
  { key: "app-cache", from: "app", to: "cache", ids: ["app>cache", "cache>app"] },
  { key: "app-db", from: "app", to: "db", ids: ["app>db", "db>app"] },
  { key: "cache-db", from: "cache", to: "db", ids: ["cache>db", "db>cache"] },
];

export function CacheStrategiesViz({
  frame,
  player,
}: RendererProps<StrategyState>) {
  const t = useTranslations("viz");
  const s = frame.state;
  const dur = Math.min(0.4, (player.frameMs / 1000) * 0.75);
  const spring = { duration: dur, ease: [0.2, 0.9, 0.15, 1] as const };

  const live = EDGES.find((e) => e.id === s.edge);
  const flow = live ? segment(live.from, live.to) : null;

  const noteTone =
    s.phase === "risk"
      ? "var(--color-miss)"
      : s.phase === "fit"
        ? "var(--color-hit)"
        : "var(--color-ink-faint)";

  return (
    <div className="px-1 pt-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img">
        {/* ── tracks ──────────────────────────────────────────────────────── */}
        {TRACKS.map((tr) => {
          const seg = segment(tr.from, tr.to);
          const lit = s.edge !== null && tr.ids.includes(s.edge);
          return (
            <motion.line
              key={tr.key}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke={lit ? "var(--accent-line)" : "var(--color-line)"}
              strokeWidth={lit ? 1.6 : 1.2}
              strokeDasharray="4 5"
              initial={{ opacity: lit ? 1 : 0.5 }}
              animate={{ opacity: lit ? 1 : 0.5 }}
              transition={spring}
            />
          );
        })}

        {/* ── the arrow currently firing ──────────────────────────────────── */}
        {flow && (
          <g key={s.edge}>
            <motion.line
              x1={flow.x1}
              y1={flow.y1}
              x2={flow.x2}
              y2={flow.y2}
              stroke={s.danger ? "var(--color-warn)" : "var(--accent)"}
              strokeWidth={1.8}
              className="glow"
              initial={{ pathLength: 0, opacity: 0.9 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={spring}
            />
            {[0, 1, 2].map((n) => (
              <motion.circle
                key={n}
                r={3.4}
                fill={s.danger ? "var(--color-warn)" : "var(--accent)"}
                className="glow"
                initial={{ cx: flow.x1, cy: flow.y1, opacity: 0 }}
                animate={{
                  cx: flow.x2,
                  cy: flow.y2,
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: dur,
                  delay: n * dur * 0.15,
                  ease: "linear",
                }}
              />
            ))}
          </g>
        )}

        {/* ── the three boxes ─────────────────────────────────────────────── */}
        {(Object.keys(BOX) as NodeId[]).map((id) => {
          const box = BOX[id];
          const active = s.active === id;
          const holds = id === "cache" && s.cacheHas;

          const tone = active
            ? s.danger
              ? "var(--color-warn)"
              : "var(--accent)"
            : "var(--color-line-bright)";

          return (
            <g key={id}>
              <motion.rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                rx={8}
                fill="var(--color-surface)"
                stroke={tone}
                strokeWidth={active ? 1.8 : 1}
                className={active ? "glow" : undefined}
                initial={{ opacity: 1 }}
                animate={{ opacity: 1 }}
                transition={spring}
              />

              <text
                x={box.x + box.w / 2}
                y={box.y + box.h / 2 + 1}
                textAnchor="middle"
                className="font-mono"
                fontSize={12}
                letterSpacing={1.4}
                fill={active ? "var(--color-ink)" : "var(--color-ink-dim)"}
              >
                {t(`options.node.${id}`)}
              </text>

              {/* what the cache is holding right now */}
              {id === "cache" && (
                <motion.text
                  x={box.x + box.w / 2}
                  y={box.y + box.h - 8}
                  textAnchor="middle"
                  className="font-mono"
                  fontSize={8}
                  letterSpacing={1.2}
                  fill={
                    s.lost
                      ? "var(--color-miss)"
                      : s.dirty
                        ? "var(--color-dirty)"
                        : s.stale
                          ? "var(--color-warn)"
                          : "var(--color-ink-faint)"
                  }
                  initial={{ opacity: 0 }}
                  animate={{ opacity: holds || s.lost ? 1 : 0 }}
                  transition={spring}
                >
                  {t(
                    s.lost
                      ? "labels.lost"
                      : s.dirty
                        ? "labels.unsaved"
                        : s.stale
                          ? "labels.stale"
                          : "labels.cached",
                  )}
                </motion.text>
              )}
            </g>
          );
        })}

        {/* ── the standing trade-off line ─────────────────────────────────── */}
        <motion.text
          key={`${s.strategy}-${s.phase}`}
          x={W / 2}
          y={NOTE_Y}
          textAnchor="middle"
          fontSize={13}
          fontStyle="italic"
          fill={noteTone}
          initial={{ opacity: 0, y: NOTE_Y + 5 }}
          animate={{ opacity: 1, y: NOTE_Y }}
          transition={spring}
        >
          {t(`cacheStrategies.line.${s.strategy}`)}
        </motion.text>
      </svg>
    </div>
  );
}
