import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TOPICS, isTopicId, type Level } from "@/content/registry";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const LEVELS: Level[] = ["basic", "core", "advanced"];

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    Object.values(TOPICS)
      .filter((t) => t.status === "live")
      .map((t) => ({ locale, topic: t.id })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; topic: string }>;
}): Promise<Metadata> {
  const { locale, topic } = await params;
  if (!isTopicId(topic)) return {};
  const t = await getTranslations({ locale, namespace: `topics.${topic}` });
  return { title: t("title"), description: t("blurb") };
}

export default async function TopicPage({
  params,
}: {
  params: Promise<{ locale: string; topic: string }>;
}) {
  const { locale, topic } = await params;
  if (!isTopicId(topic)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations();
  const concepts = TOPICS[topic].concepts;

  return (
    <div data-topic={topic} className="mx-auto max-w-4xl px-5">
      <header className="border-b border-line pt-16 pb-10">
        <p className="mb-4 font-mono text-[11px] tracking-[0.18em] text-[var(--accent)] uppercase">
          {t(`topics.${topic}.tagline`)}
        </p>
        <h1 className="text-[clamp(1.9rem,5vw,2.8rem)] leading-tight font-medium tracking-[-0.02em] text-ink">
          {t(`topics.${topic}.title`)}
        </h1>
        <p className="mt-5 max-w-2xl text-[16px] leading-[1.7] text-ink-dim">
          {t(`topics.${topic}.blurb`)}
        </p>
      </header>

      <div className="py-10">
        {LEVELS.map((level) => {
          const group = concepts.filter((c) => c.level === level);
          if (group.length === 0) return null;

          return (
            <section key={level} className="mb-11">
              <h2 className="mb-4 font-mono text-[10.5px] tracking-[0.2em] text-ink-faint uppercase">
                {t(`levels.${level}`)}
              </h2>

              <ol className="space-y-1">
                {group.map((c) => {
                  const n =
                    concepts.findIndex((x) => x.slug === c.slug) + 1;

                  const body = (
                    <>
                      <span className="numeric w-6 shrink-0 pt-0.5 text-[11px] text-ink-faint">
                        {String(n).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="text-[15.5px] font-medium text-ink">
                            {t(`concepts.${topic}.${c.slug}.title`)}
                          </span>
                          {!c.published && (
                            <span className="font-mono text-[9.5px] tracking-[0.12em] text-ink-faint uppercase">
                              {t("topicStatus.soon")}
                            </span>
                          )}
                        </span>
                        <span className="mt-1.5 block text-[13.5px] leading-relaxed text-ink-faint">
                          {t(`concepts.${topic}.${c.slug}.summary`)}
                        </span>
                      </span>
                      <span className="numeric shrink-0 pt-0.5 text-[11px] text-ink-faint">
                        {c.minutes}m
                      </span>
                    </>
                  );

                  return (
                    <li key={c.slug}>
                      {c.published ? (
                        <Link
                          href={`/${topic}/${c.slug}`}
                          className="flex gap-4 rounded-lg border border-transparent px-3 py-3 transition-colors hover:border-line hover:bg-surface/50"
                        >
                          {body}
                        </Link>
                      ) : (
                        <div className="flex gap-4 px-3 py-3 opacity-45">
                          {body}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}
