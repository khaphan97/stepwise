import type { MetricFormat } from "@/lib/sim/types";

/**
 * Metric formatting lives outside the sims: a sim reports a raw number and the
 * spec says how to read it. Locale-aware, but forced to Latin digits so a
 * dashboard of numbers stays visually aligned in both languages.
 */
export function formatMetric(
  value: number,
  format: MetricFormat,
  locale = "en",
): string {
  if (!Number.isFinite(value)) return "—";

  switch (format) {
    case "percent":
      return `${(value * 100).toFixed(value >= 0.995 || value === 0 ? 0 : 1)}%`;
    case "ratio":
      return value.toFixed(2);
    case "int":
      return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
        value,
      );
    case "ms":
      if (value < 1) return `${(value * 1000).toFixed(0)}µs`;
      if (value < 1000) return `${value.toFixed(value < 10 ? 1 : 0)}ms`;
      return `${(value / 1000).toFixed(2)}s`;
    case "nanos":
      return realTime(value);
    case "multiple": {
      if (value >= 1000)
        return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)}×`;
      return `${value.toFixed(value < 10 ? 1 : 0)}×`;
    }
    case "bytes": {
      const units = ["B", "KB", "MB", "GB"];
      let v = value;
      let u = 0;
      while (v >= 1024 && u < units.length - 1) {
        v /= 1024;
        u++;
      }
      return `${v.toFixed(v < 10 && u > 0 ? 1 : 0)}${units[u]}`;
    }
  }
}

/**
 * Latency at human scale: 1ms becomes 1s. Used by the latency ladder.
 *
 * Web work is measured in milliseconds, so that is the unit worth stretching.
 * A Redis lookup becomes a second and a slow third-party call becomes a quarter
 * of an hour, which is roughly how they feel to whoever is waiting.
 */
export function humanScaleTime(nanos: number): string {
  const seconds = nanos / 1e6; // 1ms : 1s
  if (seconds < 60) return `${trim(seconds)} s`;
  if (seconds < 3600) return `${trim(seconds / 60)} min`;
  if (seconds < 86400) return `${trim(seconds / 3600)} hours`;
  if (seconds < 86400 * 365) return `${trim(seconds / 86400)} days`;
  return `${trim(seconds / (86400 * 365))} years`;
}

export function realTime(nanos: number): string {
  if (nanos < 1000) return `${trim(nanos)} ns`;
  if (nanos < 1e6) return `${trim(nanos / 1000)} µs`;
  if (nanos < 1e9) return `${trim(nanos / 1e6)} ms`;
  return `${trim(nanos / 1e9)} s`;
}

function trim(n: number): string {
  if (n >= 100) return n.toFixed(0);
  if (n >= 10) return n.toFixed(n % 1 === 0 ? 0 : 1);
  return n.toFixed(n % 1 === 0 ? 0 : n < 1 ? 2 : 1);
}
