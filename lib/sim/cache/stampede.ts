import { codeBlock, l, b, type TaggedCode } from "../code";
import { mulberry32 } from "../rng";
import { bool, num, type Frame, type Params, type Sim } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   The thundering herd.

   One popular key expires. Every reader misses in the same instant, and every
   reader independently decides to go and recompute it. The origin, sized for
   the *miss rate* it normally sees, now gets the full request rate — and the
   recomputation takes long enough that the pile keeps growing while it runs.

   The animation exists to make one thing obvious: the spike is not caused by
   traffic going up. Traffic is constant the whole way through.
   ═══════════════════════════════════════════════════════════════════════════ */

export type Call = {
  id: number;
  startedAt: number;
  endsAt: number;
  /** how many readers are parked on this one call */
  waiters: number;
  /** a refresh fired before expiry, while the old value was still being served */
  early: boolean;
};

export type StampedeState = {
  tick: number;
  duration: number;
  /** null means the key is absent or expired */
  cached: { bornAt: number; expiresAt: number } | null;
  inFlight: Call[];
  /** origin calls *started* on each tick so far — the shape of the spike */
  load: number[];
  arrivals: number;
  servedThisTick: number;
  waitingNow: number;
  startedThisTick: number;
  originCalls: number;
  served: number;
  waited: number;
  peak: number;
  singleFlight: boolean;
  earlyRecompute: boolean;
  jitter: boolean;
  ttl: number;
};

/* ── code panel: one variant per combination of mitigations ─────────────── */

const NAIVE: TaggedCode = codeBlock("ts", [
  l("get", "async function getHot(key) {"),
  l("probe", "  const hit = await cache.get(key)"),
  l("serve", "  if (hit) return hit        // fresh, done"),
  b(),
  l("call", "  // every reader independently does this:"),
  l("call", "  const value = await origin.compute(key)"),
  l("store", "  await cache.set(key, value, ttl(TTL))"),
  l("store", "  return value"),
  l(null, "}"),
  b(),
  l(null, "// ttl() adds jitter when jitter is enabled, so"),
  l(null, "// keys written together do not expire together."),
]);

const SINGLE_FLIGHT: TaggedCode = codeBlock("ts", [
  l(null, "const inFlight = new Map()   // key -> Promise"),
  b(),
  l("get", "async function getHot(key) {"),
  l("probe", "  const hit = await cache.get(key)"),
  l("serve", "  if (hit) return hit"),
  b(),
  l("join", "  const running = inFlight.get(key)"),
  l("join", "  if (running) return running   // join it"),
  b(),
  l("call", "  const p = origin.compute(key).then(async v => {"),
  l("store", "    await cache.set(key, v, ttl(TTL))"),
  l("store", "    inFlight.delete(key)"),
  l("store", "    return v"),
  l("call", "  })"),
  l("call", "  inFlight.set(key, p)   // others join this one"),
  l("call", "  return p"),
  l(null, "}"),
]);

const EARLY: TaggedCode = codeBlock("ts", [
  l("get", "async function getHot(key) {"),
  l("probe", "  const hit = await cache.get(key)"),
  b(),
  l("early", "  if (hit && shouldRefreshEarly(hit)) {"),
  l("early", "    void refresh(key)   // note: not awaited"),
  l("early", "  }"),
  l("serve", "  if (hit) return hit        // served instantly"),
  b(),
  l("call", "  const value = await origin.compute(key)"),
  l("store", "  await cache.set(key, value, ttl(TTL))"),
  l("store", "  return value"),
  l(null, "}"),
  b(),
  l(null, "// XFetch-style: refresh probabilistically as"),
  l(null, "// expiry nears, so the value is never missing."),
]);

const BOTH: TaggedCode = codeBlock("ts", [
  l(null, "const inFlight = new Map()"),
  b(),
  l("get", "async function getHot(key) {"),
  l("probe", "  const hit = await cache.get(key)"),
  b(),
  l("early", "  const busy = inFlight.has(key)"),
  l("early", "  if (hit && !busy && shouldRefreshEarly(hit)) {"),
  l("early", "    void recompute(key)   // ahead of expiry"),
  l("early", "  }"),
  l("serve", "  if (hit) return hit"),
  b(),
  l("join", "  const running = inFlight.get(key)"),
  l("join", "  if (running) return running"),
  l("call", "  return recompute(key)"),
  l(null, "}"),
  b(),
  l("call", "function recompute(key) {"),
  l("call", "  const p = origin.compute(key).then(async v => {"),
  l("store", "    await cache.set(key, v, ttl(TTL))"),
  l("store", "    inFlight.delete(key)"),
  l("store", "    return v"),
  l("call", "  })"),
  l("call", "  inFlight.set(key, p)"),
  l("call", "  return p"),
  l(null, "}"),
]);

const variantOf = (sf: boolean, early: boolean) =>
  sf && early ? "both" : sf ? "singleFlight" : early ? "early" : "naive";

const CODE: Record<string, TaggedCode> = {
  naive: NAIVE,
  singleFlight: SINGLE_FLIGHT,
  early: EARLY,
  both: BOTH,
};

const cap = (key: string, vars?: Record<string, string | number>) => ({
  key: `cacheStampede.caption.${key}`,
  vars,
});

export const stampedeSim: Sim<StampedeState> = {
  id: "cacheStampede",

  params: [
    { kind: "range", id: "concurrency", label: "concurrency", min: 2, max: 48, default: 16 },
    { kind: "range", id: "ttl", label: "ttl", min: 4, max: 24, default: 10, unit: "t" },
    { kind: "range", id: "originLatency", label: "originLatency", min: 1, max: 8, default: 4, unit: "t" },
    { kind: "toggle", id: "singleFlight", label: "singleFlight", default: false },
    { kind: "toggle", id: "earlyRecompute", label: "earlyRecompute", default: false },
    { kind: "toggle", id: "jitter", label: "jitter", default: false },
    { kind: "range", id: "seed", label: "seed", min: 1, max: 40, default: 3 },
  ],

  metrics: [
    { id: "originCalls", label: "originCalls", format: "int", lowerIsBetter: true },
    { id: "originPeak", label: "originPeak", format: "int", lowerIsBetter: true },
    { id: "served", label: "served", format: "int" },
    { id: "waiting", label: "waiting", format: "int", lowerIsBetter: true },
  ],

  code: Object.fromEntries(
    Object.entries(CODE).map(([k, v]) => [k, { lang: v.lang, src: v.src }]),
  ),

  codeVariant: (p) =>
    variantOf(bool(p, "singleFlight"), bool(p, "earlyRecompute")),

  run(p: Params): Frame<StampedeState>[] {
    const arrivals = num(p, "concurrency", 16);
    const ttl = num(p, "ttl", 10);
    const latency = num(p, "originLatency", 4);
    const singleFlight = bool(p, "singleFlight");
    const earlyRecompute = bool(p, "earlyRecompute");
    const jitter = bool(p, "jitter");
    const seed = num(p, "seed", 3);

    const code = CODE[variantOf(singleFlight, earlyRecompute)];
    const duration = Math.max(28, ttl * 3 + latency * 2);
    const rand = mulberry32(seed * 7919 + 5);

    const st: StampedeState = {
      tick: 0,
      duration,
      // start warm, because the interesting failure is expiry, not a cold start
      cached: { bornAt: 0, expiresAt: ttl },
      inFlight: [],
      load: [],
      arrivals,
      servedThisTick: 0,
      waitingNow: 0,
      startedThisTick: 0,
      originCalls: 0,
      served: 0,
      waited: 0,
      peak: 0,
      singleFlight,
      earlyRecompute,
      jitter,
      ttl,
    };

    const frames: Frame<StampedeState>[] = [];
    let callId = 0;

    const snap = (
      caption: Frame<StampedeState>["caption"],
      codeLine?: number | number[],
    ) => {
      frames.push({
        state: {
          ...st,
          cached: st.cached ? { ...st.cached } : null,
          inFlight: st.inFlight.map((c) => ({ ...c })),
          load: st.load.slice(),
        },
        caption,
        codeLine,
        metrics: {
          originCalls: st.originCalls,
          originPeak: st.peak,
          served: st.served,
          waiting: st.waitingNow,
        },
      });
    };

    const nextExpiry = (now: number) =>
      now + ttl + (jitter ? Math.floor(rand() * Math.max(1, ttl * 0.6)) : 0);

    /** XFetch-ish: the closer to expiry, the likelier a reader volunteers. */
    const wantsEarlyRefresh = (now: number, expiresAt: number) => {
      const remaining = expiresAt - now;
      const window = Math.max(2, Math.floor(ttl * 0.3));
      if (remaining > window) return false;
      return rand() < 0.5 + 0.5 * (1 - remaining / window);
    };

    for (let tick = 0; tick < duration; tick++) {
      st.tick = tick;
      st.servedThisTick = 0;
      st.startedThisTick = 0;

      /* 1. finish anything that was in flight */
      const landed = st.inFlight.filter((c) => c.endsAt <= tick);
      if (landed.length) {
        st.inFlight = st.inFlight.filter((c) => c.endsAt > tick);
        st.cached = { bornAt: tick, expiresAt: nextExpiry(tick) };
        const releasedWaiters = landed.reduce((n, c) => n + c.waiters, 0);
        st.served += releasedWaiters;
        st.waitingNow = Math.max(0, st.waitingNow - releasedWaiters);
        snap(
          cap(landed.some((c) => c.early) ? "refreshLanded" : "landed", {
            waiters: releasedWaiters,
            calls: landed.length,
            ttl: st.cached.expiresAt - tick,
          }),
          code.all("store"),
        );
      }

      /* 2. this tick's readers all ask for the same key */
      const fresh = st.cached !== null && tick < st.cached.expiresAt;

      if (fresh) {
        st.served += arrivals;
        st.servedThisTick = arrivals;

        let earlyFired = false;
        if (
          earlyRecompute &&
          st.inFlight.length === 0 &&
          wantsEarlyRefresh(tick, st.cached!.expiresAt)
        ) {
          st.inFlight.push({
            id: callId++,
            startedAt: tick,
            endsAt: tick + latency,
            waiters: 0,
            early: true,
          });
          st.originCalls += 1;
          st.startedThisTick += 1;
          earlyFired = true;
        }

        st.peak = Math.max(st.peak, st.inFlight.length);
        st.load.push(st.startedThisTick);
        snap(
          earlyFired
            ? cap("earlyRefresh", {
                remaining: st.cached!.expiresAt - tick,
                readers: arrivals,
              })
            : cap("hitAll", {
                readers: arrivals,
                remaining: st.cached!.expiresAt - tick,
              }),
          earlyFired ? code.all("early") : code.all("serve"),
        );
        continue;
      }

      /* 3. expired. this is the moment everything depends on. */
      const alreadyRunning = st.inFlight.length > 0;

      if (singleFlight && alreadyRunning) {
        st.inFlight[0].waiters += arrivals;
        st.waitingNow += arrivals;
        st.waited += arrivals;
        st.load.push(0);
        snap(
          cap("joined", { readers: arrivals, waiting: st.waitingNow }),
          code.all("join"),
        );
      } else if (singleFlight) {
        st.inFlight.push({
          id: callId++,
          startedAt: tick,
          endsAt: tick + latency,
          waiters: arrivals,
          early: false,
        });
        st.originCalls += 1;
        st.startedThisTick = 1;
        st.waitingNow += arrivals;
        st.waited += arrivals;
        st.peak = Math.max(st.peak, st.inFlight.length);
        st.load.push(1);
        snap(
          cap("electOne", { readers: arrivals, latency }),
          code.all("call"),
        );
      } else {
        // no coordination: every single reader launches its own recomputation,
        // and keeps doing so for the whole latency window
        for (let i = 0; i < arrivals; i++) {
          st.inFlight.push({
            id: callId++,
            startedAt: tick,
            endsAt: tick + latency,
            waiters: 1,
            early: false,
          });
        }
        st.originCalls += arrivals;
        st.startedThisTick = arrivals;
        st.waitingNow += arrivals;
        st.waited += arrivals;
        st.peak = Math.max(st.peak, st.inFlight.length);
        st.load.push(arrivals);
        snap(
          cap("herd", {
            readers: arrivals,
            inFlight: st.inFlight.length,
            latency,
          }),
          code.all("call"),
        );
      }
    }

    snap(
      cap("done", {
        originCalls: st.originCalls,
        peak: st.peak,
        served: st.served,
      }),
    );

    return frames;
  },
};
