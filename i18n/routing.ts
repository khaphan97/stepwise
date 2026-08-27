import { defineRouting } from "next-intl/routing";

export const locales = ["en", "vi"] as const;
export type Locale = (typeof locales)[number];

export const localeNames: Record<Locale, string> = {
  en: "English",
  vi: "Tiếng Việt",
};

export const routing = defineRouting({
  locales,
  defaultLocale: "en",
  // keep /en explicit in the URL so both languages are equally indexable
  localePrefix: "always",
});
