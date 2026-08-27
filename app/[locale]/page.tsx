import { getTranslations, setRequestLocale } from "next-intl/server";
import { TOPIC_IDS, TOPICS, publishedConcepts } from "@/content/registry";
import { Link } from "@/i18n/navigation";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <div className="mx-auto max-w-6xl px-5">
      {/* ── hero ─────────────────────────────────────────────────────────── */}
      <section className="pt-20 pb-16 sm:pt-28">
        <p className="mb-5 font-mono text-[11px] tracking-[0.2em] text-ink-faint uppercase">
          {t("home.eyebrow")}
        </p>
        <h1 className="max-w-3xl text-[clamp(2.1rem,6vw,3.6rem)] leading-[1.05] font-medium tracking-[-0.02em] text-ink">
          {t("home.headline")}
        </h1>
        <p className="mt-6 max-w-2xl text-[16.5px] leading-[1.7] text-ink-dim">
          {t("home.sub")}
        </p>

        <Link
          href="/cache"
          data-topic="cache"
          className="group mt-9 inline-flex items-center gap-2 rounded-lg border border-[var(--accent-line)] bg-[var(--accent-soft)] px-4 py-2.5 text-[14px] text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] hover:brightness-125"
        >
          {t("home.startWith")}
          <span className="transition-transform group-hover:translate-x-0.5">→</span>
        </Link>
      </section>

      {/* ── topics ───────────────────────────────────────────────────────── */}
      <section className="border-t border-line py-14">
        <h2 className="mb-8 font-mono text-[11px] tracking-[0.2em] text-ink-faint uppercase">
          {t("home.topicsHeading")}
        </h2>

        <ul className="grid gap-3 sm:grid-cols-2">
          {TOPIC_IDS.map((id) => {
            const topic = TOPICS[id];
            const live = topic.status === "live";
            const count = publishedConcepts(id).length;
            const total = topic.concepts.length;

            const inner = (
              <>
                <div className="flex items-baseline gap-3">
                  <span className="size-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <h3 className="text-[17px] font-medium text-ink">
                    {t(`topics.${id}.title`)}
                  </h3>
                  <span className="ml-auto font-mono text-[10px] tracking-[0.1em] text-ink-faint uppercase">
                    {live
                      ? `${count}/${total}`
                      : t("topicStatus.soon")}
                  </span>
                </div>
                <p className="mt-2 pl-[0.9rem] font-mono text-[11.5px] text-[var(--accent)]/80">
                  {t(`topics.${id}.tagline`)}
                </p>
                <p className="mt-3 pl-[0.9rem] text-[14px] leading-relaxed text-ink-faint">
                  {t(`topics.${id}.blurb`)}
                </p>
              </>
            );

            return (
              <li key={id} data-topic={id}>
                {live ? (
                  <Link
                    href={`/${id}`}
                    className="block h-full rounded-xl border border-line bg-ground/60 p-5 transition-colors hover:border-[var(--accent-line)] hover:bg-surface/60"
                  >
                    {inner}
                  </Link>
                ) : (
                  <div className="h-full rounded-xl border border-dashed border-line p-5 opacity-55">
                    {inner}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── how these pages work ─────────────────────────────────────────── */}
      <section className="border-t border-line py-14">
        <h2 className="mb-8 font-mono text-[11px] tracking-[0.2em] text-ink-faint uppercase">
          {t("home.howHeading")}
        </h2>
        <ul className="grid gap-8 sm:grid-cols-3">
          {(["step", "code", "knobs"] as const).map((k, i) => (
            <li key={k}>
              <p className="numeric mb-3 text-[11px] text-ink-faint">
                0{i + 1}
              </p>
              <h3 className="mb-2 text-[15px] font-medium text-ink">
                {t(`home.how.${k}.title`)}
              </h3>
              <p className="text-[14px] leading-relaxed text-ink-faint">
                {t(`home.how.${k}.body`)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
