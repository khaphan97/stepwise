"use client";

import { useLocale, useTranslations } from "next-intl";
import type { MetricSpec } from "@/lib/sim/types";
import { formatMetric } from "@/lib/viz/format";

/**
 * Metric readouts. The first spec is the headline number and gets the accent —
 * every sim should lead with the one number the concept is actually about.
 */
export function Metrics({
  specs,
  values,
}: {
  specs: MetricSpec[];
  values: Record<string, number> | undefined;
}) {
  const t = useTranslations("viz.metrics");
  const locale = useLocale();
  if (!values || specs.length === 0) return null;

  return (
    <dl className="flex flex-wrap items-end gap-x-6 gap-y-2 border-t border-line px-3 py-2.5">
      {specs.map((spec, i) => {
        const raw = values[spec.id];
        return (
          <div key={spec.id} className="flex flex-col-reverse">
            <dt className="font-mono text-[10px] tracking-[0.1em] text-ink-faint lowercase">
              {t(spec.label)}
            </dt>
            <dd
              className={
                "numeric leading-none " +
                (i === 0
                  ? "text-[19px] text-[var(--accent)]"
                  : "text-[15px] text-ink-dim")
              }
            >
              {formatMetric(raw ?? 0, spec.format, locale)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
