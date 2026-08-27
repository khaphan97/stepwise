import { evictionSim } from "./cache/eviction";
import { journeySim } from "./cache/journey";
import { latencySim } from "./cache/latency";
import { stampedeSim } from "./cache/stampede";
import { strategiesSim } from "./cache/strategies";
import type { Sim } from "./types";

/**
 * Sims are pure TypeScript, so this registry is safe to import from a server
 * component (to pre-highlight code) and from a client component (to run the
 * thing) without duplicating anything.
 */
export const SIMS = {
  cacheJourney: journeySim,
  cacheLatency: latencySim,
  cacheStrategies: strategiesSim,
  cacheEviction: evictionSim,
  cacheStampede: stampedeSim,
} as const satisfies Record<string, Sim<unknown>>;

export type SimId = keyof typeof SIMS;

export const isSimId = (x: string): x is SimId => x in SIMS;
