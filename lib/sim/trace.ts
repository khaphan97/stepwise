import { mulberry32, type Rng } from "./rng";

/**
 * Access patterns. Which one you feed a cache matters more than which eviction
 * policy you picked — that is the point of the "locality" concept page, and
 * every other cache sim reuses these generators so the comparison stays honest.
 */
export type PatternId = "zipf" | "uniform" | "sequential" | "loop" | "hotset" | "scan";

export type Trace = {
  keys: number[];
  /** distinct key space actually touched */
  universe: number;
};

export type TraceOpts = {
  pattern: PatternId;
  length: number;
  /** size of the key space to draw from */
  universe: number;
  seed?: number;
  /** loop/hotset: how many keys are in the working set */
  working?: number;
  /** zipf skew; 1.0 is classic Zipf, higher = more skewed */
  skew?: number;
};

/**
 * Zipf via inverse CDF over a precomputed table. Exact rather than the usual
 * rejection sampling, because we want the same draw for the same seed forever.
 */
function zipfSampler(n: number, skew: number, r: Rng): () => number {
  const weights = new Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) {
    const w = 1 / Math.pow(i + 1, skew);
    weights[i] = w;
    total += w;
  }
  const cdf = new Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += weights[i] / total;
    cdf[i] = acc;
  }
  return () => {
    const u = r();
    // binary search the CDF
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
}

export function makeTrace(o: TraceOpts): Trace {
  const { pattern, length, universe } = o;
  const r = mulberry32(o.seed ?? 1);
  const working = Math.max(1, Math.min(o.working ?? Math.ceil(universe / 4), universe));
  const keys: number[] = [];

  switch (pattern) {
    case "uniform":
      for (let i = 0; i < length; i++) keys.push(Math.floor(r() * universe));
      break;

    case "zipf": {
      const draw = zipfSampler(universe, o.skew ?? 1.1, r);
      for (let i = 0; i < length; i++) keys.push(draw());
      break;
    }

    case "sequential":
      // every key touched once, in order — the pathological case for LRU
      for (let i = 0; i < length; i++) keys.push(i % universe);
      break;

    case "loop":
      // repeats a fixed cycle; if the cycle is one bigger than the cache, LRU
      // scores exactly zero hits. Bélády's worst case.
      for (let i = 0; i < length; i++) keys.push(i % working);
      break;

    case "hotset": {
      // 80/20: most requests land in a small hot set, the rest scattered
      for (let i = 0; i < length; i++) {
        keys.push(
          r() < 0.8
            ? Math.floor(r() * working)
            : working + Math.floor(r() * Math.max(1, universe - working)),
        );
      }
      break;
    }

    case "scan": {
      // steady hot traffic, interrupted by a full table scan that evicts it all
      const scanStart = Math.floor(length * 0.4);
      const scanLen = Math.floor(length * 0.3);
      for (let i = 0; i < length; i++) {
        if (i >= scanStart && i < scanStart + scanLen) {
          keys.push(working + ((i - scanStart) % Math.max(1, universe - working)));
        } else {
          keys.push(Math.floor(r() * working));
        }
      }
      break;
    }
  }

  return { keys, universe };
}

export const PATTERN_OPTIONS = (
  ["zipf", "hotset", "uniform", "sequential", "loop", "scan"] satisfies PatternId[]
).map((p) => ({ value: p, label: `pattern.${p}` }));
