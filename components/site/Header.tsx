import { getTranslations } from "next-intl/server";
import { TOPIC_IDS, TOPICS } from "@/content/registry";
import { Link } from "@/i18n/navigation";
import { LocaleSwitch } from "./LocaleSwitch";

export async function Header() {
  const t = await getTranslations();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-void/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
        <Link
          href="/"
          className="group flex items-baseline gap-2 font-mono text-[13px] tracking-tight"
        >
          <span className="text-ink">{t("site.name")}</span>
          <span className="hidden text-[11px] text-ink-faint sm:inline">
            {t("site.tagline")}
          </span>
        </Link>

        <nav className="ml-auto flex items-center gap-1" aria-label={t("nav.topics")}>
          {TOPIC_IDS.filter((id) => TOPICS[id].status === "live").map((id) => (
            <Link
              key={id}
              href={`/${id}`}
              data-topic={id}
              className="rounded-md px-2.5 py-1.5 text-[13px] text-ink-dim transition-colors hover:bg-surface hover:text-[var(--accent)]"
            >
              {t(`topics.${id}.title`)}
            </Link>
          ))}
        </nav>

        <LocaleSwitch />
      </div>
    </header>
  );
}
