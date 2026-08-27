"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { locales, type Locale } from "@/i18n/routing";

const SHORT: Record<Locale, string> = { en: "EN", vi: "VI" };

/**
 * Switching language keeps you on the same concept — the pathname is
 * locale-agnostic here, so the reader does not get dumped back to the homepage
 * halfway through a page.
 */
export function LocaleSwitch() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("nav");

  return (
    <div
      className="flex items-center overflow-hidden rounded-md border border-line"
      role="group"
      aria-label={t("language")}
    >
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === locale}
          onClick={() => router.replace(pathname, { locale: l })}
          className={
            "px-2 py-1 font-mono text-[11px] transition-colors " +
            (l === locale
              ? "bg-surface text-ink"
              : "text-ink-faint hover:text-ink-dim")
          }
        >
          {SHORT[l]}
        </button>
      ))}
    </div>
  );
}
