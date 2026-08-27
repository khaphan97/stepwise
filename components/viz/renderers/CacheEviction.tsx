"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import type { EvictionState, Policy, Slot } from "@/lib/sim/cache/eviction";
import type { RendererProps } from "../types";

/* ── geometry ────────────────────────────────────────────────────────────────
   One fixed coordinate space, scaled by the SVG. Positions are derived from the
   frame, never accumulated, so scrubbing backwards lands pixel-identical. */

const W = 640;
const H = 348;
const MID = W / 2;

const STREAM_Y = 14;
const STREAM_H = 30;
const PITCH = 38;
const CELL = 33;

const CACHE_LABEL_Y = 60;
const TOKEN_Y = 88;
const TOKEN_W = 46;
const TOKEN_H = 28;

const SLOT_Y = 120;
const SLOT_H = 82;
const SLOT_GAP = 12;

const ORIGIN_Y = 246;
const ORIGIN_H = 36;
const ORIGIN_W = 186;

const SPARK_Y = 300;
const SPARK_H = 34;

function slotGeometry(capacity: number) {
  const w = Math.max(52, Math.min(84, (560 - (capacity - 1) * SLOT_GAP) / capacity));
  const rowW = capacity * w + (capacity - 1) * SLOT_GAP;
  const x0 = MID - rowW / 2;
  return {
    w,
    x: (i: number) => x0 + i * (w + SLOT_GAP),
    cx: (i: number) => x0 + i * (w + SLOT_GAP) + w / 2,
  };
}

/** The evidence each policy keeps, shown as the slot's badge. */
function badgeFor(
  slot: Slot,
  policy: Policy,
  slots: (Slot | null)[],
): { text: string; dim: boolean } {
  switch (policy) {
    case "lru": {
      const order = slots
        .filter((s): s is Slot => s !== null)
        .sort((a, b) => b.lastUsed - a.lastUsed);
      const rank = order.findIndex((s) => s.key === slot.key);
      return { text: rank === 0 ? "MRU" : rank === order.length - 1 ? "LRU" : `#${rank}`, dim: rank !== 0 && rank !== order.length - 1 };
    }
    case "lfu":
      return { text: `×${slot.freq}`, dim: false };
    case "fifo": {
      const order = slots
        .filter((s): s is Slot => s !== null)
        .sort((a, b) => a.insertedAt - b.insertedAt);
      const rank = order.findIndex((s) => s.key === slot.key);
      return { text: rank === 0 ? "OLDEST" : `+${rank}`, dim: rank !== 0 };
    }
    case "clock":
      return { text: slot.ref ? "ref 1" : "ref 0", dim: !slot.ref };
    case "random":
      return { text: "—", dim: true };
  }
}

export function CacheEvictionViz({ frame, player }: RendererProps<EvictionState>) {
  const t = useTranslations("viz.labels");
  const s = frame.state;
  const g = slotGeometry(s.capacity);
  const dur = Math.min(0.34, (player.frameMs / 1000) * 0.6);
  const ease = [0.2, 0.9, 0.15, 1] as const;
  const spring = { duration: dur, ease };

  const probe = s.probe;
  const kind = probe?.kind;
  const streamX = MID - CELL / 2 - Math.max(0, s.reqIndex) * PITCH;

  // where the request token sits for this frame
  const token = (() => {
    if (!probe) return null;
    if (kind === "hit" || kind === "insert") {
      return { x: g.cx(probe.slot ?? 0), y: SLOT_Y - 26 };
    }
    if (kind === "miss") return { x: MID, y: ORIGIN_Y - 26 };
    return { x: MID, y: TOKEN_Y };
  })();

  const tokenColor =
    kind === "hit"
      ? "var(--color-hit)"
      : kind === "miss"
        ? "var(--color-miss)"
        : "var(--accent)";

  return (
    <div className="px-1 pt-1">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={frame.caption.key}
      >
        <defs>
          <clipPath id="ce-stream-clip">
            <rect x={16} y={STREAM_Y - 2} width={W - 32} height={STREAM_H + 4} rx={4} />
          </clipPath>
          <linearGradient id="ce-stream-fade" x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.1" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.9" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="ce-stream-mask">
            <rect x={0} y={STREAM_Y - 2} width={W} height={STREAM_H + 4} fill="url(#ce-stream-fade)" />
          </mask>
        </defs>

        {/* ── the request stream, sliding under a fixed playhead ───────────── */}
        <text
          x={16}
          y={STREAM_Y - 4}
          className="font-mono"
          fontSize={8.5}
          letterSpacing={1.4}
          fill="var(--color-ink-faint)"
        >
          {t("upcoming").toUpperCase()}
        </text>
        <g clipPath="url(#ce-stream-clip)" mask="url(#ce-stream-mask)">
          <motion.g
            initial={{ x: streamX }}
            animate={{ x: streamX }}
            transition={spring}
          >
            {s.trace.map((k, i) => {
              const done = i < s.reqIndex;
              const now = i === s.reqIndex;
              return (
                <g key={i} transform={`translate(${i * PITCH}, ${STREAM_Y})`}>
                  <rect
                    width={CELL}
                    height={STREAM_H}
                    rx={4}
                    fill={now ? "var(--accent-soft)" : "var(--color-surface)"}
                    stroke={now ? "var(--accent)" : "var(--color-line)"}
                    strokeWidth={now ? 1.4 : 1}
                    opacity={done ? 0.4 : 1}
                  />
                  <text
                    x={CELL / 2}
                    y={STREAM_H / 2 + 4}
                    textAnchor="middle"
                    className="font-mono"
                    fontSize={12}
                    fill={now ? "var(--accent)" : done ? "var(--color-ink-faint)" : "var(--color-ink-dim)"}
                  >
                    {k}
                  </text>
                </g>
              );
            })}
          </motion.g>
        </g>
        {/* playhead notch */}
        <path
          d={`M${MID} ${STREAM_Y + STREAM_H + 3} l-4 6 h8 z`}
          fill="var(--accent)"
        />

        {/* ── the cache ────────────────────────────────────────────────────── */}
        <text
          x={16}
          y={CACHE_LABEL_Y}
          className="font-mono"
          fontSize={8.5}
          letterSpacing={1.4}
          fill="var(--color-ink-faint)"
        >
          {t("cache")} · {s.capacity} {t("slot").toUpperCase()}
        </text>

        {Array.from({ length: s.capacity }, (_, i) => {
          const slot = s.slots[i];
          const isHit = kind === "hit" && probe?.slot === i;
          const isNew = kind === "insert" && probe?.slot === i;
          const isEvicting = s.evicting?.slot === i;
          const isSweeping = s.sweep === i;

          const stroke = isEvicting
            ? "var(--color-miss)"
            : isHit
              ? "var(--color-hit)"
              : isNew || isSweeping
                ? "var(--accent)"
                : slot
                  ? "var(--color-line-bright)"
                  : "var(--color-line)";

          const badge = slot ? badgeFor(slot, s.policy, s.slots) : null;

          return (
            <g key={i} transform={`translate(${g.x(i)}, ${SLOT_Y})`}>
              <motion.rect
                width={g.w}
                height={SLOT_H}
                rx={7}
                fill={slot ? "var(--color-surface)" : "transparent"}
                stroke={stroke}
                initial={{ strokeWidth: 1 }}
                animate={{
                  strokeWidth:
                    isHit || isEvicting || isNew || isSweeping ? 1.8 : 1,
                }}
                transition={spring}
                strokeDasharray={slot ? undefined : "3 4"}
                className={isHit || isNew || isSweeping ? "glow" : undefined}
              />

              <AnimatePresence mode="popLayout" initial={false}>
                {slot ? (
                  <motion.text
                    key={slot.key}
                    x={g.w / 2}
                    y={SLOT_H / 2 + 3}
                    textAnchor="middle"
                    className="font-mono"
                    fontSize={22}
                    fill={
                      isEvicting
                        ? "var(--color-miss)"
                        : isHit
                          ? "var(--color-hit)"
                          : "var(--color-ink)"
                    }
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, y: SLOT_H / 2 + 34 }}
                    transition={spring}
                  >
                    {slot.key}
                  </motion.text>
                ) : (
                  <motion.text
                    key="empty"
                    x={g.w / 2}
                    y={SLOT_H / 2 + 3}
                    textAnchor="middle"
                    className="font-mono"
                    fontSize={9}
                    letterSpacing={1}
                    fill="var(--color-ink-faint)"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.7 }}
                    exit={{ opacity: 0 }}
                  >
                    {t("empty")}
                  </motion.text>
                )}
              </AnimatePresence>

              {/* slot index, always, so captions can name a slot */}
              <text
                x={5}
                y={11}
                className="font-mono"
                fontSize={8}
                fill="var(--color-ink-faint)"
              >
                {i}
              </text>

              {/* the policy's evidence */}
              {badge && (
                <text
                  x={g.w / 2}
                  y={SLOT_H - 9}
                  textAnchor="middle"
                  className="font-mono"
                  fontSize={8.5}
                  letterSpacing={0.6}
                  fill={badge.dim ? "var(--color-ink-faint)" : "var(--accent)"}
                  opacity={badge.dim ? 0.8 : 1}
                >
                  {badge.text}
                </text>
              )}
            </g>
          );
        })}

        {/* CLOCK's hand */}
        {s.policy === "clock" && (
          <motion.path
            initial={{ x: g.cx(s.sweep ?? s.hand) }}
            animate={{ x: g.cx(s.sweep ?? s.hand) }}
            transition={spring}
            d={`M0 ${SLOT_Y - 5} l-5 -8 h10 z`}
            fill={s.sweep !== null ? "var(--accent)" : "var(--color-ink-faint)"}
            className={s.sweep !== null ? "glow-strong" : undefined}
          />
        )}

        {/* ── origin ───────────────────────────────────────────────────────── */}
        <path
          d={`M${MID} ${SLOT_Y + SLOT_H + 6} V ${ORIGIN_Y - 6}`}
          stroke="var(--color-line)"
          strokeWidth={1}
          strokeDasharray="2 5"
        />
        <rect
          x={MID - ORIGIN_W / 2}
          y={ORIGIN_Y}
          width={ORIGIN_W}
          height={ORIGIN_H}
          rx={6}
          fill="var(--color-ground)"
          stroke={kind === "miss" ? "var(--color-miss)" : "var(--color-line)"}
          strokeWidth={kind === "miss" ? 1.6 : 1}
        />
        <text
          x={MID}
          y={ORIGIN_Y + 23}
          textAnchor="middle"
          className="font-mono"
          fontSize={10}
          letterSpacing={2}
          fill={kind === "miss" ? "var(--color-miss)" : "var(--color-ink-faint)"}
        >
          {t("origin")}
        </text>

        {/* ── the request token ────────────────────────────────────────────── */}
        <AnimatePresence>
          {token && probe && (
            <motion.g
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, x: token.x, y: token.y }}
              exit={{ opacity: 0 }}
              transition={spring}
            >
              <rect
                x={-TOKEN_W / 2}
                y={-TOKEN_H / 2}
                width={TOKEN_W}
                height={TOKEN_H}
                rx={14}
                fill="var(--color-raised)"
                stroke={tokenColor}
                strokeWidth={1.6}
                className="glow"
              />
              <text
                y={5}
                textAnchor="middle"
                className="font-mono"
                fontSize={14}
                fill={tokenColor}
              >
                {probe.key}
              </text>
              {(kind === "hit" || kind === "miss") && (
                <text
                  y={-TOKEN_H / 2 - 7}
                  textAnchor="middle"
                  className="font-mono"
                  fontSize={8.5}
                  letterSpacing={1.6}
                  fill={tokenColor}
                >
                  {kind === "hit" ? t("hit") : t("miss")}
                </text>
              )}
            </motion.g>
          )}
        </AnimatePresence>

        {/* ── outcome strip ────────────────────────────────────────────────── */}
        <text
          x={16}
          y={SPARK_Y - 5}
          className="font-mono"
          fontSize={8.5}
          letterSpacing={1.4}
          fill="var(--color-ink-faint)"
        >
          {t("recent").toUpperCase()}
        </text>
        {s.window.map((o, i) => {
          const bw = 8;
          const x = 16 + i * (bw + 2.4);
          const h = o ? SPARK_H : SPARK_H * 0.42;
          return (
            <rect
              key={i}
              x={x}
              y={SPARK_Y + (SPARK_H - h)}
              width={bw}
              height={h}
              rx={1.5}
              fill={o ? "var(--color-hit)" : "var(--color-miss)"}
              opacity={i === s.window.length - 1 ? 1 : 0.45}
            />
          );
        })}
      </svg>
    </div>
  );
}
