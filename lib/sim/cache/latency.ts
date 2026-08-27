import { codeBlock, l, b, type TaggedCode } from "../code";
import { bool, str, type Frame, type Params, type Sim } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   How far the answer has to travel, at human scale.

   Web work is measured in milliseconds, and nobody has intuition for a
   millisecond either. Scale 1ms up to 1s and the ladder turns into things a
   person can picture: a blink, a coffee, a lunch break. Suddenly "we call that
   API on every render" sounds as bad as it actually is.

   Figures are honest orders of magnitude for a normal web stack, not bests. A
   Redis GET on the same network really is about a millisecond; a third-party
   API really can take most of a second. They are meant to be right within a
   factor of two, which is all any of these decisions need.
   ═══════════════════════════════════════════════════════════════════════════ */

export type TierId =
  | "browser"
  | "memory"
  | "redis"
  | "db"
  | "edge"
  | "origin"
  | "overseas"
  | "thirdparty";

export type Tier = {
  id: TierId;
  nanos: number;
};

export const TIERS: Tier[] = [
  { id: "browser", nanos: 50_000 }, //     0.05 ms
  { id: "memory", nanos: 100_000 }, //     0.1 ms
  { id: "redis", nanos: 1_000_000 }, //    1 ms
  { id: "db", nanos: 8_000_000 }, //       8 ms
  { id: "edge", nanos: 25_000_000 }, //   25 ms
  { id: "origin", nanos: 120_000_000 }, // 120 ms
  { id: "overseas", nanos: 350_000_000 }, // 350 ms
  { id: "thirdparty", nanos: 900_000_000 }, // 900 ms
];

export type LatencyState = {
  /** the tier this frame is talking about, if any */
  focus: TierId | null;
  /** tiers unveiled so far — the ladder draws itself as you step */
  revealed: TierId[];
  humanScale: boolean;
  cacheTier: TierId;
  originTier: TierId;
  /** set during the closing comparison */
  compare: {
    cacheNanos: number;
    originNanos: number;
    speedup: number;
    hitRatio: number;
    effective: number;
  } | null;
};

const CODE: TaggedCode = codeBlock("ts", [
  l(null, "// What a cache actually buys you, in one line."),
  b(),
  l("consts", "const hit  = 1     // ms — Redis, same region"),
  l("consts", "const miss = 900   // ms — a third-party API"),
  b(),
  l("formula", "const avg = (h) => hit + (1 - h) * miss"),
  b(),
  l("h0", "avg(0.00)   // 901 ms   no cache at all"),
  l("h50", "avg(0.50)   // 451 ms   half of them cached"),
  l("h95", "avg(0.95)   //  46 ms   a good cache"),
  l("h99", "avg(0.99)   //  10 ms   an excellent one"),
  b(),
  l("lesson", "// The gap between the two numbers is the"),
  l("lesson", "// whole prize. No gap, no reason to cache."),
]);

const cap = (key: string, vars?: Record<string, string | number>) => ({
  key: `cacheLatency.caption.${key}`,
  vars,
});

const tierOptions = TIERS.map((t) => ({ value: t.id, label: `tier.${t.id}` }));

export const latencySim: Sim<LatencyState> = {
  id: "cacheLatency",

  params: [
    { kind: "toggle", id: "humanScale", label: "humanScale", default: true },
    {
      kind: "select",
      id: "cacheTier",
      label: "cacheTier",
      default: "redis",
      options: tierOptions,
    },
    {
      kind: "select",
      id: "originTier",
      label: "originTier",
      default: "thirdparty",
      options: tierOptions,
    },
  ],

  metrics: [
    { id: "speedup", label: "speedup", format: "multiple" },
    { id: "hit", label: "cacheHit", format: "nanos", lowerIsBetter: true },
    { id: "miss", label: "cacheMiss", format: "nanos", lowerIsBetter: true },
  ],

  code: { default: { lang: CODE.lang, src: CODE.src } },

  run(p: Params): Frame<LatencyState>[] {
    const humanScale = bool(p, "humanScale", true);
    const cacheTier = str(p, "cacheTier", "redis") as TierId;
    const originTier = str(p, "originTier", "thirdparty") as TierId;

    const nanosOf = (id: TierId) => TIERS.find((t) => t.id === id)?.nanos ?? 1;

    const cacheNanos = nanosOf(cacheTier);
    const originNanos = nanosOf(originTier);
    const speedup = originNanos / cacheNanos;

    const st: LatencyState = {
      focus: null,
      revealed: [],
      humanScale,
      cacheTier,
      originTier,
      compare: null,
    };

    const frames: Frame<LatencyState>[] = [];

    const snap = (
      caption: Frame<LatencyState>["caption"],
      codeLine?: number | number[],
    ) => {
      frames.push({
        state: {
          ...st,
          revealed: st.revealed.slice(),
          compare: st.compare && { ...st.compare },
        },
        caption,
        codeLine,
        metrics: {
          speedup,
          hit: cacheNanos,
          miss: originNanos,
        },
      });
    };

    snap(cap("intro"));

    // walk down the ladder, one rung per frame
    for (const tier of TIERS) {
      st.revealed.push(tier.id);
      st.focus = tier.id;
      snap(cap(`tier.${tier.id}`));
    }

    // then the point of the whole exercise
    st.focus = null;
    st.compare = {
      cacheNanos,
      originNanos,
      speedup,
      hitRatio: 0,
      effective: originNanos,
    };
    snap(
      cap("compareIntro", { speedup: Math.round(speedup) }),
      CODE.all("consts"),
    );

    for (const h of [0, 0.5, 0.95, 0.99]) {
      st.compare = {
        cacheNanos,
        originNanos,
        speedup,
        hitRatio: h,
        effective: cacheNanos + (1 - h) * originNanos,
      };
      const line =
        h === 0
          ? CODE.at("h0")
          : h === 0.5
            ? CODE.at("h50")
            : h === 0.95
              ? CODE.at("h95")
              : CODE.at("h99");
      snap(
        cap("effective", {
          percent: Math.round(h * 100),
          saved: Math.round(
            (1 - (cacheNanos + (1 - h) * originNanos) / originNanos) * 100,
          ),
        }),
        line,
      );
    }

    // the honest closing note: caching something already fast is pointless
    const sameBand = speedup < 10;
    snap(
      sameBand
        ? cap("sameBand", { speedup: Math.round(speedup * 10) / 10 })
        : cap("closing", { speedup: Math.round(speedup) }),
      CODE.all("lesson"),
    );

    return frames;
  },
};
