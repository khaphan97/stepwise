"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import type { StampedeState } from "@/lib/sim/cache/stampede";
import type { RendererProps } from "../types";

/* ── geometry ───────────────────────────────────────────────────────────── */

const W = 640;
const H = 384;

const READ_X = 20;
const READ_Y = 52;
const READ_COLS = 6;
const READ_PITCH = 17;

const BOX_Y = 66;
const BOX_H = 84;
const CACHE_X = 208;
const ORIGIN_X = 438;
const BOX_W = 176;

const CHART_X = 20;
const CHART_Y = 252;
const CHART_W = W - 40;
const CHART_H = 104;

const GREEN = "var(--color-hit)";
const AMBER = "var(--color-warn)";
const RED = "var(--color-miss)";

export function CacheStampedeViz({ frame, player }: RendererProps<StampedeState>) {
  const t = useTranslations("viz.labels");
  const tv = useTranslations("viz.cacheStampede.axis");
  const s = frame.state;
  const dur = Math.min(0.3, (player.frameMs / 1000) * 0.55);
  const spring = { duration: dur, ease: [0.2, 0.9, 0.15, 1] as const };

  const greens = s.servedThisTick;
  const reds = s.startedThisTick;
  const ambers = Math.max(0, s.arrivals - greens - reds);

  const remaining = s.cached ? Math.max(0, s.cached.expiresAt - s.tick) : 0;
  const ttlFrac = Math.min(1, remaining / Math.max(1, s.ttl));
  const expired = remaining === 0;

  const chartMax = Math.max(1, ...s.load, 1);
  const barW = Math.max(1.5, CHART_W / Math.max(1, s.duration) - 1.2);

  const dotColor = (i: number) =>
    i < greens ? GREEN : i < greens + reds ? RED : AMBER;

  const inFlightFill = s.inFlight.length ? RED : "var(--color-ink-faint)";
  const playheadX = CHART_X + s.tick * (CHART_W / Math.max(1, s.duration));

  return (
    <div className="px-1 pt-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img">
        {/* ── readers ──────────────────────────────────────────────────── */}
        <text
          x={READ_X}
          y={34}
          className="font-mono"
          fontSize={8.5}
          letterSpacing={1.4}
          fill="var(--color-ink-faint)"
        >
          {t("client").toUpperCase()} × {s.arrivals}
        </text>

        {Array.from({ length: s.arrivals }, (_, i) => {
          const col = i % READ_COLS;
          const row = Math.floor(i / READ_COLS);
          return (
            <motion.circle
              key={i}
              cx={READ_X + 6 + col * READ_PITCH}
              cy={READ_Y + 6 + row * READ_PITCH}
              r={4.6}
              initial={{ fill: dotColor(i) }}
              animate={{ fill: dotColor(i) }}
              transition={spring}
            />
          );
        })}

        {s.waitingNow > 0 && (
          <text
            x={READ_X}
            y={READ_Y + Math.ceil(s.arrivals / READ_COLS) * READ_PITCH + 20}
            className="font-mono"
            fontSize={10}
            fill={AMBER}
          >
            {s.waitingNow} {t("waiting") ?? "waiting"}
          </text>
        )}

        {/* readers -> cache */}
        <path
          d={`M${READ_X + READ_COLS * READ_PITCH + 4} ${BOX_Y + BOX_H / 2} H ${CACHE_X - 8}`}
          stroke="var(--color-line-bright)"
          strokeWidth={1}
        />

        {/* ── cache ────────────────────────────────────────────────────── */}
        <rect
          x={CACHE_X}
          y={BOX_Y}
          width={BOX_W}
          height={BOX_H}
          rx={8}
          fill="var(--color-surface)"
          stroke={expired ? RED : "var(--accent)"}
          strokeWidth={1.4}
          strokeDasharray={expired ? "4 4" : undefined}
          className={expired ? undefined : "glow"}
        />
        <text
          x={CACHE_X + 12}
          y={BOX_Y + 20}
          className="font-mono"
          fontSize={9}
          letterSpacing={1.6}
          fill="var(--color-ink-faint)"
        >
          {t("cache")}
        </text>
        <text
          x={CACHE_X + BOX_W / 2}
          y={BOX_Y + 48}
          textAnchor="middle"
          className="font-mono"
          fontSize={17}
          fill={expired ? RED : "var(--color-ink)"}
        >
          {expired ? "EXPIRED" : `TTL ${remaining}`}
        </text>

        {/* the TTL draining */}
        <rect
          x={CACHE_X + 12}
          y={BOX_Y + BOX_H - 18}
          width={BOX_W - 24}
          height={5}
          rx={3}
          fill="var(--color-line)"
        />
        <motion.rect
          x={CACHE_X + 12}
          y={BOX_Y + BOX_H - 18}
          height={5}
          rx={3}
          fill={ttlFrac < 0.3 ? AMBER : "var(--accent)"}
          initial={{ width: (BOX_W - 24) * ttlFrac }}
          animate={{ width: (BOX_W - 24) * ttlFrac }}
          transition={spring}
        />

        {/* cache -> origin */}
        <path
          d={`M${CACHE_X + BOX_W + 8} ${BOX_Y + BOX_H / 2} H ${ORIGIN_X - 8}`}
          stroke={s.inFlight.length ? RED : "var(--color-line)"}
          strokeWidth={s.inFlight.length ? 1.6 : 1}
          strokeDasharray="4 5"
        />

        {/* ── origin ───────────────────────────────────────────────────── */}
        <rect
          x={ORIGIN_X}
          y={BOX_Y}
          width={BOX_W}
          height={BOX_H}
          rx={8}
          fill="var(--color-ground)"
          stroke={s.inFlight.length ? RED : "var(--color-line)"}
          strokeWidth={s.inFlight.length ? 1.6 : 1}
        />
        <text
          x={ORIGIN_X + 12}
          y={BOX_Y + 20}
          className="font-mono"
          fontSize={9}
          letterSpacing={1.6}
          fill="var(--color-ink-faint)"
        >
          {t("origin")}
        </text>
        <motion.text
          x={ORIGIN_X + BOX_W / 2}
          y={BOX_Y + 50}
          textAnchor="middle"
          className="font-mono"
          fontSize={22}
          initial={{ fill: inFlightFill }}
          animate={{ fill: inFlightFill }}
          transition={spring}
        >
          {s.inFlight.length}
        </motion.text>
        <text
          x={ORIGIN_X + BOX_W / 2}
          y={BOX_Y + 66}
          textAnchor="middle"
          className="font-mono"
          fontSize={8}
          letterSpacing={1.2}
          fill="var(--color-ink-faint)"
        >
          {tv("inFlight")}
        </text>

        {/* ── origin load over time ────────────────────────────────────── */}
        <text
          x={CHART_X}
          y={CHART_Y - 8}
          className="font-mono"
          fontSize={8.5}
          letterSpacing={1.4}
          fill="var(--color-ink-faint)"
        >
          {tv("load", { peak: chartMax })}
        </text>
        <line
          x1={CHART_X}
          y1={CHART_Y + CHART_H}
          x2={CHART_X + CHART_W}
          y2={CHART_Y + CHART_H}
          stroke="var(--color-line-bright)"
          strokeWidth={1}
        />

        {s.load.map((v, i) => {
          const h = (v / chartMax) * (CHART_H - 6);
          const x = CHART_X + i * (CHART_W / Math.max(1, s.duration));
          const isNow = i === s.load.length - 1;
          return (
            <rect
              key={i}
              x={x}
              y={CHART_Y + CHART_H - h}
              width={barW}
              height={Math.max(v > 0 ? 1.5 : 0, h)}
              fill={v > 1 ? RED : v === 1 ? AMBER : "transparent"}
              opacity={isNow ? 1 : 0.62}
            />
          );
        })}

        {/* the tick playhead */}
        <motion.line
          y1={CHART_Y - 2}
          y2={CHART_Y + CHART_H}
          stroke="var(--accent)"
          strokeWidth={1}
          strokeDasharray="2 3"
          opacity={0.6}
          initial={{ x1: playheadX, x2: playheadX }}
          animate={{ x1: playheadX, x2: playheadX }}
          transition={spring}
        />
      </svg>
    </div>
  );
}
