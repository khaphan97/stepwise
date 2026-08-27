import type { ComponentProps, ReactNode } from "react";
import { Viz } from "@/components/viz/Viz";

/**
 * Prose styling is explicit rather than a typography plugin: these pages are
 * mostly figure and caption, and the vertical rhythm has to agree with the
 * figures rather than with a blog default.
 */

function Note({
  children,
  kind = "note",
}: {
  children: ReactNode;
  kind?: "note" | "gotcha" | "prod";
}) {
  const tone = {
    note: "border-l-[var(--accent)] bg-[var(--accent-soft)]",
    gotcha: "border-l-warn bg-warn/8",
    prod: "border-l-miss bg-miss/8",
  }[kind];

  const label = { note: "note", gotcha: "gotcha", prod: "in production" }[kind];

  return (
    <aside className={`my-6 rounded-r-md border-l-2 px-4 py-3 ${tone}`}>
      <p className="mb-1 font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase">
        {label}
      </p>
      <div className="text-[14.5px] leading-relaxed text-ink-dim [&>p]:my-0 [&>p+p]:mt-2">
        {children}
      </div>
    </aside>
  );
}

/** A short question the section then answers. Helps people scanning. */
function Q({ children }: { children: ReactNode }) {
  return (
    <p className="mt-8 mb-2 font-mono text-[13px] text-[var(--accent)]">
      {children}
    </p>
  );
}

export const mdxComponents = {
  Viz,
  Note,
  Q,

  h2: (p: ComponentProps<"h2">) => (
    <h2
      {...p}
      className="mt-14 mb-3 scroll-mt-20 text-[22px] font-medium tracking-tight text-ink"
    />
  ),
  h3: (p: ComponentProps<"h3">) => (
    <h3
      {...p}
      className="mt-9 mb-2 scroll-mt-20 text-[16.5px] font-medium text-ink"
    />
  ),
  p: (p: ComponentProps<"p">) => (
    <p {...p} className="my-4 text-[15.5px] leading-[1.72] text-ink-dim" />
  ),
  ul: (p: ComponentProps<"ul">) => (
    <ul
      {...p}
      className="my-4 list-none space-y-2 text-[15.5px] leading-[1.7] text-ink-dim"
    />
  ),
  ol: (p: ComponentProps<"ol">) => (
    <ol
      {...p}
      className="my-4 list-decimal space-y-2 pl-5 text-[15.5px] leading-[1.7] text-ink-dim"
    />
  ),
  li: (p: ComponentProps<"li">) => (
    <li
      {...p}
      className="relative pl-4 marker:text-ink-faint before:absolute before:top-[0.72em] before:left-0 before:h-px before:w-2 before:bg-line-bright [ol_&]:pl-0 [ol_&]:before:hidden"
    />
  ),
  strong: (p: ComponentProps<"strong">) => (
    <strong {...p} className="font-medium text-ink" />
  ),
  em: (p: ComponentProps<"em">) => <em {...p} className="text-ink italic" />,
  a: (p: ComponentProps<"a">) => (
    <a
      {...p}
      className="text-[var(--accent)] underline decoration-dotted underline-offset-2 hover:decoration-solid"
    />
  ),
  code: (p: ComponentProps<"code">) => (
    <code
      {...p}
      className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[13px] text-ink"
    />
  ),
  pre: (p: ComponentProps<"pre">) => (
    <pre
      {...p}
      className="my-6 overflow-x-auto rounded-lg border border-line bg-surface p-4 font-mono text-[13px] leading-relaxed text-ink-dim [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0"
    />
  ),
  blockquote: (p: ComponentProps<"blockquote">) => (
    <blockquote
      {...p}
      className="my-6 border-l-2 border-line-bright pl-4 text-[15.5px] text-ink-faint italic"
    />
  ),
  hr: () => <hr className="my-10 border-line" />,
  table: (p: ComponentProps<"table">) => (
    <div className="my-6 overflow-x-auto">
      <table {...p} className="w-full border-collapse text-[14px]" />
    </div>
  ),
  th: (p: ComponentProps<"th">) => (
    <th
      {...p}
      className="border-b border-line-bright px-3 py-2 text-left font-mono text-[11px] tracking-wide text-ink-faint uppercase"
    />
  ),
  td: (p: ComponentProps<"td">) => (
    <td {...p} className="border-b border-line px-3 py-2 text-ink-dim" />
  ),
};
