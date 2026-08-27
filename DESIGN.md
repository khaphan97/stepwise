# stepwise — design

Visual, animated explanations of hard technical concepts, written for working
web developers and for people who are not one yet. Public teaching site. Dark
"oscilloscope" aesthetic. Bilingual EN/VI. Every concept is a scrubbable state
machine with a code panel that highlights the line currently executing.

## Decisions

| Axis | Choice |
|---|---|
| Audience | Web developers, beginners included — no systems background assumed |
| Voice | Plain language, jargon defined on first use, examples from real web stacks |
| Page shape | Diagram first. The figure carries the argument; prose is a lead-in, a table and a short takeaway list |
| Figure kinds | Journeys (a request moving between boxes), flows (which arrow fires when), and charts. Journeys and flows carry a standing one-line verdict inside the SVG |
| Stack | Next.js 15 App Router, TypeScript, Tailwind v4, `motion` (Framer Motion) |
| Content | MDX prose per locale + React viz components registered by id |
| i18n | `next-intl`, `/[locale]/...`, EN is source of truth |
| Viz UX | Step-through + play + knobs, caption per step |
| Code | Panel beside the viz, active line synced to the step |
| Visuals | Near-black, one accent hue per topic, mono labels, glow on active |
| v1 scope | Cache — 10 concepts, browser through origin |
| Ceiling | Ends where a busy production web app actually hurts |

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

Aimed squarely at web work: the ladder runs browser → CDN → origin → Redis →
database, and the examples are HTTP headers, cache keys and `maxmemory-policy`
rather than cache lines and buffer pools. Anything that only pays off inside an
operating system or a storage engine belongs to the database topic instead.

Each row: the concept, and the specific thing the animation has to make obvious.

1. **Why your app keeps waiting** — two figures. First a *journey*: a request
   walking browser → CDN → server → Redis → database, with the cache position
   as a knob, so the reader sees how much of the path a given choice deletes
   and what is never touched. Then the latency ladder, 1ms stretched to 1s.
2. **How a cache actually works** — the four-step loop, hit-ratio meter
   converging live, and the cold start that takes a service down after a deploy.
3. **Five ways to wire a cache** — cache-aside, read-through, write-through,
   write-behind, refresh-ahead as *flows* over the same three boxes: app,
   cache, database. Each plays its sequence, then its specific failure, then
   the workload it actually suits. The cache badge shows CACHED / STALE /
   NOT SAVED / LOST as the flow moves.
4. **The cache you already have** — `Cache-Control`, `ETag`, `304 Not Modified`.
   The request/response handshake animated, with `max-age`, `no-store` and
   `immutable` changing what the browser is allowed to do.
5. **What to drop when it's full** — FIFO / LRU / LFU / CLOCK / RANDOM racing on
   the *same* traffic. Bélády's anomaly visible: FIFO getting worse with a
   bigger cache.
6. **Why some caches work and others don't** — zipf vs sequential scan vs loop.
   Draws the hit-ratio-vs-capacity curve as it runs; one crawler flushing
   everything.
7. **Getting answers closer to your users** — a request finding an edge, cache
   keys and `Vary` splitting one page into many, and a purge propagating. Live
   count of what each edge is actually holding.
8. **What happens to the cache when you write?** — cache-aside, write-through
   and delete-on-write, plus a "two requests race" button that shows exactly
   which stale value gets left behind.
9. **Stale pages, and how to fix them** — values ageing on a timeline, stale
   reads flagged red; TTL vs explicit purge vs versioned keys.
10. **When one expired key floods your API** — 1000 concurrent readers hit one
   expired key. Then toggle single-flight, early recompute and TTL jitter, and
   watch origin load collapse. The money page.

Stretch, in rough order of appeal: client-side caches (SWR / React Query and
the browser's own), then sharding and consistent hashing — `hash % N`
catastrophe vs a ring with virtual nodes — then cross-node coherence: write to
A, read stale from B, and why "cache invalidation is one of the two hard
problems".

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
