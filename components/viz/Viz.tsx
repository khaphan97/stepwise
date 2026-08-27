import { SIMS, isSimId, type SimId } from "@/lib/sim/registry";
import type { Params } from "@/lib/sim/types";
import { highlightSim } from "@/lib/viz/highlight";
import { VizShell } from "./VizShell";

/**
 * Server half of a figure: resolve the sim, syntax-highlight every code variant
 * at build time, hand the tokens to the client shell. Written so an MDX author
 * only ever types `<Viz id="cacheEviction" />`.
 */
export async function Viz({
  id,
  lock,
  hide,
  autoplay = true,
}: {
  id: string;
  lock?: Params;
  hide?: string[];
  autoplay?: boolean;
}) {
  if (!isSimId(id)) {
    if (process.env.NODE_ENV !== "production") {
      throw new Error(`<Viz id="${id}"> is not a registered sim`);
    }
    return null;
  }

  const highlighted = await highlightSim(SIMS[id]);

  return (
    <VizShell
      simId={id as SimId}
      highlighted={highlighted}
      lock={lock}
      hide={hide}
      autoplay={autoplay}
    />
  );
}
