"use client";

import { useTranslations } from "next-intl";
import type { Params, ParamSpec } from "@/lib/sim/types";

/**
 * Knobs are generated from the sim's own ParamSpec list. A new sim gets its
 * controls, labels and translations for free; nobody hand-writes a slider.
 */
export function Knobs({
  specs,
  params,
  hide = [],
  onChange,
  onReset,
}: {
  specs: ParamSpec[];
  params: Params;
  hide?: string[];
  onChange: (id: string, value: number | string | boolean) => void;
  onReset: () => void;
}) {
  const t = useTranslations("viz");
  const shown = specs.filter((s) => !hide.includes(s.id));
  if (shown.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 border-t border-line px-3 py-3">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase">
          {t("panel.controls")}
        </span>
        <button
          type="button"
          onClick={onReset}
          className="ml-auto font-mono text-[10px] text-ink-faint underline decoration-dotted underline-offset-2 hover:text-ink-dim"
        >
          {t("panel.reset")}
        </button>
      </div>

      <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
        {shown.map((spec) => (
          <div key={spec.id} className="flex flex-col gap-1.5">
            <label
              htmlFor={`knob-${spec.id}`}
              className="flex items-baseline justify-between text-[11px] text-ink-dim"
            >
              <span>{t(`params.${spec.label}`)}</span>
              {spec.kind === "range" && (
                <span className="numeric text-[var(--accent)]">
                  {params[spec.id] as number}
                  {spec.unit ? ` ${spec.unit}` : ""}
                </span>
              )}
            </label>

            {spec.kind === "range" && (
              <input
                id={`knob-${spec.id}`}
                className="scrub"
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step ?? 1}
                value={params[spec.id] as number}
                onChange={(e) => onChange(spec.id, Number(e.target.value))}
              />
            )}

            {spec.kind === "select" && (
              <select
                id={`knob-${spec.id}`}
                value={params[spec.id] as string}
                onChange={(e) => onChange(spec.id, e.target.value)}
                className="rounded-md border border-line bg-raised px-2 py-1.5 font-mono text-[11.5px] text-ink hover:border-line-bright"
              >
                {spec.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(`options.${o.label}`)}
                  </option>
                ))}
              </select>
            )}

            {spec.kind === "toggle" && (
              <button
                id={`knob-${spec.id}`}
                type="button"
                role="switch"
                aria-checked={params[spec.id] as boolean}
                onClick={() => onChange(spec.id, !params[spec.id])}
                className={
                  "flex h-6 w-11 shrink-0 items-center rounded-full border px-0.5 transition-colors " +
                  (params[spec.id]
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-line bg-raised")
                }
              >
                <span
                  className={
                    "size-4 rounded-full transition-transform duration-200 " +
                    (params[spec.id]
                      ? "translate-x-5 bg-[var(--accent)]"
                      : "translate-x-0 bg-ink-faint")
                  }
                />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
