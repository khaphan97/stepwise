"use client";

import { useEffect, useRef } from "react";
import type { HighlightedCode } from "@/lib/viz/highlight";

/**
 * The code panel is the other half of every animation: the line that produced
 * the current frame lights up. Tokens arrive pre-highlighted from the server,
 * so this component is just layout plus one scroll-into-view.
 */
export function CodePanel({
  code,
  active,
  label,
}: {
  code: HighlightedCode;
  active: number[];
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const first = active.length ? Math.min(...active) : 0;

  useEffect(() => {
    if (!first || !box.current) return;
    const row = box.current.querySelector<HTMLElement>(`[data-line="${first}"]`);
    if (!row) return;
    // scroll the panel, never the page
    const top = row.offsetTop - box.current.clientHeight / 2 + row.offsetHeight;
    box.current.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [first]);

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <span className="font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase">
          {label}
        </span>
        <span className="ml-auto font-mono text-[10px] text-ink-faint">
          {code.lang}
        </span>
      </div>

      <div
        ref={box}
        className="min-h-0 flex-1 overflow-auto py-2"
        aria-hidden="true"
      >
        <pre className="font-mono text-[12px] leading-[1.7]">
          {code.lines.map((line, i) => {
            const n = i + 1;
            const on = active.includes(n);
            return (
              <div
                key={n}
                data-line={n}
                className={
                  "grid grid-cols-[2.4rem_1fr] border-l-2 transition-colors duration-150 " +
                  (on
                    ? "border-l-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-l-transparent")
                }
              >
                <span
                  className={
                    "select-none pr-3 text-right tabular-nums " +
                    (on ? "text-[var(--accent)]" : "text-ink-faint/55")
                  }
                >
                  {n}
                </span>
                <code className="pr-4 whitespace-pre">
                  {line.length === 0
                    ? " "
                    : line.map((tok, j) => (
                        <span key={j} style={{ color: tok.c }}>
                          {tok.t}
                        </span>
                      ))}
                </code>
              </div>
            );
          })}
        </pre>
      </div>
    </div>
  );
}
