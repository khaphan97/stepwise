import type { SimCode } from "./types";

/**
 * Code snippets are authored as tagged lines rather than a template string.
 *
 * The alternative — hand-counting line numbers so `codeLine: 17` points at the
 * eviction branch — breaks silently the moment anyone adds a blank line. Here a
 * sim asks for `code.at("evict")` and cannot drift.
 */
export type CodeLine = [tag: string | null, text: string];

export type TaggedCode = SimCode & {
  /** 1-indexed line number of the first line carrying `tag`. */
  at: (tag: string) => number;
  /** every line carrying `tag`, for multi-line highlights */
  all: (tag: string) => number[];
  /** inclusive span from the first `from` line to the last `to` line */
  span: (from: string, to: string) => number[];
};

export function codeBlock(lang: SimCode["lang"], lines: CodeLine[]): TaggedCode {
  const index = new Map<string, number[]>();
  lines.forEach(([tag], i) => {
    if (!tag) return;
    const list = index.get(tag) ?? [];
    list.push(i + 1);
    index.set(tag, list);
  });

  const all = (tag: string): number[] => {
    const hit = index.get(tag);
    if (!hit) throw new Error(`codeBlock: no line tagged "${tag}"`);
    return hit;
  };

  return {
    lang,
    src: lines.map(([, text]) => text).join("\n"),
    at: (tag) => all(tag)[0],
    all,
    span: (from, to) => {
      const a = all(from)[0];
      const b = all(to)[all(to).length - 1];
      const out: number[] = [];
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i);
      return out;
    },
  };
}

/** Sugar: `l("tag", "  code here")`, and `b()` for a blank line. */
export const l = (tag: string | null, text: string): CodeLine => [tag, text];
export const b = (): CodeLine => [null, ""];
