"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import type { CaptionRef } from "@/lib/sim/types";

/**
 * One sentence saying what just happened. This is where the teaching actually
 * lives — the animation shows the *what*, the caption supplies the *why*.
 *
 * A var whose value starts with "@" is itself a message key (under `viz.options`)
 * rather than literal text, so a caption can name the current policy without
 * every sim shipping five near-identical strings per language.
 */
export function Caption({ caption }: { caption: CaptionRef }) {
  const t = useTranslations("viz");

  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(caption.vars ?? {})) {
    vars[k] =
      typeof v === "string" && v.startsWith("@")
        ? t(`options.${v.slice(1)}`)
        : (v as string | number);
  }

  const text = t(caption.key, vars);

  return (
    <div className="min-h-[3.9rem] border-t border-line px-3 py-2.5">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={text}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          transition={{ duration: 0.16, ease: [0.2, 0.9, 0.15, 1] }}
          className="text-[13.5px] leading-relaxed text-ink-dim"
        >
          {text}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
