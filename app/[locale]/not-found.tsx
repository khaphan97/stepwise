import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <div className="mx-auto max-w-2xl px-5 py-28">
      <h1 className="text-[28px] font-medium text-ink">{t("title")}</h1>
      <p className="mt-3 text-[15.5px] text-ink-dim">{t("body")}</p>
      <Link
        href="/"
        className="mt-8 inline-block font-mono text-[13px] text-[var(--accent)] underline decoration-dotted underline-offset-2"
      >
        {t("back")}
      </Link>
    </div>
  );
}
