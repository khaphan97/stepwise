import { codeBlock, l, b, type TaggedCode } from "../code";
import { bool, str, type Frame, type Params, type Sim } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   The path a request travels, and where you can cut it short.

   The point of this figure is not "caching is fast". It is that *where* you
   put the cache decides how much of the path disappears — and that the two
   fastest places to cache are also the two you can least easily take back.

   Hop costs are cumulative from the browser and match the latency ladder:
   25ms to a nearby edge, ~95ms more to cross to your origin, 1ms to Redis on
   the same network, 8ms for an indexed query.
   ═══════════════════════════════════════════════════════════════════════════ */

export type HopId = "browser" | "cdn" | "app" | "redis" | "db";

export type Hop = {
  id: HopId;
  /** cost of arriving here from the previous hop, in ms */
  ms: number;
};

export const HOPS: Hop[] = [
  { id: "browser", ms: 0 },
  { id: "cdn", ms: 25 },
  { id: "app", ms: 95 },
  { id: "redis", ms: 1 },
  { id: "db", ms: 8 },
];

const INDEX_OF: Record<string, number> = Object.fromEntries(
  HOPS.map((h, i) => [h.id, i]),
);

/** Where the answer is allowed to come from. */
export type CacheAt = "none" | "browser" | "cdn" | "redis";

/** Which hop serves the request, when the cache is warm. */
const SERVED_BY: Record<CacheAt, number> = {
  none: INDEX_OF.db,
  browser: INDEX_OF.browser,
  cdn: INDEX_OF.cdn,
  redis: INDEX_OF.redis,
};

const cumulativeMs = (upTo: number): number =>
  HOPS.slice(0, upTo + 1).reduce((acc, h) => acc + h.ms, 0);

export const FULL_TRIP_MS = cumulativeMs(HOPS.length - 1);

export type JourneyState = {
  cacheAt: CacheAt;
  warm: boolean;
  /** node the packet is resting at, if it is not in flight */
  at: number | null;
  /** packet in flight along the edge leaving `from`, in this direction */
  flight: { from: number; dir: "out" | "back" } | null;
  /** furthest node the request actually reached */
  reached: number;
  /** the node that answered, once that is known */
  servedBy: number | null;
  /** nodes beyond this index are never touched on this run */
  deadFrom: number | null;
  /** set at the hop where the lookup resolves */
  outcome: "hit" | "miss" | null;
  /** ms accrued so far on the outbound leg */
  elapsedMs: number;
  totalMs: number;
  savedPct: number;
  /** the standing line under the diagram */
  note: "cold" | "reach" | "tradeoff" | null;
};

const CODE: TaggedCode = codeBlock("ts", [
  l(null, "// One read, four places it could stop."),
  b(),
  l("fn", "async function get(key) {"),
  l("browser", "  const local = browserCache.get(key)"),
  l("browser", "  if (local) return local        // 0 ms"),
  b(),
  l("cdn", "  const edge = await cdn.get(key)"),
  l("cdn", "  if (edge) return edge          // 25 ms"),
  b(),
  l("redis", "  const hot = await redis.get(key)"),
  l("redis", "  if (hot) return hot            // 121 ms"),
  b(),
  l("db", "  const row = await db.query(key)"),
  l("fill", "  await redis.set(key, row, { ex: 60 })"),
  l("db", "  return row                     // 129 ms"),
  l("fn", "}"),
]);

const CODE_AT: Record<HopId, number[]> = {
  browser: CODE.all("browser"),
  cdn: CODE.all("cdn"),
  app: CODE.all("fn"),
  redis: CODE.all("redis"),
  db: CODE.all("db"),
};

const cap = (key: string, vars?: Record<string, string | number>) => ({
  key: `cacheJourney.caption.${key}`,
  vars,
});

export const journeySim: Sim<JourneyState> = {
  id: "cacheJourney",

  params: [
    {
      kind: "select",
      id: "cacheAt",
      label: "cacheAt",
      default: "cdn",
      options: [
        { value: "none", label: "cacheAt.none" },
        { value: "browser", label: "cacheAt.browser" },
        { value: "cdn", label: "cacheAt.cdn" },
        { value: "redis", label: "cacheAt.redis" },
      ],
    },
    { kind: "toggle", id: "warm", label: "warm", default: true },
  ],

  metrics: [
    { id: "total", label: "roundTrip", format: "ms", lowerIsBetter: true },
    { id: "saved", label: "saved", format: "percent" },
    { id: "hops", label: "hops", format: "int", lowerIsBetter: true },
  ],

  code: { default: { lang: CODE.lang, src: CODE.src } },

  run(p: Params): Frame<JourneyState>[] {
    const cacheAt = str(p, "cacheAt", "cdn") as CacheAt;
    const warm = bool(p, "warm", true);

    // A cold cache is a cache that is not there yet: the request goes all the
    // way regardless of where you put it.
    const serving = warm ? SERVED_BY[cacheAt] : INDEX_OF.db;
    const totalMs = cumulativeMs(serving);
    const savedPct = 1 - totalMs / FULL_TRIP_MS;

    const st: JourneyState = {
      cacheAt,
      warm,
      at: null,
      flight: null,
      reached: 0,
      servedBy: null,
      deadFrom: null,
      outcome: null,
      elapsedMs: 0,
      totalMs,
      savedPct,
      note: null,
    };

    const frames: Frame<JourneyState>[] = [];

    const snap = (
      caption: Frame<JourneyState>["caption"],
      codeLine?: number | number[],
      act?: string,
    ) => {
      frames.push({
        state: { ...st, flight: st.flight && { ...st.flight } },
        caption,
        codeLine,
        metrics: {
          total: totalMs,
          saved: savedPct,
          hops: serving,
        },
        act,
      });
    };

    // ── the whole path, before anything moves ───────────────────────────────
    snap(cap("intro"), CODE.all("fn"), "path");

    // ── outbound: hop until something answers ───────────────────────────────
    st.at = 0;
    st.reached = 0;
    snap(cap("start"), CODE_AT.browser, "out");

    for (let i = 0; i <= serving; i++) {
      const hop = HOPS[i];

      if (i > 0) {
        st.at = null;
        st.flight = { from: i - 1, dir: "out" };
        snap(cap("hopTo", { hop: `@hop.${hop.id}`, ms: hop.ms }), CODE_AT[hop.id]);

        st.flight = null;
        st.at = i;
        st.reached = i;
        st.elapsedMs = cumulativeMs(i);
      }

      const answers = i === serving;
      st.outcome = answers ? (i === INDEX_OF.db ? "miss" : "hit") : "miss";
      st.servedBy = answers ? i : null;

      snap(
        answers
          ? cap(i === INDEX_OF.db ? "reachedOrigin" : "hit", {
              hop: `@hop.${hop.id}`,
              ms: cumulativeMs(i),
            })
          : cap("miss", { hop: `@hop.${hop.id}` }),
        CODE_AT[hop.id],
      );
    }

    // everything past the answering node was never touched
    if (serving < HOPS.length - 1) {
      st.deadFrom = serving;
      st.note = "reach";
      snap(cap("neverTouched", { count: HOPS.length - 1 - serving }), CODE_AT[HOPS[serving].id]);
    }

    // ── a cold cache fills on the way back ──────────────────────────────────
    if (!warm && cacheAt !== "none") {
      st.note = "cold";
      snap(cap("fill", { where: `@hop.${cacheAt}` }), CODE.all("fill"), "fill");
    }

    // ── inbound: the answer walks home ──────────────────────────────────────
    for (let i = serving; i > 0; i--) {
      st.at = null;
      st.flight = { from: i - 1, dir: "back" };
      snap(cap("back"), CODE_AT[HOPS[i].id], i === serving ? "back" : undefined);
    }

    st.flight = null;
    st.at = 0;
    st.note = "tradeoff";

    // ── the honest closing note, one per choice ─────────────────────────────
    const closing = !warm
      ? cap("closeCold", { ms: totalMs })
      : cap(`close.${cacheAt}`, {
          ms: totalMs,
          saved: Math.round(savedPct * 100),
        });

    snap(closing, CODE.all("fn"), "verdict");

    return frames;
  },
};
