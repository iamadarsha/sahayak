<div align="center">

# 🌾 Sahayak

### Toolsvilla's AI buying assistant — moved from a login-gated footer to the front door.

**Tell it the problem, not the product name — in English, Hindi, or Bengali, typed or spoken —**
**and it answers with the real monthly cost and the real delivery date, not a guess.**

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-sahayak--seven--rouge.vercel.app-1565C0?style=for-the-badge)](https://sahayak-seven-rouge.vercel.app)

<br/>

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript_strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-F55036?style=flat-square&logo=groq&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Trilingual](https://img.shields.io/badge/EN_·_हिं_·_বাং-trilingual-4A635E?style=flat-square)
![License](https://img.shields.io/badge/independent_prototype-not_affiliated_with_Toolsvilla-A45B00?style=flat-square)

</div>

<br/>

<div align="center">
  <img src="docs/screenshots/demo.gif" width="360" alt="Sahayak demo — asking about 8 buffaloes and getting a real, sourced recommendation" />
</div>

<br/>

---

## 📖 Table of contents

- [The problem](#the-problem)
- [What Sahayak does about it](#what-sahayak-does)
- [See it in three languages](#three-languages)
- [How the "brain" actually works](#how-it-works)
- [The rule that matters most](#the-rule)
- [Everything under the hood](#under-the-hood)
- [Tech stack](#tech-stack)
- [Running it yourself](#running-it)
- [Design decisions, and why](#design-decisions)
- [What's verified vs. what's a prototype](#verified-vs-prototype)
- [Project structure](#project-structure)
- [Disclaimer](#disclaimer)

<br/>

<a id="the-problem"></a>

## 🚨 The problem

Toolsvilla is India's largest online store for farm and workshop machinery — 50,000+
products, 3 lakh+ buyers. It already built an AI assistant. Here's where it lives:

> Open a product page → scroll past the specs → scroll past the usage guide → scroll
> past the maintenance schedule → find **"Ask AI"** at the very bottom → click it →
> **"Please log in to continue using the Ask AI feature."**

The single highest-intent moment on the entire site — a farmer who is *this close* to
buying — is gated behind a login wall, sits below the fold, and only speaks English, in a
market where most buyers are typing (or would rather speak) in Hindi or Bengali.

<br/>

<a id="what-sahayak-does"></a>

## ✅ What Sahayak does about it

Sahayak is that same idea, rebuilt as the **front door instead of the footer**:

| | Toolsvilla's "Ask AI" today | Sahayak |
|---|---|---|
| 🔒 Access | Login required | Nobody logs in, ever |
| 📍 Placement | Bottom of one product page | The first thing you see |
| 🌐 Language | English only | English, Hindi, Bengali — typed or **spoken** |
| 💰 Money talk | None on the page | Real EMI, real payback time, shown on every card |
| 🚚 Delivery | A date shown before you even say where you live | Asks your PIN code **first**, gives the honest window |
| ⭐ Reviews | Shows 3.5★ over "Reviews (0)" | Never shows a star rating on a zero-review product |
| 🤖 When it doesn't know | Silence | Says so honestly, offers a real human on WhatsApp |

It answers three completely different kinds of questions, and — this is the part that
actually took the engineering — **it knows which kind of question it's looking at before
it ever calls an AI model**:

1. **"Which machine do I need?"** → a sizing/ranking engine, pure math, zero AI risk
2. **"What's your return policy / is EMI available / what are TV Coins?"** → a 41-entry,
   hand-verified knowledge base (see [how the RAG system works](#how-it-works) below)
3. **"Who's the Prime Minister?" / "which pesticide should I use?"** → politely declined,
   in the user's own language, redirected to what Sahayak *can* help with

<br/>

<a id="three-languages"></a>

## 🗣️ See it in three languages

<table>
<tr>
<td width="33%" align="center"><b>English</b><br/><sub>Landing screen</sub></td>
<td width="33%" align="center"><b>हिंदी</b><br/><sub>Full recommendation, mid-conversation</sub></td>
<td width="33%" align="center"><b>বাংলা</b><br/><sub>Landing screen</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/01-landing-en.png" width="260" /></td>
<td><img src="docs/screenshots/05-cards-hi.png" width="260" /></td>
<td><img src="docs/screenshots/06-landing-bn.png" width="260" /></td>
</tr>
</table>

Devanagari and Bengali render as real, native glyphs everywhere — headings, buttons,
placeholders, generated AI prose, all of it. Not just body copy translated with the UI
chrome left in English, which is how most "trilingual" demos quietly cut corners.

<table>
<tr>
<td width="50%" align="center"><b>The money shot</b><br/><sub>Every number below is computed, never guessed</sub></td>
<td width="50%" align="center"><b>The knowledge base answering a real question</b><br/><sub>Sourced, chip-labelled, with follow-ups</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/02-cards-en.png" width="320" /></td>
<td><img src="docs/screenshots/03-kb-answer-en.png" width="320" /></td>
</tr>
</table>

<br/>

<a id="how-it-works"></a>

## 🧠 How the "brain" actually works, in plain English

The scary version of this feature is *"we bolted an LLM onto a chatbot and hoped it
wouldn't make things up."* That is not what happens here.

Think of Sahayak less like one AI, and more like **a strict receptionist in front of a
filing cabinet**, with the AI only allowed to touch the filing cabinet's contents:

```mermaid
flowchart TD
    A["🧑‍🌾 User asks something<br/>English · Hindi · Bengali"] --> B{"1️⃣ Is this even<br/>something we help with?"}
    B -- "no — politics, medicine,<br/>a competitor's price, a password" --> B1["🚫 Politely decline,<br/>in their language,<br/>redirect to what we CAN do"]
    B -- "yes" --> C{"2️⃣ Is this a<br/>'which machine' question?"}
    C -- "yes" --> D["🧮 Deterministic sizing engine<br/>pure math — herd size, land size,<br/>power supply → ranked machines"]
    D --> E["💳 EMI · payback · delivery zone<br/>computed by code, never by AI"]
    C -- "no" --> F{"3️⃣ Do we already have a<br/>verified written answer?<br/>(41-entry knowledge base)"}
    F -- "yes, confident match" --> G["📚 Retrieve the real,<br/>human-written answer"]
    F -- "no good match" --> H{"4️⃣ Does the catalogue<br/>mention this product?"}
    H -- "yes" --> I["🔎 Real catalogue rows,<br/>real prices"]
    H -- "no" --> J["🤝 Say so honestly,<br/>hand off to a real person<br/>on WhatsApp"]
    E --> K["✨ AI writes the SENTENCE"]
    G --> K
    I --> K
    K --> L["💬 Reply shown to user"]

    style B1 fill:#FBF0DC,stroke:#A45B00,color:#261A00
    style D fill:#D6E4F7,stroke:#0A62C9,color:#06285A
    style E fill:#D6E4F7,stroke:#0A62C9,color:#06285A
    style G fill:#E4F4EC,stroke:#0B7A4B,color:#06201B
    style I fill:#E4F4EC,stroke:#0B7A4B,color:#06201B
    style J fill:#FBF0DC,stroke:#A45B00,color:#261A00
    style K fill:#FFF,stroke:#7A5900,color:#261A00
```

This pattern — **look up the real answer first, and only let the AI decide how to phrase
it, never what the facts are** — is called **RAG: Retrieval-Augmented Generation**. It's
the industry-standard fix for the thing everyone worries about with AI chatbots: making
things up. Instead of asking the model *"what's Toolsvilla's return policy?"* and hoping
it remembers correctly (it doesn't — it has never seen Toolsvilla's actual policy pages),
Sahayak:

1. **Retrieves** the real, hand-verified policy text from a 41-entry knowledge base first
2. **Hands that text to the AI** and says *"reword this for tone, don't add anything"*
3. **Falls back to the retrieved text word-for-word** if the AI is unavailable, over quota,
   or tries to add something it shouldn't

The knowledge base itself is scored, not guessed at — every question is matched against
41 entries using weighted keyword overlap across all three languages simultaneously, with
a confidence threshold. Score too low, and Sahayak says *"I'm not sure"* instead of
answering — because a confident wrong policy answer is worse than an honest "I don't
know."

A **scope guard** runs before any of this, first. Ask about a competitor's price, crop
pesticide dosage, or how to bypass a safety guard, and it's declined outright — those
answers are worse than useless from a farm-equipment chatbot, so they're blocked by rule,
not by hoping the AI declines nicely.

<br/>

<a id="the-rule"></a>

## ⭐ The one rule that matters more than any other

> **The LLM writes prose. It never decides a number.**

A hallucinated delivery date is a refund. A hallucinated power-phase rating is a 58 kg
machine going back on a truck. So capacity math, EMI, payback time, delivery windows and
power-compatibility are **pure TypeScript functions**, unit-tested, with the AI only ever
allowed to explain *why* the engine picked what it picked — grounded in the exact numbers
the engine already computed, and explicitly forbidden from inventing a price, a spec, or
a date.

**If every AI provider is down, rate-limited, or the API key is missing entirely, the app
does not degrade to an error page — it falls back to templated, human-written reasoning
and keeps recommending real machines with real prices.** Nothing about the core function
depends on an LLM being reachable. This was tested by literally unsetting both API keys
and re-running the full acceptance suite.

<br/>

<a id="under-the-hood"></a>

## ⚙️ Everything under the hood

<details>
<summary><b>Click to expand — the deterministic sizing engine</b></summary>

<br/>

`lib/domain.ts` parses free-text in three languages into a structured need (`{ intent,
animals, landBigha, power, garden, pincode }`), then ranks the live catalogue against it
with hard constraints:

- A herd of 5+ animals with power available never gets a hand-cranked chaff cutter
- A milking machine that needs two rounds to cover the herd never outranks one that does
  it in one
- "For my garden" filters out the 52cc petrol brush cutter someone doesn't need and can't
  comfortably hold
- A three-phase machine is **blocked outright** for a single-phase household — this was
  the single most-returned mismatch on the real site
- Discount percentage carries **zero ranking weight** — Toolsvilla's MRPs are inflated
  (31–37% "off" is the catalogue norm), so it would just reward whichever SKU has the
  most optimistic MRP

Two Hindi-language traps are deliberately guarded against and covered by regression
tests: `'जल'` (water) is a *substring* of `'बिजली'` (electricity) — include it carelessly
in the water-keyword list and every Hindi electricity question silently routes to water
pumps. It's excluded, on purpose, forever.

</details>

<details>
<summary><b>Click to expand — the 41-entry knowledge base + scope guard</b></summary>

<br/>

Each of the 41 entries carries a `verified` flag. 28 are grounded in a real Toolsvilla
page, filing, or store listing. 13 are clearly-labelled prototype proposals (EMI terms,
installation-partner coverage, PIN-code delivery windows) — and for those, **the AI is
never allowed to rephrase them at all**, because a model asked to shorten "I can't
promise a figure, the exact share is set by your state" reliably compresses that
uncertainty away into a confident claim. Verbatim-only, no exceptions, for anything
unverified.

The scope guard runs on two mechanisms:
- **Literal triggers** — a fixed list of terms (competitor names, medical/dosage words,
  "remove the guard") that refuse outright
- **Paired patterns** — a topic word *plus* a risk word, both required, so "do you sell
  pesticides" (a real catalogue question) doesn't get caught by the same net as "which
  pesticide should I use on my paddy" (a dosage question no chatbot should answer)

</details>

<details>
<summary><b>Click to expand — the LLM layer</b></summary>

<br/>

Gemini is tried first, across four model names in order. If every one fails — quota,
billing cap, a retired model name — it falls through to Groq automatically, tried across
two more model names. If *that* also fails, the deterministic/templated answer is served
instead, with zero error shown to the user. Reply text is stripped of markdown symbols
before display, because a farmer reading this on a five-inch screen doesn't need `**bold**`
syntax leaking through.

</details>

<details>
<summary><b>Click to expand — voice input</b></summary>

<br/>

Feature-detects `SpeechRecognition`/`webkitSpeechRecognition`, sets the recognition
locale per active language (`en-IN` / `hi-IN` / `bn-IN`), and degrades gracefully with a
disabled mic and a plain-language explanation on Safari/Firefox, which don't support the
API. Typing always works, everywhere, as the instant fallback.

</details>

<br/>

<a id="tech-stack"></a>

## 🛠️ Tech stack

<div align="center">

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 16**, App Router | Same stack as the reference design system — zero translation cost on the part that matters |
| Language | **TypeScript**, `strict` | Every number on screen is typed end-to-end from engine to card |
| Styling | **Tailwind v4** | Apple HIG token system — semantic colour roles, no raw hex in components |
| AI | **Gemini** → **Groq** fallback | Two independent providers; the app works with *neither* configured |
| Hosting | **Vercel** | Serverless API routes, zero infra to manage |
| Database | **None** | No DB, no vector store, no auth — the catalogue is a JSON file, refreshed by a scraper |

</div>

<br/>

<a id="running-it"></a>

## 🚀 Running it yourself

```bash
git clone <this-repo>
cd sahayak
npm install
cp .env.local.example .env.local   # optional: add GEMINI_API_KEY / GROQ_API_KEY
npm run dev
```

Open `http://localhost:3000` — **it works with zero API keys.** `/api/recommend` is
fully deterministic; set `GEMINI_API_KEY` to get natural-language "why" prose layered on
top of the same numbers.

```bash
npm test          # 38/38 — routing, scope guard, engine passthrough
npm run build     # zero type errors, strict mode
```

<details>
<summary>Re-scraping the live catalogue</summary>

<br/>

```bash
node scripts/scrape-toolsvilla.mjs --debug --limit 3 --only food-processing/dairy/chaff-cutter
node scripts/scrape-toolsvilla.mjs --pages 3 --concurrency 10   # ~500+ products, 44 categories
node scripts/enrich-catalog.mjs
```

`lib/catalog.ts` loads the scraped catalogue if present, else falls back to a
hand-verified 73-SKU seed set — the app never crashes because scraping failed. This build
ships with a live pull: **539 real SKUs across 44 categories**, straight from
toolsvilla.com.

</details>

<br/>

<a id="design-decisions"></a>

## 💡 Design decisions, and why

- **No stars on zero-review products.** Toolsvilla's live site shows "3.5★" directly
  above "Reviews & Ratings (0)". Sahayak refuses to copy that — the rating block is
  hidden whenever `ratingCount === 0`, replaced with an honest "No reviews yet — be the
  first."
- **PIN code before promise.** The assistant asks for a PIN code and *waits* before
  showing any card — never a delivery estimate followed by a request for the address that
  should have determined it.
- **Honest "no installer in your area."** Rather than promising service coverage
  everywhere, the delivery-zone model is explicit about install-partner gaps in the
  north-east and J&K/Ladakh — labelled as an estimate, never a guarantee.
- **The LLM never computes a number, anywhere, for any reason.** Not for the sizing
  engine's cards, and not for the knowledge base's policy answers either.

<br/>

<a id="verified-vs-prototype"></a>

## 🔍 What's verified vs. what's a prototype

| | Verified | Prototype |
|---|---|---|
| Return policy, warranty, GST invoicing, payment methods | ✅ | |
| The catalogue itself (539 live SKUs, prices, specs) | ✅ | |
| EMI availability, exact interest rate, TV Coins value | | 🧪 clearly hedged in-answer, never rephrased by AI |
| PIN-code delivery windows, installation-partner coverage | | 🧪 modelled from public patterns, labelled as estimates |

<br/>

<a id="project-structure"></a>

## 📁 Project structure

```
sahayak/
├── app/
│   ├── page.tsx                  the single screen — Landing ⇄ Chat
│   └── api/
│       ├── recommend/route.ts    the 5-stage router (scope → engine → KB → catalogue → fallback)
│       ├── chat/route.ts         LLM grounding — rephrase only, never invent
│       └── health/route.ts       { ok, catalogueCount, provider }
├── components/
│   ├── Chat.tsx                  message list, escalation tracking, language routing
│   ├── MachineCard.tsx           the money shot — every number traced to buildCard()
│   ├── KbAnswer.tsx              sourced answer bubble + follow-up chips
│   └── VoiceButton.tsx           Web Speech API, graceful degradation
├── lib/
│   ├── domain.ts                 sizing engine — parsing, ranking, EMI, zones (unit-tested)
│   ├── kb.ts                     knowledge-base retrieval algorithm
│   ├── scope.ts                  the scope guard
│   └── llm.ts                    Gemini → Groq → deterministic fallback chain
├── data/
│   ├── toolsvilla-catalog.json   539 live-scraped SKUs
│   └── knowledge-base.json       41 trilingual, sourced Q&A entries
└── lib/kb.test.ts                38 tests — routing, scope, engine passthrough
```

<br/>

<a id="disclaimer"></a>

## ⚠️ Disclaimer

This is an **independent prototype**, not affiliated with, endorsed by, or built in
partnership with Toolsvilla. Product data (names, prices, specs) is scraped from
Toolsvilla's public catalogue pages for demonstration purposes only.

<br/>

<div align="center">

*"This shop will not cheat me" — the design brief's entire emotional target,*
*and the reason every honest disclosure here is a feature, not an apology.*

</div>
