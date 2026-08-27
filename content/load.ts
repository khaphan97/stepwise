import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Locale } from "@/i18n/routing";
import type { TopicId } from "./registry";

/**
 * Prose lives at content/<topic>/<slug>/<locale>.mdx.
 *
 * If a translation has not been written yet we fall back to English rather than
 * showing an empty page — a reader would rather have the concept in the wrong
 * language than not at all.
 */
export async function loadProse(
  topic: TopicId,
  slug: string,
  locale: Locale,
): Promise<{ source: string; fellBackToEnglish: boolean } | null> {
  const dir = path.join(process.cwd(), "content", topic, slug);

  const attempt = async (loc: string) => {
    try {
      return await readFile(path.join(dir, `${loc}.mdx`), "utf8");
    } catch {
      return null;
    }
  };

  const wanted = await attempt(locale);
  if (wanted) return { source: wanted, fellBackToEnglish: false };

  if (locale !== "en") {
    const english = await attempt("en");
    if (english) return { source: english, fellBackToEnglish: true };
  }

  return null;
}
