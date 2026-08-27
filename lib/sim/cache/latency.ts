import { codeBlock, l, b, type TaggedCode } from "../code";
import { bool, str, type Frame, type Params, type Sim } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   The latency pyramid, at human scale.

   Nobody has intuition for a nanosecond, which is why "memory is fast and the
   network is slow" stays a slogan instead of becoming a design instinct. Scale
   1ns up to 1s and the numbers turn into things a person can picture: a
   heartbeat, a coffee break, a holiday.

   Figures are the widely-cited orders of magnitude (Jeff Dean's latency
   numbers, updated for NVMe). They are meant to be right to within a factor of
   two, which is all any of these decisions need.
   ═══════════════════════════════════════════════════════════════════════════ */

export type TierId =
  | "l1"
  | "l2"
  | "ram"
  | "ssd"
  | "dc"
  | "hdd"
  | "continent";

export type Tier = {
  id: TierId;
  nanos: number;
};

export const TIERS: Tier[] = [
  { id: "l1", nanos: 1 },
  { id: "l2", nanos: 4 },
  { id: "ram", nanos: 100 },
  { id: "ssd", nanos: 16_000 },
  { id: "dc", nanos: 500_000 },
  { id: "hdd", nanos: 2_000_000 },
  { id: "continent", nanos: 150_000_000 },
];

export type LatencyState = {
  /** the tier this frame is talking about, if any */
  focus: TierId | null;
  /** tiers unveiled so far — the pyramid draws itself as you step */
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
  l("consts", "const T_hit  = 100        // ns  — local memory"),
  l("consts", "const T_miss = 500_000    // ns  — datacenter RTT"),
  b(),
  l("formula", "const effective = (h) => T_hit + (1 - h) * T_miss"),
  b(),
  l("h0", "effective(0.00)   //  500_100 ns   no cache at all"),
  l("h50", "effective(0.50)   //  250_100 ns   half cached"),
  l("h95", "effective(0.95)   //   25_100 ns   a good cache"),
  l("h99", "effective(0.99)   //    5_100 ns   excellent"),
  b(),
  l("lesson", "// The gap between the two constants is the whole"),
  l("lesson", "// prize. Cache across a tier boundary, or not."),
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
      default: "ram",
      options: tierOptions,
    },
    {
      kind: "select",
      id: "originTier",
      label: "originTier",
      default: "dc",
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
    const cacheTier = str(p, "cacheTier", "ram") as TierId;
    const originTier = str(p, "originTier", "dc") as TierId;

    const nanosOf = (id: TierId) =>
      TIERS.find((t) => t.id === id)?.nanos ?? 1;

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
        state: { ...st, revealed: st.revealed.slice(), compare: st.compare && { ...st.compare } },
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

    // walk down the hierarchy, one tier per frame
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
    snap(cap("compareIntro", { speedup: Math.round(speedup) }), CODE.all("consts"));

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
          saved: Math.round((1 - (cacheNanos + (1 - h) * originNanos) / originNanos) * 100),
        }),
        line,
      );
    }

    // the honest closing note: caching inside one tier is nearly pointless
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
