import {
  createHighlighter,
  type BundledLanguage,
  type Highlighter,
} from "shiki";
import type { Sim, SimCode } from "@/lib/sim/types";

/**
 * Syntax highlighting happens on the server, at build time, and ships as plain
 * token arrays. Shiki is ~1MB of grammars; none of it belongs in a page whose
 * job is to animate a cache.
 */

export type Tok = { t: string; c: string };
export type HighlightedCode = { lang: SimCode["lang"]; lines: Tok[][] };

const GRAMMAR: Record<SimCode["lang"], BundledLanguage> = {
  ts: "typescript",
  py: "python",
  go: "go",
  sql: "sql",
};

const THEME = "vitesse-dark";

let highlighter: Promise<Highlighter> | null = null;

function getHighlighter(): Promise<Highlighter> {
  highlighter ??= createHighlighter({
    themes: [THEME],
    langs: Object.values(GRAMMAR),
  });
  return highlighter;
}

export async function highlightCode(code: SimCode): Promise<HighlightedCode> {
  const hl = await getHighlighter();
  const { tokens } = hl.codeToTokens(code.src, {
    lang: GRAMMAR[code.lang],
    theme: THEME,
  });

  return {
    lang: code.lang,
    lines: tokens.map((line) =>
      line.map((tok) => ({ t: tok.content, c: tok.color ?? "" })),
    ),
  };
}

/** Every variant of a sim, so the client can switch policy without a request. */
export async function highlightSim(
  sim: Sim<unknown>,
): Promise<Record<string, HighlightedCode>> {
  if (!sim.code) return {};
  const entries = await Promise.all(
    Object.entries(sim.code).map(
      async ([k, code]) => [k, await highlightCode(code)] as const,
    ),
  );
  return Object.fromEntries(entries);
}
