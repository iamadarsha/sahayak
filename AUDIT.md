# Sahayak — Pre-Interview Audit

**Run:** 2026-08-22, against commit `760a563` (deployed live at audit time)
**Live URL:** https://sahayak-seven-rouge.vercel.app

## 1. Verdict

**READY WITH CAVEATS.**

Two real, demo-relevant bugs were found and fixed during this audit — both in the LLM
grounding layer, not the deterministic engine. The engine (`lib/domain.ts`), the KB router,
and the scope guard are all correct and unchanged. Three things need to be known before
going on stage (see §7); none of them are code bugs.

---

## 2. S1 findings — found and fixed

**S1-1 — Machine-need LLM intro could fabricate a false claim and ask a redundant question.**
Reproduced live: `আমার ৮টা মহিষ আছে, খড় কাটতে দুই ঘণ্টা লাগে, পিন ৭০০০০১` (Bengali version of
the primary demo query) returned three fully correct cards, but the intro sentence above
them read *"আপনার দেওয়া পিন ৭০০০০১ আমাদের ডাটাবেজে নেই. আপনি কত কেজি/ঘণ্টা কাটার ক্ষমতা
চান?"* — "the PIN you gave isn't in our database, what capacity do you want" — both false
(there is no per-PIN database; the zone was correctly computed) and redundant (the three
cards already answer it). Root cause: the system prompt always permitted "ask at most ONE
clarifying question," even when the product list already fully answered the need, so the
model would occasionally invent a pretext to use it.
**Fix:** `lib/prompt.ts` — added explicit rules: never claim data is missing from a
"database," and only ask a clarifying question when the product list is empty. Verified
fixed live, same query, both languages.

**S1-2 — `/api/chat`'s catalogue-row augmentation polluted the flagship KB answer.**
Reproduced live: `what is the price of your products` — the query section 12 explicitly
calls "the question that was broken" — returned the correct 7-item curated price list from
`cat-02`, followed by three unrelated items (a solar sound-light, a rechargeable battery, a
solar street light) that don't belong. Root cause: `/api/chat` re-ran `catalogueLookup()` on
the raw user message before sending it to the model; the generic word "products" substring-
matched the category slug `farm/solar-products`, pulling in irrelevant rows.
**Fix:** removed the catalogue-row augmentation from `/api/chat`'s KB-context path — it was
an optional enhancement (brief: "plus, *for a product question*, the matched catalogue
rows"), not required by any acceptance test, and the KB entry's own curated text is already
complete. `lib/kb.ts`'s `catalogueLookup()` itself is untouched; it's still used correctly as
Stage 4 of the router in `/api/recommend` (see §3, S3 for a residual note).

**S1-3 (carried, re-verified) — Hindi/Bengali LLM rephrase spliced in stray English words.**
Found and fixed *within this audit*: `वारंटी कितनी है` initially returned a reply with a
literal English "not" embedded in an otherwise clean Devanagari sentence (LLM code-mixing
during rephrase). Source KB text is 100% clean Hindi. **Fix:** `hi`/`bn` KB answers now skip
LLM rephrasing entirely and always render verbatim — the same policy already applied to
`verified: false` entries for a different reason (hedge-preservation, fixed just before this
audit began). Re-verified live after the fix: clean output, byte-identical to source JSON.

All three fixes are committed (`760a563`) and deployed. Full regression re-run after all
fixes: 38/38 unit tests, 20/20 KB routing, 14/14 scope, all 3 machine-need cases, all with
both keys unset and with keys restored.

---

## 3. S2 findings

- **Gemini is currently blocked by the account's own spend cap** (429 `RESOURCE_EXHAUSTED`,
  confirmed by calling the Gemini API directly — not a code issue). Groq is carrying 100% of
  live LLM traffic and answering correctly. The fallback chain is working exactly as
  designed; a founder asking "is this really calling an LLM" gets a true "yes" — just not
  from the provider they might assume.
- **The "no stars on zero reviews" feature cannot currently be demonstrated live.** Checked:
  all 539 products in the live scraped catalogue have `ratingCount > 0` — zero exceptions.
  The guard code (`showRating: p.ratingCount > 0` in the untouched `domain.ts`) is correct
  and was verified by inspection, but there is no product to click through and show it firing
  organically. The old 73-SKU seed catalogue (no longer loaded) had this the other way:
  every product there was zero-review, which is why it was originally used to make this
  exact point.
- **The "no discount badge when MRP ≤ price" guard is in the same position** — code is
  correct (`p.mrp !== null && p.mrp > p.price` in `MachineCard.tsx`), but `invertedMRP` is
  currently `0` in both catalogues, so there's nothing live to click through.
- **LLM intro prose for machine cards sometimes uses a run-on hyphen-list style**
  ("- item A – ₹X - item B – ₹Y…") instead of flowing sentences. Content is accurate; the
  formatting just reads as slightly dense. Not fixed — this is free-text model style
  variance, not a deterministic bug, and a reliable fix would need real prompt-tuning time
  beyond what "trivial and safe" covers.

---

## 4. S3 findings

- `catalogueLookup()`'s substring matching (root cause of S1-2) is still used, unmodified,
  as Stage 4 of the router in `/api/recommend`. The same generic-word false-positive risk
  exists there theoretically for an unusual enough query, but none of the 20 KB + 14 scope +
  3 machine-need acceptance cases reach Stage 4, so it's unverified territory, not a proven
  bug. Reported, not touched.
- `console.log`/`console.warn` in `lib/catalog.ts` and `lib/llm.ts` — server-side only,
  operational (which catalogue loaded, which model failed), never logs user input.
- Desktop (1440×900) renders as a centered, fixed-width phone-frame card, not the two-column
  responsive layout described in `DESIGN.md` §8. This matches what was actually built across
  every phase of this project — it was never implemented, not a regression from this audit.
- Voice: mechanically correct (see §9) but live transcription is unverified — no microphone
  available in this automated environment.

---

## 5. Status table

| # | Section | Status | Evidence |
|---|---|---|---|
| 1 | Inventory | PASS | `git status --short` clean; all 19 named files present; `find`/`wc -l` output above |
| 2 | Build & types | PASS | `npm run build` and `npx tsc --noEmit` both clean, 0 errors |
| 3 | Engine untouched + correct | PASS | `git log -- lib/domain.ts` = 1 commit only; all 7 acceptance queries + EMI math (₹1,650 exact) verified live; all 4 named regressions absent (grep + source read) |
| 4 | Catalogue | PASS (with caveat) | 539 products, `catalogueSource: "scraped"` confirmed via `/api/health`; `invertedMRP: 0` — brief's assumption of >0 doesn't hold for current data, noted |
| 5 | KB router + scope guard | PASS | 20/20 routing, 14/14 scope via direct `lib/kb.ts`/`lib/scope.ts` calls; escalation, hedge-preservation, language-match all re-verified live after fixes |
| 6 | LLM layer | PASS | Full matrix answers with both keys unset (HTTP 200 throughout); fallback chain confirmed live (Gemini 429 → Groq 200); markdown-stripping and grounding block confirmed in source |
| 7 | Design system | PASS | Zero MD3/hex/emoji hits; card render order confirmed live; focus-visible present on every interactive component (grep); dark mode intentionally removed per prior explicit request, not a gap |
| 8 | Vernacular | PASS | 44/44/44 EN/HI/BN key parity (script-checked, not just count); Bengali and Hindi screenshots taken this session, real glyphs confirmed; numerals are ASCII by design (matches i18n.ts's own tested templates and every acceptance-test query in every brief) |
| 9 | Voice | PARTIAL | Feature-detection, locale (`en-IN`/`hi-IN`/`bn-IN`), graceful degradation all verified by code + API presence; **live transcription NOT VERIFIED** — no microphone in this environment |
| 10 | Deployment | PASS | Live URL healthy, both env vars set (Vercel encrypted), full end-to-end query run live on phone-width viewport, deployed from a clean tree at local HEAD `760a563` |
| 11 | Data truth | PASS (with caveats) | No hardcoded ₹ in components (grep); PIN zones exact (713213→3-5d+installer, 781001→9-14d+no installer); zero-review and inverted-MRP guards correct but undemoable live (see §3) |
| 12 | Demo readiness | PASS | All 5 non-voice demo queries run consecutively in one continuous conversation, in order, correctly, including language switch mid-conversation and PIN re-prompt on a fresh query |

---

## 6. What I changed during this audit

1. `lib/prompt.ts` — added explicit rules forbidding the machine-cards LLM intro from
   claiming missing data or asking a clarifying question when the product list is already
   non-empty.
2. `app/api/chat/route.ts` — removed the catalogue-row augmentation from the KB-context
   grounding path (root cause of irrelevant items appearing in the price-list answer).
3. `components/Chat.tsx` — KB answers in Hindi/Bengali now always render verbatim (no LLM
   rephrase), matching the policy already applied to `verified: false` entries.

All three committed as `760a563` and deployed to production. No other files touched. No
silent fixes — each is listed here and was reported at the point it was found, above.

---

## 7. The three things most likely to go wrong on stage

1. **Gemini fails silently and Groq answers instead.** This already happens on every request
   right now (spend cap). It's invisible — the app just works — but if someone specifically
   asks "is that really Gemini," the honest answer is "it tries Gemini first, but it's
   currently hitting your account's spend cap, so Groq is answering — that fallback is the
   point of the architecture, not a bug." Don't get caught claiming it's Gemini.
2. **Someone asks to see the "no fake stars" or "no discount on bad MRP" feature live.**
   There is currently no product in the live catalogue that triggers either empty state. Say
   so plainly rather than searching for one on stage: "every product we pulled happens to
   already have real reviews and a sane MRP right now — the guard is in the code, I can show
   you the line, but I don't have a live example to click through today."
3. **Voice input doesn't pick up speech cleanly** (venue noise, permissions, browser support).
   Typing always works and is the instant fallback — say so before attempting the mic, not
   after it fails: "if the mic doesn't catch this over the room noise, I'll just type it."
