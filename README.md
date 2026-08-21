# Sahayak — a buying assistant for Toolsvilla

**Live:** https://sahayak-seven-rouge.vercel.app

Toolsvilla's own "Ask AI" is login-gated, English-only, and sits at the bottom of a
product page, after the specs and the maintenance schedule — the highest-intent moment
on the site, thrown away. **Sahayak is what it looks like as the front door**: tell it
the problem, not the product name, in your own language, out loud if you want, and it
answers with the monthly cost and the real delivery date.

This is an **independent prototype built for a take-home assignment**. It is not
affiliated with, endorsed by, or built in partnership with Toolsvilla. Product data
(names, prices, specs) is scraped from Toolsvilla's public catalogue pages for
demonstration purposes only.

## Architecture

```
user text/voice (en | hi | bn)
   │
   ├─► parseNeed()            deterministic keyword/regex parser → {intent, animals,
   │      │                    land, power, garden, pincode}
   │      └─ intent === null and message >3 words → LLM JSON-extraction fallback,
   │         re-validated against the same allow-lists before use, never trusted blindly
   │
   ├─► shortlist()            deterministic ranking + hard constraints over the
   │                           catalogue (power-fit, herd/plot sizing, spares excluded)
   │
   ├─► buildCard()            EMI, payback, delivery zone, power-fit flag, show-rating
   │                           — every number on a card, computed here, never by the LLM
   │
   └─► /api/chat (optional)   Gemini → Groq → deterministic-template fallback chain.
                               Grounded ONLY in the shortlisted products, citing their
                               ids. Writes prose; never invents a price, spec or date.
```

The one rule that mattered most: **the LLM writes prose, it never decides a number.**
A hallucinated delivery date is a refund; a hallucinated phase rating is a 58 kg return.
If every LLM call fails — no key set, quota hit, model renamed — the app still
recommends machines with EMI, payback and delivery, using templated i18n reasoning
instead of generated prose. Nothing about the core function depends on the LLM.

## Stack

Next.js 16 (App Router) · TypeScript (`strict`) · Tailwind v4 · React 19 · Gemini
(primary) + Groq (fallback) · deployed on Vercel. No database, no vector DB, no auth.

## Running it

```bash
npm install
cp .env.local.example .env.local   # add GEMINI_API_KEY (and optional GROQ_API_KEY)
npm run dev
```

The app works with **zero API keys** — `/api/recommend` is fully deterministic. Set
`GEMINI_API_KEY` to get natural-language "why" prose instead of the templated version.

## Re-scraping the catalogue

```bash
node scripts/scrape-toolsvilla.mjs --debug --limit 3 --only food-processing/dairy/chaff-cutter
node scripts/scrape-toolsvilla.mjs --pages 3 --concurrency 10   # ~500+ products, 44 categories
node scripts/enrich-catalog.mjs
```

`lib/catalog.ts` loads `data/toolsvilla-catalog.json` if present, else falls back to
the hand-verified `data/seed-catalog.json` (73 SKUs) — the app never crashes because
scraping failed. This build shipped with a live scrape: **539 real SKUs across 44
categories**, pulled directly from toolsvilla.com.

## Design decisions, and why

- **No stars on zero-review products.** Toolsvilla's live site shows "3.5★" directly
  above "Reviews & Ratings (0)" on real product pages. We refuse to copy that —
  `showRating` is `false` whenever `ratingCount === 0`, and the card says so plainly
  instead ("No reviews yet — be the first").
- **Pincode before promise.** The assistant asks for a PIN code and *waits* before
  showing any card — never a delivery date followed by a request for the address that
  should have determined it. `/api/recommend` returns `needsPincode: true` and zero
  cards until one is present.
- **The LLM never computes a number.** EMI, payback months, delivery window, capacity
  and power-fit are all pure functions in `lib/domain.ts`. The LLM (when available)
  only writes the explanatory paragraph, grounded in the exact products already
  shortlisted, and is instructed never to invent a price, spec, or date.
- **Honest "no installer in your area."** Rather than promising service coverage
  everywhere, the zone lookup in `lib/domain.ts` is explicit about install-partner gaps
  in the north-east and J&K/Ladakh, sourced from public delivery-estimate patterns —
  labelled as an estimate in the UI, not a guarantee.
- **The बिजली/जल and জল traps.** `'जल'` (water) is a substring of `'बिजली'`
  (electricity) — including it in the water keyword list would silently route every
  Hindi electricity question to water pumps. It's deliberately excluded, and covered by
  an acceptance test.
- **Discount % carries no ranking signal.** Toolsvilla's MRPs are inflated across the
  catalogue (31–37% "off" is the norm), so the ranking engine ignores discount
  percentage entirely rather than let it reward whichever SKU has the most optimistic
  MRP.
- **Garden vs. farm grass cutters.** "For my garden" filters to light electric/battery
  machines and explicitly avoids upselling a 52cc petrol brush cutter someone doesn't
  need and can't comfortably hold.

## Acceptance tests

All of the brief's §9 test cases were run against the live 539-SKU catalogue, in all
three languages, via direct API calls before any UI was built:

| Input | Result |
|---|---|
| 8 buffaloes, fodder cutting | asks for pincode first, then 3 chaff cutters ≥240 kg/hr with EMI |
| Hindi, single-phase buffalo query | chaff cutters only, `phase1Ok` flag, zero water pumps |
| Bengali, water pump, no electricity | petrol pumps only, `phaseNoElecOk`, zero electric pumps |
| Milking machine for 10 cows | only the highest-capacity (20 L-equivalent) machines, 10 L excluded |
| Grass cutter for garden | light electric/battery only, no 52cc petrol upsell |
| Pincode 781001 | `9-14` day delivery, `installNo` flag |
| "hello there" | `noneTitle` + recovery text, no cards, no crash |
| No `GEMINI_API_KEY` set | still returns full cards with templated reasoning |

## What's not implemented

Phase 6 (true vector-embedding hybrid retrieval, blending cosine similarity with the
deterministic score) was scoped as an optional stretch in the brief and is skipped —
the deterministic engine already retrieves correctly against the acceptance set.
