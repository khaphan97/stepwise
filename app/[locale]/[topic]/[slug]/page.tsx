import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { mdxComponents } from "@/components/mdx/MdxComponents";
import { loadProse } from "@/content/load";
import {
  TOPICS,
  getConcept,
  isTopicId,
  neighbours,
  publishedConcepts,
} from "@/content/registry";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    Object.values(TOPICS).flatMap((t) =>
      publishedConcepts(t.id).map((c) => ({
        locale,
        topic: t.id,
        slug: c.slug,
      })),
    ),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; topic: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, topic, slug } = await params;
  if (!isTopicId(topic)) return {};
  const t = await getTranslations({ locale });
  const base = `concepts.${topic}.${slug}`;
  return {
    title: t(`${base}.title`),
    description: t(`${base}.summary`),
  };
}

export default async function ConceptPage({
  params,
}: {
  params: Promise<{ locale: string; topic: string; slug: string }>;
}) {
  const { locale, topic, slug } = await params;
  if (!isTopicId(topic)) notFound();

  const concept = getConcept(topic, slug);
  if (!concept || !concept.published) notFound();

  setRequestLocale(locale);

  const prose = await loadProse(topic, slug, locale as Locale);
  if (!prose) notFound();

  const t = await getTranslations();
  const { prev, next } = neighbours(topic, slug);
  const base = `concepts.${topic}.${slug}`;

  return (
    <article data-topic={topic} className="mx-auto max-w-4xl px-5">
      <header className="pt-14 pb-8">
        <div className="mb-5 flex items-center gap-3 font-mono text-[10.5px] tracking-[0.16em] uppercase">
          <Link href={`/${topic}`} className="text-ink-faint hover:text-ink-dim">
            {t(`topics.${topic}.title`)}
          </Link>
          <span className="text-line-bright">/</span>
          <span className="text-[var(--accent)]">
            {t(`levels.${concept.level}`)}
          </span>
          <span className="ml-auto text-ink-faint normal-case">
            {concept.minutes} min
          </span>
        </div>

        <h1 className="text-[clamp(1.8rem,4.6vw,2.5rem)] leading-[1.12] font-medium tracking-[-0.02em] text-ink">
          {t(`${base}.title`)}
        </h1>
        <p className="mt-5 max-w-2xl border-l-2 border-[var(--accent-line)] pl-4 text-[16px] leading-[1.7] text-ink-dim">
          {t(`${base}.summary`)}
        </p>
      </header>

      {prose.fellBackToEnglish && (
        <p className="mb-8 rounded-md border border-line bg-surface/60 px-4 py-2.5 font-mono text-[11.5px] text-ink-faint">
          This page has not been translated yet — showing the English version.
        </p>
      )}

      <div className="pb-14">
        <MDXRemote source={prose.source} components={mdxComponents} />
      </div>

      <nav className="grid gap-3 border-t border-line py-10 sm:grid-cols-2">
        {[
          { c: prev, dir: "prev" as const },
          { c: next, dir: "next" as const },
        ].map(({ c, dir }) =>
          c ? (
            <Link
              key={dir}
              href={`/${topic}/${c.slug}`}
              className={
                "rounded-lg border border-line px-4 py-3 transition-colors hover:border-[var(--accent-line)] hover:bg-surface/50 " +
                (dir === "next" ? "sm:col-start-2 sm:text-right" : "")
              }
            >
              <span className="font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase">
                {t(`nav.${dir}`)}
              </span>
              <span className="mt-1.5 block text-[14.5px] text-ink">
                {t(`concepts.${topic}.${c.slug}.title`)}
              </span>
            </Link>
          ) : null,
        )}
      </nav>
    </article>
  );
}
