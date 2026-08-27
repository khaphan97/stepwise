import type { SimId } from "@/lib/sim/registry";

/**
 * The curriculum. Titles and summaries live in the message catalogs (they are
 * translated); this file holds only the structure, so ordering, levels and
 * publication state cannot drift between languages.
 *
 * Cache is aimed at web developers with no systems background: it starts at
 * where a request spends its time and stays in browser / CDN / Redis / origin
 * territory throughout. Concepts that only pay off inside an operating system
 * or a storage engine belong to the database topic, not here.
 */

export const TOPIC_IDS = ["cache", "database", "dsa", "security"] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export type Level = "basic" | "core" | "advanced";

export type Concept = {
  slug: string;
  level: Level;
  /** minutes to read and play with, honestly estimated */
  minutes: number;
  /** the primary figure on the page */
  viz?: SimId;
  /** false while the page is still being written — listed, not linked */
  published: boolean;
};

export type Topic = {
  id: TopicId;
  status: "live" | "soon";
  concepts: Concept[];
};

export const TOPICS: Record<TopicId, Topic> = {
  cache: {
    id: "cache",
    status: "live",
    concepts: [
      {
        slug: "why-cache",
        level: "basic",
        minutes: 5,
        viz: "cacheJourney",
        published: true,
      },
      {
        slug: "anatomy",
        level: "basic",
        minutes: 8,
        viz: "cacheEviction",
        published: true,
      },
      {
        slug: "strategies",
        level: "basic",
        minutes: 7,
        viz: "cacheStrategies",
        published: true,
      },
      { slug: "http-caching", level: "basic", minutes: 9, published: false },
      {
        slug: "eviction",
        level: "core",
        minutes: 12,
        viz: "cacheEviction",
        published: true,
      },
      { slug: "locality", level: "core", minutes: 10, published: false },
      { slug: "cdn-edge", level: "core", minutes: 11, published: false },
      { slug: "write-policies", level: "core", minutes: 10, published: false },
      { slug: "invalidation", level: "advanced", minutes: 12, published: false },
      {
        slug: "thundering-herd",
        level: "advanced",
        minutes: 14,
        viz: "cacheStampede",
        published: true,
      },
    ],
  },
  database: { id: "database", status: "soon", concepts: [] },
  dsa: { id: "dsa", status: "soon", concepts: [] },
  security: { id: "security", status: "soon", concepts: [] },
};

export const isTopicId = (x: string): x is TopicId =>
  (TOPIC_IDS as readonly string[]).includes(x);

export function getConcept(topic: TopicId, slug: string): Concept | undefined {
  return TOPICS[topic].concepts.find((c) => c.slug === slug);
}

/** Published neighbours, for the prev/next footer of a concept page. */
export function neighbours(topic: TopicId, slug: string) {
  const live = TOPICS[topic].concepts.filter((c) => c.published);
  const i = live.findIndex((c) => c.slug === slug);
  return {
    prev: i > 0 ? live[i - 1] : undefined,
    next: i >= 0 && i < live.length - 1 ? live[i + 1] : undefined,
  };
}

export function publishedConcepts(topic: TopicId) {
  return TOPICS[topic].concepts.filter((c) => c.published);
}
