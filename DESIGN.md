# stepwise — design

Visual, animated explanations of hard technical concepts. Public teaching site.
Dark "oscilloscope" aesthetic. Bilingual EN/VI. Every concept is a scrubbable
state machine with a code panel that highlights the line currently executing.

## Decisions

| Axis | Choice |
|---|---|
| Audience | Public teaching site — SEO, shareable, cold-readable |
| Stack | Next.js 15 App Router, TypeScript, Tailwind v4, `motion` (Framer Motion) |
| Content | MDX prose per locale + React viz components registered by id |
| i18n | `next-intl`, `/[locale]/...`, EN is source of truth |
| Viz UX | Step-through + play + knobs, caption per step |
| Code | Panel beside the viz, active line synced to the step |
| Visuals | Near-black, one accent hue per topic, mono labels, glow on active |
| v1 scope | Cache — 8 concepts, basics through distributed reality |
| Ceiling | Ends in production distributed-systems territory |

## The core abstraction

A visualization is **not** an animation loop. It is a pure function that
precomputes every frame, plus a component that renders one frame.

```ts
type Frame<S> = {
  state:    S                       // full snapshot — renderer is stateless
  caption:  { key: string; vars?: Record<string, unknown> }   // i18n ref
  codeLine?: number                 // line to highlight in the code panel
  metrics?: Record<string, number>  // hit ratio, evictions, ...
}

type Sim<P, S> = {
  id:     string
  params: ParamSpec[]        // auto-generates the knobs
  code:   { lang: string; src: string }
  run(p: P): Frame<S>[]      // deterministic, seeded RNG, no side effects
}
```

Why precompute:
- scrubbing backwards is free and cannot drift
- the timeline can be drawn ahead of time (you see the shape of what's coming)
- sims are pure => unit-testable without the DOM
- captions are i18n *keys*, so one animation serves both languages

Adding a concept = write a pure sim in `lib/sim/` + a renderer in `viz/`.
The chrome (transport, knobs, metrics, caption, code panel) is inherited.

## Layout of a concept page

```
┌──────────────────────────────────────────────────────────────┐
│  prose (MDX, per locale) — the why, before the what          │
├────────────────────────────────────┬─────────────────────────┤
│  CANVAS                            │  CODE                   │
│    the animation, SVG + motion     │   1  function get(k) {  │
│                                    │ ▸ 2    if (map.has(k))  │
│  ─── metrics ─────────────────     │   3      promote(k)     │
│  hit 0.87   evict 3   p99 12ms     │   4    ...              │
├────────────────────────────────────┴─────────────────────────┤
│  ◀ ▶ ⏵  ━━●━━ 1.0x   capacity ━━●━━ 3   pattern: zipf ▾      │
│  "C was promoted to MRU on hit"                              │
└──────────────────────────────────────────────────────────────┘
   more prose — the consequence, the gotcha, what breaks in prod
```

## Cache curriculum (v1)

Each row: the concept, and the specific thing the animation must make obvious.

1. **Why cache at all** — the latency pyramid at human scale (1ns = 1s).
   A request walking L1 → RAM → SSD → network, cost bar growing 10^n.
2. **Anatomy: hit, miss, capacity** — the request loop, hit-ratio meter
   converging live.
3. **Eviction policies** — FIFO / LRU / LFU / RANDOM racing on the *same*
   trace, side by side. Bélády's anomaly visible: FIFO getting worse with a
   bigger cache.
4. **Locality is the whole game** — zipf vs sequential scan vs loop. Draws the
   hit-ratio-vs-capacity curve as it runs; a scan flushing everything.
5. **Write policies** — write-through / write-back / write-around, dirty bits,
   and a "pull the power cord" button that shows exactly what you lost.
6. **TTL, staleness, invalidation** — values aging on a timeline, stale reads
   flagged red; TTL vs explicit invalidation vs versioned keys.
7. **Thundering herd** — 1000 concurrent requests hit one expired key. Then
   toggle single-flight, early recompute, TTL jitter, and watch origin load
   collapse. The money page.
8. **Sharding & consistent hashing** — `hash % N` catastrophe (add one node,
   remap ~everything) vs a hash ring with virtual nodes (remap 1/N).
   Live count of displaced keys.

Stretch: cross-node coherence — write to A, read stale from B, pub/sub
invalidation, and why "cache invalidation is one of the two hard problems".

## Later pillars

Same engine, new sims. Database (B-tree vs LSM, MVCC, isolation-level
anomalies, query planning, WAL, replication lag). DSA (the classics, but as
state machines: Dijkstra's frontier, quicksort partitioning, hash collisions,
DP tables filling in). Security (TLS handshake, OAuth flows, XSS/CSRF/SQLi as
attacker-vs-defender animations, hashing vs encryption).

## Non-goals for v1

- No accounts, no backend. Progress lives in `localStorage`.
- No user-authored content, no comments.
- Mobile: readable and playable, but the code panel stacks below the canvas.
