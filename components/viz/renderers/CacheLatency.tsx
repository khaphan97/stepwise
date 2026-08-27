"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { TIERS, type LatencyState } from "@/lib/sim/cache/latency";
import { humanScaleTime, realTime } from "@/lib/viz/format";
import type { RendererProps } from "../types";

const W = 640;
const ROW_Y0 = 46;
const PITCH = 33;
const BAR_H = 15;
const LABEL_X = 16;
const BAR_X = 186;
const BAR_MAX = 272;
const TEXT_X = BAR_X + BAR_MAX + 12;

const H = ROW_Y0 + TIERS.length * PITCH + 78;

/**
 * Log axis, because the ladder spans four orders of magnitude. Derived from
 * TIERS rather than hardcoded, so retiering the sim cannot silently squash the
 * bars. The floor keeps the fastest rung visible; the ceiling catches the
 * effective-latency bar, which can land just past the slowest tier.
 */
const AXIS_MIN = Math.log10(Math.min(...TIERS.map((t) => t.nanos)));
const AXIS_MAX = Math.log10(Math.max(...TIERS.map((t) => t.nanos)));
const barWidth = (nanos: number) => {
  const frac = (Math.log10(nanos) - AXIS_MIN) / (AXIS_MAX - AXIS_MIN);
  return Math.min(BAR_MAX, Math.max(6, frac * BAR_MAX));
};

export function CacheLatencyViz({ frame, player }: RendererProps<LatencyState>) {
  const t = useTranslations("viz");
  const s = frame.state;
  const dur = Math.min(0.34, (player.frameMs / 1000) * 0.6);
  const spring = { duration: dur, ease: [0.2, 0.9, 0.15, 1] as const };

  const compareY = ROW_Y0 + TIERS.length * PITCH + 26;

  return (
    <div className="px-1 pt-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img">
        <text
          x={LABEL_X}
          y={22}
          className="font-mono"
          fontSize={8.5}
          letterSpacing={1.4}
          fill="var(--color-ink-faint)"
        >
          {s.humanScale
            ? t("cacheLatency.axis.human")
            : t("cacheLatency.axis.real")}
        </text>

        {TIERS.map((tier, i) => {
          const y = ROW_Y0 + i * PITCH;
          const shown = s.revealed.includes(tier.id);
          const focused = s.focus === tier.id;
          const isCache = s.cacheTier === tier.id;
          const isOrigin = s.originTier === tier.id;

          const fill = isCache
            ? "var(--accent)"
            : isOrigin
              ? "var(--color-miss)"
              : focused
                ? "var(--color-ink-dim)"
                : "var(--color-line-bright)";

          return (
            <motion.g
              key={tier.id}
              initial={{ opacity: shown ? 1 : 0.12 }}
              animate={{ opacity: shown ? 1 : 0.12 }}
              transition={spring}
            >
              <text
                x={LABEL_X}
                y={y + BAR_H - 2}
                className="font-mono"
                fontSize={11}
                fill={focused ? "var(--color-ink)" : "var(--color-ink-dim)"}
              >
                {t(`options.tier.${tier.id}`)}
              </text>

              <rect
                x={BAR_X}
                y={y}
                width={BAR_MAX}
                height={BAR_H}
                rx={3}
                fill="var(--color-surface)"
              />
              <motion.rect
                x={BAR_X}
                y={y}
                height={BAR_H}
                rx={3}
                fill={fill}
                className={focused ? "glow" : undefined}
                initial={{ width: shown ? barWidth(tier.nanos) : 0 }}
                animate={{ width: shown ? barWidth(tier.nanos) : 0 }}
                transition={spring}
              />

              <text
                x={TEXT_X}
                y={y + BAR_H - 3}
                className="font-mono"
                fontSize={11}
                fill={focused ? "var(--accent)" : "var(--color-ink-faint)"}
              >
                {s.humanScale ? humanScaleTime(tier.nanos) : realTime(tier.nanos)}
              </text>

              {(isCache || isOrigin) && (
                <text
                  x={W - 14}
                  y={y + BAR_H - 3}
                  textAnchor="end"
                  className="font-mono"
                  fontSize={7.5}
                  letterSpacing={1}
                  fill={isCache ? "var(--accent)" : "var(--color-miss)"}
                >
                  {isCache ? t("labels.cache") : t("labels.origin")}
                </text>
              )}
            </motion.g>
          );
        })}

        {/* ── the comparison: effective latency as the hit ratio rises ─── */}
        {s.compare && (
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={spring}
          >
            <line
              x1={LABEL_X}
              y1={compareY - 18}
              x2={W - 16}
              y2={compareY - 18}
              stroke="var(--color-line)"
            />
            <text
              x={LABEL_X}
              y={compareY - 4}
              className="font-mono"
              fontSize={8.5}
              letterSpacing={1.4}
              fill="var(--color-ink-faint)"
            >
              {t("cacheLatency.axis.effective", {
                percent: Math.round(s.compare.hitRatio * 100),
              })}
            </text>

            <rect
              x={BAR_X}
              y={compareY + 6}
              width={BAR_MAX}
              height={BAR_H + 3}
              rx={3}
              fill="var(--color-surface)"
            />
            <motion.rect
              x={BAR_X}
              y={compareY + 6}
              height={BAR_H + 3}
              rx={3}
              fill="var(--color-hit)"
              className="glow"
              initial={{ width: barWidth(s.compare.effective) }}
              animate={{ width: barWidth(s.compare.effective) }}
              transition={spring}
            />
            <text
              x={TEXT_X}
              y={compareY + BAR_H + 3}
              className="font-mono"
              fontSize={11.5}
              fill="var(--color-hit)"
            >
              {s.humanScale
                ? humanScaleTime(s.compare.effective)
                : realTime(s.compare.effective)}
            </text>
          </motion.g>
        )}
      </svg>
    </div>
  );
}
