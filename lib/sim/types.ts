/**
 * The engine contract.
 *
 * A visualization is a *pure* function from parameters to a complete list of
 * frames. Nothing here touches React, the DOM, or time. That buys us:
 *   - free, drift-proof scrubbing in both directions
 *   - a timeline we can draw before playback starts
 *   - unit tests without a browser
 *   - one animation serving both locales, because captions are i18n keys
 */

/** A caption is a reference into the message catalog, never literal prose. */
export type CaptionRef = {
  /** key under `viz.<simId>.caption.*` */
  key: string;
  vars?: Record<string, string | number>;
};

export type Frame<S> = {
  /** Full snapshot. The renderer is stateless — it draws exactly this. */
  state: S;
  caption: CaptionRef;
  /** 1-indexed line(s) of `Sim.code` to highlight at this frame. */
  codeLine?: number | number[];
  /** Raw values; formatting is decided by the matching MetricSpec. */
  metrics?: Record<string, number>;
  /**
   * Marks a frame as the start of a named act, so the timeline can show
   * segments ("warmup", "the stampede", "after single-flight").
   */
  act?: string;
};

export type MetricFormat =
  | "ratio"
  | "percent"
  | "int"
  | "ms"
  | "nanos"
  | "bytes"
  | "multiple";

export type MetricSpec = {
  id: string;
  /** i18n key under `viz.metrics.*` */
  label: string;
  format: MetricFormat;
  /** true when a *lower* value is the good outcome (colors the readout) */
  lowerIsBetter?: boolean;
};

export type ParamSpec =
  | {
      kind: "range";
      id: string;
      /** i18n key under `viz.params.*` */
      label: string;
      min: number;
      max: number;
      step?: number;
      default: number;
      unit?: string;
    }
  | {
      kind: "select";
      id: string;
      label: string;
      /** option labels are i18n keys under `viz.options.*` */
      options: { value: string; label: string }[];
      default: string;
    }
  | { kind: "toggle"; id: string; label: string; default: boolean };

export type Params = Record<string, number | string | boolean>;

export type SimCode = {
  lang: "ts" | "py" | "go" | "sql";
  /** Source shown in the panel. Line numbers in `codeLine` index into this. */
  src: string;
};

export type Sim<S> = {
  id: string;
  params: ParamSpec[];
  metrics?: MetricSpec[];
  /**
   * Code variants, keyed. A sim whose knobs change the algorithm (eviction
   * policy, write policy) ships one variant per algorithm; all of them are
   * syntax-highlighted at build time so the client bundle never carries a
   * highlighter. Use `"default"` when there is only one.
   */
  code?: Record<string, SimCode>;
  /** Which code variant the current params select. Defaults to `"default"`. */
  codeVariant?: (p: Params) => string;
  run: (p: Params) => Frame<S>[];
};

/** Typed readers so sims don't litter themselves with casts. */
export const num = (p: Params, id: string, fallback = 0): number =>
  typeof p[id] === "number" ? (p[id] as number) : fallback;

export const str = (p: Params, id: string, fallback = ""): string =>
  typeof p[id] === "string" ? (p[id] as string) : fallback;

export const bool = (p: Params, id: string, fallback = false): boolean =>
  typeof p[id] === "boolean" ? (p[id] as boolean) : fallback;

/** Collapse a sim's ParamSpec list into its default Params object. */
export function defaultParams(sim: Sim<unknown>): Params {
  const out: Params = {};
  for (const s of sim.params) out[s.id] = s.default;
  return out;
}
