import type { Frame, Params } from "@/lib/sim/types";
import type { Player } from "@/lib/viz/usePlayer";

/**
 * What a renderer gets. Note there is no `onSomething` — renderers are pure
 * views of one frame. Anything interactive belongs in a knob, so that the state
 * on screen is always reproducible from (params, index).
 */
export type RendererProps<S> = {
  frame: Frame<S>;
  /** the frame before this one, when a transition needs to know where it came from */
  prev?: Frame<S>;
  params: Params;
  player: Player;
};

/** Type-erased entry for the renderer registry. */
export type AnyRenderer = React.ComponentType<RendererProps<never>>;
