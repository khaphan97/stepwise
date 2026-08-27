import { codeBlock, l, b, type TaggedCode } from "../code";
import { str, type Frame, type Params, type Sim } from "../types";

/* ═══════════════════════════════════════════════════════════════════════════
   The five caching strategies, as flows rather than definitions.

   Each one is a different answer to two questions: who talks to the database,
   and when. Every answer buys something and every answer costs something, so
   each strategy plays its flow and then plays the specific way it bites you.
   ═══════════════════════════════════════════════════════════════════════════ */

export type StrategyId =
  | "aside"
  | "readThrough"
  | "writeThrough"
  | "writeBehind"
  | "refreshAhead";

export type NodeId = "app" | "cache" | "db";

/** Directed, because which way the arrow points is the whole distinction. */
export type EdgeId =
  | "app>cache"
  | "cache>app"
  | "app>db"
  | "db>app"
  | "cache>db"
  | "db>cache";

export type StrategyState = {
  strategy: StrategyId;
  /** the arrow currently lit */
  edge: EdgeId | null;
  /** the box currently doing the work */
  active: NodeId | null;
  cacheHas: boolean;
  /** cache holds something the database does not — write-behind's exposure */
  dirty: boolean;
  /** cache holds something older than the database */
  stale: boolean;
  /** the write-behind crash actually happened */
  lost: boolean;
  /** which act we are in, so the renderer can change its tone */
  phase: "flow" | "risk" | "fit";
  danger: boolean;
};

type Step = {
  cap: string;
  edge?: EdgeId | null;
  active?: NodeId | null;
  set?: Partial<StrategyState>;
  danger?: boolean;
  /** code tag to highlight */
  tag?: string;
};

/* ── code, one variant per strategy ───────────────────────────────────────── */

const ASIDE: TaggedCode = codeBlock("ts", [
  l(null, "// Cache-aside: your code owns the cache."),
  b(),
  l("read", "async function read(key) {"),
  l("look", "  const hit = await cache.get(key)"),
  l("look", "  if (hit) return hit"),
  l("load", "  const row = await db.find(key)"),
  l("fill", "  await cache.set(key, row, { ex: 60 })"),
  l("read", "  return row"),
  l("read", "}"),
  b(),
  l("write", "async function write(key, val) {"),
  l("write", "  await db.save(key, val)"),
  l("evict", "  await cache.del(key)   // del, not set"),
  l("write", "}"),
]);

const READ_THROUGH: TaggedCode = codeBlock("ts", [
  l(null, "// Read-through: the cache owns loading."),
  b(),
  l("wire", "cache.onMiss((key) => db.find(key))"),
  b(),
  l("read", "async function read(key) {"),
  l("look", "  return cache.get(key)  // that is all"),
  l("read", "}"),
  b(),
  l("risk", "// Your app no longer knows the db exists."),
  l("risk", "// Neither does it know when to fall back."),
]);

const WRITE_THROUGH: TaggedCode = codeBlock("ts", [
  l(null, "// Write-through: both, every single time."),
  b(),
  l("write", "async function write(key, val) {"),
  l("toCache", "  await cache.set(key, val)"),
  l("toDb", "  await db.save(key, val)"),
  l("write", "}"),
  b(),
  l("risk", "// Reads after a write are always right."),
  l("risk", "// Writes always pay for both hops."),
]);

const WRITE_BEHIND: TaggedCode = codeBlock("ts", [
  l(null, "// Write-behind: acknowledge, then persist."),
  b(),
  l("write", "async function write(key, val) {"),
  l("toCache", "  await cache.set(key, val)"),
  l("queue", "  queue.push({ key, val })"),
  l("ack", '  return "ok"      // caller is done'),
  l("write", "}"),
  b(),
  l("flush", "setInterval(() => flush(queue), 5000)"),
  b(),
  l("risk", "// Anything unflushed dies with the cache."),
]);

const REFRESH_AHEAD: TaggedCode = codeBlock("ts", [
  l(null, "// Refresh-ahead: never let it expire."),
  b(),
  l("read", "async function read(key) {"),
  l("look", "  const hit = await cache.get(key)"),
  l("near", "  if (hit && nearExpiry(hit)) {"),
  l("bg", "    void refresh(key)   // not awaited"),
  l("near", "  }"),
  l("serve", "  if (hit) return hit"),
  l("read", "  return load(key)"),
  l("read", "}"),
]);

const CODE: Record<StrategyId, TaggedCode> = {
  aside: ASIDE,
  readThrough: READ_THROUGH,
  writeThrough: WRITE_THROUGH,
  writeBehind: WRITE_BEHIND,
  refreshAhead: REFRESH_AHEAD,
};

/* ── the flows ────────────────────────────────────────────────────────────── */

const FLOWS: Record<StrategyId, Step[]> = {
  aside: [
    { cap: "aside.read", active: "app", tag: "read" },
    { cap: "aside.look", edge: "app>cache", active: "cache", tag: "look" },
    { cap: "aside.miss", active: "cache", tag: "look", danger: false },
    { cap: "aside.load", edge: "app>db", active: "db", tag: "load" },
    { cap: "aside.back", edge: "db>app", active: "app", tag: "load" },
    {
      cap: "aside.fill",
      edge: "app>cache",
      active: "cache",
      set: { cacheHas: true },
      tag: "fill",
    },
    { cap: "aside.hit", edge: "cache>app", active: "app", tag: "look" },
    { cap: "aside.write", edge: "app>db", active: "db", tag: "write" },
    {
      cap: "aside.stale",
      active: "cache",
      set: { stale: true },
      danger: true,
      tag: "write",
    },
    {
      cap: "aside.evict",
      edge: "app>cache",
      active: "cache",
      set: { stale: false, cacheHas: false },
      tag: "evict",
    },
  ],

  readThrough: [
    { cap: "readThrough.ask", edge: "app>cache", active: "cache", tag: "look" },
    { cap: "readThrough.miss", active: "cache", tag: "wire" },
    { cap: "readThrough.load", edge: "cache>db", active: "db", tag: "wire" },
    {
      cap: "readThrough.fill",
      edge: "db>cache",
      active: "cache",
      set: { cacheHas: true },
      tag: "wire",
    },
    { cap: "readThrough.serve", edge: "cache>app", active: "app", tag: "look" },
    { cap: "readThrough.again", edge: "app>cache", active: "cache", tag: "look" },
    { cap: "readThrough.hit", edge: "cache>app", active: "app", tag: "look" },
  ],

  writeThrough: [
    { cap: "writeThrough.write", active: "app", tag: "write" },
    {
      cap: "writeThrough.toCache",
      edge: "app>cache",
      active: "cache",
      set: { cacheHas: true },
      tag: "toCache",
    },
    { cap: "writeThrough.toDb", edge: "cache>db", active: "db", tag: "toDb" },
    { cap: "writeThrough.ack", edge: "cache>app", active: "app", tag: "write" },
    { cap: "writeThrough.read", edge: "app>cache", active: "cache", tag: "toCache" },
    { cap: "writeThrough.fresh", edge: "cache>app", active: "app", tag: "toCache" },
  ],

  writeBehind: [
    { cap: "writeBehind.write", active: "app", tag: "write" },
    {
      cap: "writeBehind.toCache",
      edge: "app>cache",
      active: "cache",
      set: { cacheHas: true, dirty: true },
      tag: "toCache",
    },
    { cap: "writeBehind.ack", edge: "cache>app", active: "app", tag: "ack" },
    { cap: "writeBehind.window", active: "cache", danger: true, tag: "queue" },
    { cap: "writeBehind.flush", edge: "cache>db", active: "db", tag: "flush" },
    { cap: "writeBehind.safe", active: "db", set: { dirty: false }, tag: "flush" },
  ],

  refreshAhead: [
    { cap: "refreshAhead.hit", edge: "app>cache", active: "cache", tag: "look" },
    {
      cap: "refreshAhead.near",
      active: "cache",
      set: { cacheHas: true },
      tag: "near",
    },
    { cap: "refreshAhead.serve", edge: "cache>app", active: "app", tag: "serve" },
    { cap: "refreshAhead.bg", edge: "cache>db", active: "db", tag: "bg" },
    {
      cap: "refreshAhead.filled",
      edge: "db>cache",
      active: "cache",
      tag: "bg",
    },
    { cap: "refreshAhead.never", active: null, tag: "serve" },
  ],
};

/** Not every snippet has a line worth lighting on the risk frame. */
const RISK_TAG: Partial<Record<StrategyId, string>> = {
  readThrough: "risk",
  writeThrough: "risk",
  writeBehind: "risk",
};

/** ms and exposure, per strategy. Illustrative, and honest about the shape. */
const COST: Record<StrategyId, { read: number; write: number; loss: number }> = {
  aside: { read: 1, write: 9, loss: 0 },
  readThrough: { read: 1, write: 9, loss: 0 },
  writeThrough: { read: 1, write: 9, loss: 0 },
  writeBehind: { read: 1, write: 1, loss: 5000 },
  refreshAhead: { read: 1, write: 9, loss: 0 },
};

const cap = (key: string, vars?: Record<string, string | number>) => ({
  key: `cacheStrategies.caption.${key}`,
  vars,
});

export const strategiesSim: Sim<StrategyState> = {
  id: "cacheStrategies",

  params: [
    {
      kind: "select",
      id: "strategy",
      label: "strategy",
      default: "aside",
      options: [
        { value: "aside", label: "strategy.aside" },
        { value: "readThrough", label: "strategy.readThrough" },
        { value: "writeThrough", label: "strategy.writeThrough" },
        { value: "writeBehind", label: "strategy.writeBehind" },
        { value: "refreshAhead", label: "strategy.refreshAhead" },
      ],
    },
  ],

  metrics: [
    { id: "read", label: "readCost", format: "ms", lowerIsBetter: true },
    { id: "write", label: "writeCost", format: "ms", lowerIsBetter: true },
    { id: "loss", label: "lossWindow", format: "ms", lowerIsBetter: true },
  ],

  code: Object.fromEntries(
    Object.entries(CODE).map(([k, c]) => [k, { lang: c.lang, src: c.src }]),
  ),
  codeVariant: (p) => str(p, "strategy", "aside"),

  run(p: Params): Frame<StrategyState>[] {
    const strategy = str(p, "strategy", "aside") as StrategyId;
    const flow = FLOWS[strategy];
    const code = CODE[strategy];
    const cost = COST[strategy];

    const st: StrategyState = {
      strategy,
      edge: null,
      active: null,
      cacheHas: false,
      dirty: false,
      stale: false,
      lost: false,
      phase: "flow",
      danger: false,
    };

    const frames: Frame<StrategyState>[] = [];

    const snap = (
      caption: Frame<StrategyState>["caption"],
      tag?: string,
      act?: string,
    ) => {
      frames.push({
        state: { ...st },
        caption,
        codeLine: tag ? code.all(tag) : undefined,
        metrics: { read: cost.read, write: cost.write, loss: cost.loss },
        act,
      });
    };

    // ── the flow itself ─────────────────────────────────────────────────────
    for (const [i, step] of flow.entries()) {
      st.edge = step.edge ?? null;
      st.active = step.active ?? null;
      st.danger = step.danger ?? false;
      if (step.set) Object.assign(st, step.set);
      snap(cap(step.cap), step.tag, i === 0 ? "flow" : undefined);
    }

    // ── then the specific way it bites ──────────────────────────────────────
    st.edge = null;
    st.active = "cache";
    st.phase = "risk";
    st.danger = true;
    if (strategy === "writeBehind") {
      st.dirty = true;
      st.lost = true;
    }
    snap(cap(`${strategy}.risk`), RISK_TAG[strategy], "risk");

    // ── and where it is nonetheless the right answer ────────────────────────
    st.edge = null;
    st.active = null;
    st.phase = "fit";
    st.danger = false;
    st.lost = false;
    snap(cap(`${strategy}.fit`), undefined, "fit");

    return frames;
  },
};
