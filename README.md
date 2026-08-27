# stepwise

**Live: <https://stepwise-tau.vercel.app>**

Animated, step-through explanations of hard technical concepts. Caching first,
then databases, algorithms and security. Bilingual English / Vietnamese.

Every figure is a state machine you can pause, scrub and re-parameterise, with a
real implementation beside it whose current line highlights as the animation
runs.

```
npm install        # package-lock.json is the committed lockfile
npm run dev        # http://localhost:3000 -> /en
npm run build      # static export of every concept page, both locales
npm run typecheck
```

## How a page is built

Three files, and none of them contain animation code:

| File | Role |
|---|---|
| `lib/sim/<topic>/<name>.ts` | pure simulation: params in, full frame list out |
| `components/viz/renderers/<Name>.tsx` | draws **one** frame; no state of its own |
| `content/<topic>/<slug>/{en,vi}.mdx` | the prose, with `<Viz id="…" />` inline |

Then register both halves and list the concept:

```ts
lib/sim/registry.ts                 // simId -> sim         (server + client)
components/viz/renderers/index.ts   // simId -> renderer     (client)
content/registry.ts                 // curriculum, levels, published flag
messages/{en,vi}.json               // viz.<simId>.title + caption.*
```

## The core idea

A sim is a **pure function from parameters to a complete list of frames**:

```ts
type Frame<S> = {
  state:     S                        // full snapshot; the renderer is stateless
  caption:   { key: string; vars?: … } // an i18n key, never literal prose
  codeLine?: number | number[]         // line(s) to light up in the code panel
  metrics?:  Record<string, number>    // raw values; the spec says how to format
}
```

Precomputing every frame is what makes the rest simple:

- scrubbing backwards is exact, because state is never accumulated
- a parameter change just produces a different array — no teardown, no drift
- sims are testable with plain `node --test`, no DOM
- captions are message keys, so one animation serves both languages

`lib/sim/rng.ts` is a seeded PRNG for the same reason: an unseeded `Math.random`
would show you a different past than the one you just watched.

## Conventions worth knowing

- **Code panels are pre-highlighted on the server.** `lib/viz/highlight.ts` runs
  Shiki at build time and ships token arrays; no highlighter reaches the client.
  A sim with several algorithms declares one `code` variant per algorithm plus a
  `codeVariant(params)` selector, so switching policy needs no request.
- **Code lines stay under ~50 characters.** The panel is narrow by design.
- **Snippets are authored as tagged lines** (`lib/sim/code.ts`), so a frame says
  `code.all("evict")` rather than `codeLine: 17` and cannot drift when a line
  moves.
- **Knobs are generated** from each sim's `ParamSpec[]`. Nobody hand-writes a
  slider. A page can `lock` a parameter (forced, hidden) or `hide` one.
- **Accent colour comes from `--accent`,** set by `data-topic` on a wrapper. Viz
  components never name a topic colour.
- **No media queries during render.** Reduced-motion is read in an effect;
  reading it while rendering guarantees a hydration mismatch.
- **Every animated value needs an explicit `initial`.** Motion animating from
  `undefined` is a console warning and a wrong first paint.

## CI and deploys

Two systems watch the repo and they do not overlap.

**GitHub Actions** (`.github/workflows/ci.yml`) runs `lint`, `typecheck`, `test`
and `build` on every push to `main` and every pull request. It is the status
check; it does not deploy anything.

**Vercel** owns deployment through its GitHub integration. A push to `main` goes
to production, every pull request gets its own preview URL, and both build on
Vercel rather than in Actions. Nothing here needs a token in GitHub secrets.

The two run in parallel, so a preview will build even when CI is red — the gate
is branch protection on `main`, which requires the CI check before a merge.
Admins are exempt, so a direct push to `main` still works. `engines.node` pins
the runtime so local, Actions and Vercel all build on the same major (Vercel's
project default was 24.x; `engines` overrides it).

`metadataBase` is derived from `VERCEL_PROJECT_PRODUCTION_URL`, so OG and
canonical URLs follow the site to a custom domain with no code change. Set
`NEXT_PUBLIC_SITE_URL` to override.

## Status

Caching: 5 of 10 concepts published — `why-cache`, `anatomy`, `strategies`,
`eviction`, `thundering-herd`. The remaining five (`http-caching`, `locality`,
`cdn-edge`, `write-policies`, `invalidation`) are listed on the topic page as in
progress and deliberately not linked. Database, DSA and security are outlined in
`DESIGN.md`.

Pages are diagram-led: the figure carries the argument and the prose around it
is a lead-in, a comparison table and a short takeaway list. Two figure kinds do
most of that work — a **journey** (`cacheJourney`: a request moving between
boxes, with everything it never touched left visibly dark) and a **flow**
(`cacheStrategies`: which arrow fires, in what order, and what the cache is
holding while it happens). Both carry a standing one-line verdict inside the
SVG, so the point survives without reading the caption.

The cache topic is written for web developers with no systems background: the
latency ladder runs browser → Redis → database → CDN edge → origin → third-party
API, and the examples are HTTP headers, cache keys and `maxmemory-policy`. If a
concept only pays off inside an operating system or a storage engine, it belongs
to the database topic instead.

See `DESIGN.md` for the design decisions and the full curriculum.
