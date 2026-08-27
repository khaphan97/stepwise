import type { SimId } from "@/lib/sim/registry";
import { CacheEvictionViz } from "./CacheEviction";
import { CacheLatencyViz } from "./CacheLatency";
import { CacheStampedeViz } from "./CacheStampede";
import type { AnyRenderer } from "../types";

/**
 * simId -> renderer. Statically imported on purpose: these figures *are* the
 * page content, so they should server-render with the first frame already
 * painted rather than pop in after a dynamic chunk lands.
 */
export const RENDERERS: Record<SimId, AnyRenderer> = {
  cacheLatency: CacheLatencyViz as AnyRenderer,
  cacheEviction: CacheEvictionViz as AnyRenderer,
  cacheStampede: CacheStampedeViz as AnyRenderer,
};
