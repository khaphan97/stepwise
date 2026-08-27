import { codeBlock, l, b, type TaggedCode } from "../code";
import { mulberry32 } from "../rng";
import { makeTrace, PATTERN_OPTIONS, type PatternId } from "../trace";
import { num, str, type Frame, type Params, type Sim } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   Eviction policies, racing on one trace.

   The teaching goal: an eviction policy is a *guess about the future* made from
   evidence about the past. LRU bets on recency, LFU on frequency, FIFO refuses
   to bet at all, CLOCK is LRU that can afford itself. Change the access pattern
   and the winner changes — which is the real lesson.
   ═══════════════════════════════════════════════════════════════════════════ */

export type Policy = "lru" | "lfu" | "fifo" | "random" | "clock";

export type Slot = {
  key: number;
  /** logical time of insertion — FIFO's evidence */
  insertedAt: number;
  /** logical time of last access — LRU's evidence */
  lastUsed: number;
  /** access count — LFU's evidence */
  freq: number;
  /** the single reference bit — CLOCK's evidence */
  ref: boolean;
};

export type ProbeKind = "arrive" | "hit" | "miss" | "insert";

export type EvictionState = {
  policy: Policy;
  capacity: number;
  slots: (Slot | null)[];
  /** CLOCK's hand position */
  hand: number;
  /** slot the hand is examining right now, mid-sweep */
  sweep: number | null;
  /** the whole trace, shared by reference so the strip can show what is next */
  trace: readonly number[];
  reqIndex: number;
  probe: { key: number; slot: number | null; kind: ProbeKind } | null;
  evicting: { key: number; slot: number } | null;
  hits: number;
  misses: number;
  evictions: number;
  /** rolling hit/miss window for the sparkline; 1 = hit */
  window: (0 | 1)[];
};

const WINDOW = 48;

/* ── code panel, one variant per policy ─────────────────────────────────── */

const LRU: TaggedCode = codeBlock("ts", [
  l(null, "class LRUCache {"),
  l(null, "  constructor(cap) {"),
  l(null, "    this.cap = cap"),
  l(null, "    this.map = new Map()   // insertion-ordered"),
  l(null, "  }"),
  b(),
  l("get", "  get(key) {"),
  l("probe", "    if (!this.map.has(key)) return MISS"),
  l("promote", "    const v = this.map.get(key)"),
  l("promote", "    this.map.delete(key)   // pull it out..."),
  l("promote", "    this.map.set(key, v)   // ...now the newest"),
  l("promote", "    return v"),
  l(null, "  }"),
  b(),
  l("set", "  set(key, v) {"),
  l("evict", "    if (this.map.size >= this.cap) {"),
  l("evict", "      const lru = this.map.keys().next().value"),
  l("evict", "      this.map.delete(lru)   // oldest loses"),
  l("evict", "    }"),
  l("insert", "    this.map.set(key, v)"),
  l(null, "  }"),
  l(null, "}"),
]);

const LFU: TaggedCode = codeBlock("ts", [
  l(null, "class LFUCache {"),
  l(null, "  constructor(cap) {"),
  l(null, "    this.cap = cap"),
  l(null, "    this.vals = new Map()   // key -> value"),
  l(null, "    this.freq = new Map()   // key -> hit count"),
  l(null, "  }"),
  b(),
  l("get", "  get(key) {"),
  l("probe", "    if (!this.vals.has(key)) return MISS"),
  l("promote", "    this.freq.set(key, this.freq.get(key) + 1)"),
  l("promote", "    return this.vals.get(key)"),
  l(null, "  }"),
  b(),
  l("set", "  set(key, v) {"),
  l("evict", "    if (this.vals.size >= this.cap) {"),
  l("evict", "      let victim, low = Infinity"),
  l("evict", "      for (const [k, f] of this.freq)"),
  l("evict", "        if (f < low) { low = f; victim = k }"),
  l("evict", "      this.vals.delete(victim)"),
  l("evict", "      this.freq.delete(victim)"),
  l("evict", "    }"),
  l("insert", "    this.vals.set(key, v)"),
  l("insert", "    this.freq.set(key, 1)   // starts at one"),
  l(null, "  }"),
  l(null, "}"),
]);

const FIFO: TaggedCode = codeBlock("ts", [
  l(null, "class FIFOCache {"),
  l(null, "  constructor(cap) {"),
  l(null, "    this.cap = cap"),
  l(null, "    this.map = new Map()   // arrival order"),
  l(null, "  }"),
  b(),
  l("get", "  get(key) {"),
  l("probe", "    if (!this.map.has(key)) return MISS"),
  l("promote", "    return this.map.get(key)   // no credit given"),
  l(null, "  }"),
  b(),
  l("set", "  set(key, v) {"),
  l("evict", "    if (this.map.size >= this.cap) {"),
  l("evict", "      const oldest = this.map.keys().next().value"),
  l("evict", "      this.map.delete(oldest)   // however hot"),
  l("evict", "    }"),
  l("insert", "    this.map.set(key, v)"),
  l(null, "  }"),
  l(null, "}"),
]);

const RANDOM: TaggedCode = codeBlock("ts", [
  l(null, "class RandomCache {"),
  l(null, "  constructor(cap) {"),
  l(null, "    this.cap = cap"),
  l(null, "    this.map = new Map()"),
  l(null, "  }             // note: no bookkeeping at all"),
  b(),
  l("get", "  get(key) {"),
  l("probe", "    if (!this.map.has(key)) return MISS"),
  l("promote", "    return this.map.get(key)"),
  l(null, "  }"),
  b(),
  l("set", "  set(key, v) {"),
  l("evict", "    if (this.map.size >= this.cap) {"),
  l("evict", "      const keys = [...this.map.keys()]"),
  l("evict", "      const i = (Math.random() * keys.length) | 0"),
  l("evict", "      this.map.delete(keys[i])"),
  l("evict", "    }"),
  l("insert", "    this.map.set(key, v)"),
  l(null, "  }"),
  l(null, "}"),
]);

const CLOCK: TaggedCode = codeBlock("ts", [
  l(null, "class ClockCache {"),
  l(null, "  constructor(cap) {"),
  l(null, "    this.cap = cap"),
  l(null, "    this.slots = new Array(cap)   // a fixed ring"),
  l(null, "    this.ref = new Array(cap)     // one bit each"),
  l(null, "    this.hand = 0"),
  l(null, "  }"),
  b(),
  l("get", "  get(key) {"),
  l("probe", "    const i = this.indexOf(key)   // scan the ring"),
  l("probe", "    if (i < 0) return MISS"),
  l("promote", "    this.ref[i] = true   // 1 bit, no reordering"),
  l("promote", "    return this.slots[i].value"),
  l(null, "  }"),
  b(),
  l("set", "  set(key, v) {"),
  l("sweep", "    while (this.ref[this.hand]) {"),
  l("sweep", "      this.ref[this.hand] = false  // 2nd chance"),
  l("sweep", "      this.hand = (this.hand + 1) % this.cap"),
  l("sweep", "    }"),
  l("evict", "    this.slots[this.hand] = { key, value: v }"),
  l("insert", "    this.ref[this.hand] = true"),
  l("insert", "    this.hand = (this.hand + 1) % this.cap"),
  l(null, "  }"),
  l(null, "}"),
]);

const CODE: Record<Policy, TaggedCode> = {
  lru: LRU,
  lfu: LFU,
  fifo: FIFO,
  random: RANDOM,
  clock: CLOCK,
};

/* ── victim selection ───────────────────────────────────────────────────── */

type Victim = { slot: number; reason: string; sweepFrames: number[] };

function chooseVictim(st: EvictionState, rand: () => number): Victim {
  const filled = st.slots
    .map((s, i) => ({ s, i }))
    .filter((x): x is { s: Slot; i: number } => x.s !== null);

  switch (st.policy) {
    case "lru": {
      const v = filled.reduce((a, x) => (x.s.lastUsed < a.s.lastUsed ? x : a));
      return { slot: v.i, reason: "lru", sweepFrames: [] };
    }
    case "lfu": {
      // ties broken by recency — otherwise a key that was hot once is immortal
      const v = filled.reduce((a, x) =>
        x.s.freq < a.s.freq ||
        (x.s.freq === a.s.freq && x.s.lastUsed < a.s.lastUsed)
          ? x
          : a,
      );
      return { slot: v.i, reason: "lfu", sweepFrames: [] };
    }
    case "fifo": {
      const v = filled.reduce((a, x) =>
        x.s.insertedAt < a.s.insertedAt ? x : a,
      );
      return { slot: v.i, reason: "fifo", sweepFrames: [] };
    }
    case "random": {
      const v = filled[Math.floor(rand() * filled.length)];
      return { slot: v.i, reason: "random", sweepFrames: [] };
    }
    case "clock": {
      // sweep, clearing reference bits, until we land on one already at 0
      const sweepFrames: number[] = [];
      let guard = 0;
      while (st.slots[st.hand]?.ref && guard++ <= st.capacity * 2) {
        sweepFrames.push(st.hand);
        st.slots[st.hand]!.ref = false;
        st.hand = (st.hand + 1) % st.capacity;
      }
      return { slot: st.hand, reason: "clock", sweepFrames };
    }
  }
}

/* ── the sim ────────────────────────────────────────────────────────────── */

const cap = (key: string, vars?: Record<string, string | number>) => ({
  key: `cacheEviction.caption.${key}`,
  vars,
});

export const evictionSim: Sim<EvictionState> = {
  id: "cacheEviction",

  params: [
    {
      kind: "select",
      id: "policy",
      label: "policy",
      default: "lru",
      options: (
        ["lru", "lfu", "fifo", "clock", "random"] satisfies Policy[]
      ).map((p) => ({ value: p, label: `policy.${p}` })),
    },
    {
      kind: "range",
      id: "capacity",
      label: "capacity",
      min: 2,
      max: 8,
      default: 4,
    },
    {
      kind: "select",
      id: "pattern",
      label: "pattern",
      default: "zipf",
      options: PATTERN_OPTIONS,
    },
    {
      kind: "range",
      id: "requests",
      label: "requests",
      min: 12,
      max: 80,
      default: 32,
    },
    { kind: "range", id: "seed", label: "seed", min: 1, max: 40, default: 7 },
  ],

  metrics: [
    { id: "hitRatio", label: "hitRatio", format: "percent" },
    { id: "hits", label: "hits", format: "int" },
    { id: "misses", label: "misses", format: "int" },
    { id: "evictions", label: "evictions", format: "int", lowerIsBetter: true },
  ],

  code: Object.fromEntries(
    Object.entries(CODE).map(([k, v]) => [k, { lang: v.lang, src: v.src }]),
  ),

  codeVariant: (p) => str(p, "policy", "lru"),

  run(p: Params): Frame<EvictionState>[] {
    const policy = str(p, "policy", "lru") as Policy;
    const capacity = num(p, "capacity", 4);
    const pattern = str(p, "pattern", "zipf") as PatternId;
    const requests = num(p, "requests", 32);
    const seed = num(p, "seed", 7);

    const code = CODE[policy];
    const universe = Math.max(6, capacity * 3);
    const trace = makeTrace({
      pattern,
      length: requests,
      universe,
      seed,
      working: capacity + 1, // loop pattern: exactly one key too many
      skew: 1.05,
    }).keys;

    const rand = mulberry32(seed * 977 + 13);

    const st: EvictionState = {
      policy,
      capacity,
      slots: new Array(capacity).fill(null),
      hand: 0,
      sweep: null,
      trace,
      reqIndex: -1,
      probe: null,
      evicting: null,
      hits: 0,
      misses: 0,
      evictions: 0,
      window: [],
    };

    const frames: Frame<EvictionState>[] = [];
    let clock = 0;

    const snap = (
      caption: Frame<EvictionState>["caption"],
      codeLine?: number | number[],
    ) => {
      frames.push({
        state: {
          ...st,
          slots: st.slots.map((s) => (s ? { ...s } : null)),
          window: st.window.slice(),
        },
        caption,
        codeLine,
        metrics: {
          hitRatio:
            st.hits + st.misses === 0 ? 0 : st.hits / (st.hits + st.misses),
          hits: st.hits,
          misses: st.misses,
          evictions: st.evictions,
        },
      });
    };

    // frame 0: an empty cache, so the starting condition is never implied
    snap(cap("start", { capacity, policy: `policy.${policy}` }));

    for (let i = 0; i < trace.length; i++) {
      const key = trace[i];
      clock++;
      st.reqIndex = i;
      st.evicting = null;
      st.sweep = null;

      // 1. the request arrives, before we know anything about it
      st.probe = { key, slot: null, kind: "arrive" };
      snap(cap("arrive", { key }), code.at("get"));

      const found = st.slots.findIndex((s) => s?.key === key);

      if (found >= 0) {
        // 2a. hit — what each policy *records* on a hit is the entire
        //     difference between these algorithms
        const slot = st.slots[found]!;
        slot.lastUsed = clock;
        slot.freq += 1;
        slot.ref = true;
        st.hits += 1;
        st.window.push(1);
        if (st.window.length > WINDOW) st.window.shift();
        st.probe = { key, slot: found, kind: "hit" };
        snap(
          cap(
            policy === "fifo" || policy === "random"
              ? "hitNoop"
              : `hit.${policy}`,
            { key, freq: slot.freq },
          ),
          code.all("promote"),
        );
      } else {
        // 2b. miss
        st.misses += 1;
        st.window.push(0);
        if (st.window.length > WINDOW) st.window.shift();
        st.probe = { key, slot: null, kind: "miss" };
        snap(cap("miss", { key }), code.at("probe"));

        const free = st.slots.findIndex((s) => s === null);
        let target: number;

        if (free >= 0) {
          target = free;
        } else {
          const victim = chooseVictim(st, rand);
          // CLOCK earns extra frames: watching the hand spend second chances is
          // the only way the algorithm ever makes sense.
          for (const pos of victim.sweepFrames) {
            st.sweep = pos;
            snap(
              cap("clockSweep", { slot: pos, key: st.slots[pos]!.key }),
              code.all("sweep"),
            );
          }
          st.sweep = null;
          target = victim.slot;
          st.evicting = { key: st.slots[target]!.key, slot: target };
          st.evictions += 1;
          snap(
            cap(`evict.${victim.reason}`, {
              key: st.evicting.key,
              incoming: key,
              freq: st.slots[target]!.freq,
              age: clock - st.slots[target]!.lastUsed,
            }),
            code.all("evict"),
          );
          st.slots[target] = null;
        }

        // 3b. install the value we just paid the origin for
        st.slots[target] = {
          key,
          insertedAt: clock,
          lastUsed: clock,
          freq: 1,
          ref: true,
        };
        if (policy === "clock") st.hand = (target + 1) % capacity;
        st.evicting = null;
        st.probe = { key, slot: target, kind: "insert" };
        snap(cap("insert", { key, slot: target }), code.all("insert"));
      }
    }

    st.probe = null;
    snap(
      cap("done", {
        hits: st.hits,
        misses: st.misses,
        ratio: Math.round(
          (st.hits / Math.max(1, st.hits + st.misses)) * 100,
        ),
      }),
    );

    return frames;
  },
};
