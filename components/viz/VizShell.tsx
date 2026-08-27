"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { SIMS, type SimId } from "@/lib/sim/registry";
import { defaultParams, type Frame, type Params } from "@/lib/sim/types";
import type { HighlightedCode } from "@/lib/viz/highlight";
import { prefersReducedMotion, usePlayer } from "@/lib/viz/usePlayer";
import { Caption } from "./Caption";
import { CodePanel } from "./CodePanel";
import { Knobs } from "./Knobs";
import { Metrics } from "./Metrics";
import { RENDERERS } from "./renderers";
import { Transport } from "./Transport";

/**
 * The chrome every visualization inherits: canvas beside code, metrics,
 * transport, knobs, caption. A new concept page writes a pure sim and a
 * renderer; none of this is re-implemented.
 */
export function VizShell({
  simId,
  highlighted,
  lock,
  hide = [],
  autoplay = true,
}: {
  simId: SimId;
  highlighted: Record<string, HighlightedCode>;
  /** parameters the page forces and the reader cannot change */
  lock?: Params;
  /** parameters hidden from the knob panel */
  hide?: string[];
  autoplay?: boolean;
}) {
  const t = useTranslations("viz");
  const sim = SIMS[simId];
  const Renderer = RENDERERS[simId];

  const base = useMemo(() => ({ ...defaultParams(sim), ...lock }), [sim, lock]);
  const [tweaks, setTweaks] = useState<Params>({});
  const params = useMemo(() => ({ ...base, ...tweaks, ...lock }), [base, tweaks, lock]);

  // a stable identity for "these are different parameters", so the sim reruns
  // exactly when it should and the player rewinds exactly when it should
  const key = useMemo(() => JSON.stringify(params), [params]);

  const frames = useMemo(
    () => sim.run(params) as Frame<never>[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, key],
  );

  const player = usePlayer(frames.length, key, { autoplay });
  const i = Math.min(player.index, frames.length - 1);
  const frame = frames[i];
  const prev = i > 0 ? frames[i - 1] : undefined;

  const variant = sim.codeVariant?.(params) ?? "default";
  const code = highlighted[variant] ?? Object.values(highlighted)[0];
  const active = useMemo(() => {
    const cl = frame?.codeLine;
    if (cl == null) return [];
    return Array.isArray(cl) ? cl : [cl];
  }, [frame]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const handlers: Record<string, () => void> = {
        ArrowRight: player.next,
        ArrowLeft: player.prev,
        " ": player.toggle,
        r: player.restart,
        R: player.restart,
        Home: () => player.seek(0),
        End: () => player.seek(frames.length - 1),
      };
      const h = handlers[e.key];
      if (!h) return;
      e.preventDefault();
      h();
    },
    [player, frames.length],
  );

  // Read after mount, never during render: the server has no media query,
  // so consulting one while rendering guarantees a hydration mismatch.
  const [reduced, setReduced] = useState(false);
  useEffect(() => setReduced(prefersReducedMotion()), []);

  if (!frame || !Renderer) return null;

  return (
    <figure
      ref={player.viewportRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={t(`${simId}.title`)}
      // figures are the point of the page, so they reach wider than the prose
      className="not-prose group my-9 overflow-hidden rounded-xl border border-line bg-ground shadow-[0_0_0_1px_rgba(0,0,0,0.4),0_18px_50px_-30px_rgba(0,0,0,0.9)] lg:-mx-10 xl:-mx-24"
    >
      <figcaption className="flex items-center gap-2 border-b border-line bg-surface/60 px-3 py-2">
        <span className="size-1.5 rounded-full bg-[var(--accent)] glow" />
        <span className="font-mono text-[11px] tracking-[0.1em] text-ink-dim uppercase">
          {t(`${simId}.title`)}
        </span>
      </figcaption>

      <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col border-b border-line lg:border-r lg:border-b-0">
          <div className="grid flex-1 items-center">
            <Renderer
              frame={frame}
              prev={prev}
              params={params}
              player={player}
            />
          </div>
          <Metrics specs={sim.metrics ?? []} values={frame.metrics} />
        </div>

        {code && (
          <div className="min-w-0 max-lg:max-h-[26rem] lg:max-h-[34rem]">
            <CodePanel code={code} active={active} label={t("panel.code")} />
          </div>
        )}
      </div>

      <Caption caption={frame.caption} />
      <Transport player={player} />
      <Knobs
        specs={sim.params}
        params={params}
        hide={[...hide, ...Object.keys(lock ?? {})]}
        onChange={(id, value) => setTweaks((p) => ({ ...p, [id]: value }))}
        onReset={() => setTweaks({})}
      />

      {reduced && (
        <p className="border-t border-line px-3 py-2 text-[11px] text-ink-faint">
          {t("transport.reducedMotion")}
        </p>
      )}
    </figure>
  );
}
