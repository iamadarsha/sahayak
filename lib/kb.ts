/**
 * Knowledge-base retrieval — stages 3 and 4 of the router (see lib/scope.ts for
 * stage 1, and app/api/recommend/route.ts for how the stages are ordered).
 *
 * The scoring algorithm is implemented literally from knowledge-base.json's own
 * `retrieval.algorithm` field. Every clause exists because a test failed without it
 * — do not simplify it.
 */
import kbData from "@/data/knowledge-base.json";
import type { CatalogProduct } from "./catalog";
import { emiPerMonth, inr } from "./domain";
import type { Lang } from "./i18n";

export interface KbEntry {
  id: string;
  category: string;
  verified: boolean;
  source: string | null;
  keywords: string[];
  q: Record<Lang, string[]>;
  a: Record<Lang, string>;
  followUp: string[] | null;
  specificity: number;
}

export const ENTRIES = (kbData as unknown as { entries: KbEntry[] }).entries;

const THRESHOLD = (kbData as unknown as { retrieval: { threshold: number } }).retrieval.threshold;

/** Lowercase, strip punctuation, keep Devanagari (U+0900-U+097F) and Bengali
 * (U+0980-U+09FF) so trilingual keywords still tokenise correctly. */
export const normalize = (s: string) => s.toLowerCase().replace(/[^\w\sऀ-ॿঀ-৿]/g, " ");

const STOPWORDS = new Set([
  // English
  "what", "who", "how", "does", "do", "did", "will", "would", "should", "could",
  "can", "your", "you", "the", "this", "that", "these", "those", "with", "have",
  "has", "for", "and", "are", "was", "were", "about", "much", "many", "when",
  "where", "which", "there", "their", "them", "from", "into", "than", "then",
  "please", "kindly", "give", "tell", "need", "want",
  // Hindi (romanised + Devanagari)
  "kaise", "kaisa", "kaisi", "kitna", "kitni", "kitne", "kaun", "kaunsa",
  "क्या", "कैसे", "कैसा", "कैसी", "कितना", "कितनी", "कितने", "कौन", "कौनसा",
  "आपके", "आपका", "आपकी", "मुझे", "हमें", "इसका", "इसकी", "इसके", "होगा", "होगी",
  // Bengali
  "কীভাবে", "কেমন", "কতটা", "কতদিন", "আপনার", "আমার", "আমাদের", "হবে", "পাব",
]);

const significantWords = (s: string): string[] =>
  normalize(s)
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));

/** Clause (a)+(b): longest-keyword-first, non-overlapping, 2 + min(len,20)/20 each. */
function scoreKeywords(normQuery: string, keywords: string[]): number {
  const sorted = [...keywords]
    .map((kw) => normalize(kw).trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const claimed: Array<[number, number]> = [];
  let score = 0;
  for (const kw of sorted) {
    const idx = normQuery.indexOf(kw);
    if (idx === -1) continue;
    const span: [number, number] = [idx, idx + kw.length];
    const overlaps = claimed.some(([s, e]) => span[0] < e && span[1] > s);
    if (overlaps) continue;
    claimed.push(span);
    score += 2 + Math.min(kw.length, 20) / 20;
  }
  return score;
}

/** Clause (c): every question variant in every language, independently. */
function scoreQuestionVariants(normQuery: string, entry: KbEntry): number {
  const allVariants = [...entry.q.en, ...entry.q.hi, ...entry.q.bn];
  let score = 0;
  for (const variant of allVariants) {
    const sig = significantWords(variant);
    if (sig.length < 2) continue;
    const matched = sig.filter((w) => normQuery.includes(w));
    const pct = matched.length / sig.length;
    if (pct >= 0.6) score += 3;
    else if (matched.length >= 2) score += 1.5;
  }
  return score;
}

function scoreEntry(normQuery: string, entry: KbEntry): number {
  return scoreKeywords(normQuery, entry.keywords) + scoreQuestionVariants(normQuery, entry);
}

export interface KbMatch {
  entry: KbEntry;
  score: number;
}

/** Clause (d)+(e): tiebreak on specificity within 1.5 points, threshold 2.0. Never
 * returns an entry below threshold. */
export function retrieveKbAnswer(query: string): KbMatch | null {
  const normQuery = normalize(query);
  const scored = ENTRIES.map((entry) => ({ entry, score: scoreEntry(normQuery, entry) }));
  scored.sort((a, b) => b.score - a.score);

  const top = scored[0];
  if (!top || top.score < THRESHOLD) return null;

  const contenders = scored.filter((s) => top.score - s.score <= 1.5);
  contenders.sort((a, b) => b.entry.specificity - a.entry.specificity || b.score - a.score);
  return contenders[0];
}

const ADJACENT_CATEGORY: Record<string, string[]> = {
  meta: ["catalogue", "company"],
  catalogue: ["money", "delivery"],
  money: ["catalogue", "returns"],
  delivery: ["support", "returns"],
  returns: ["delivery", "money"],
  orders: ["returns", "delivery"],
  support: ["delivery", "catalogue"],
  company: ["catalogue", "meta"],
  seller: ["company", "catalogue"],
};

export interface FollowUp {
  id: string;
  label: string;
}

/** The dataset's own `followUp` field is null on every entry, so chips are derived:
 * same category first, then an adjacent category if that pool is too small. */
export function getFollowUps(entry: KbEntry, lang: Lang, count = 3): FollowUp[] {
  const pool: KbEntry[] = ENTRIES.filter((e) => e.id !== entry.id && e.category === entry.category);
  if (pool.length < count) {
    for (const cat of ADJACENT_CATEGORY[entry.category] ?? []) {
      for (const e of ENTRIES) {
        if (e.id !== entry.id && e.category === cat && !pool.includes(e)) pool.push(e);
      }
    }
  }
  return pool.slice(0, count).map((e) => ({ id: e.id, label: e.q[lang][0] }));
}

const CATALOGUE_INTRO: Record<Lang, string> = {
  en: "Here's what's in the catalogue for that:",
  hi: "इससे जुड़ा कैटलॉग में यह मिला:",
  bn: "এই বিষয়ে ক্যাটালগে যা পাওয়া গেল:",
};

/** Stage 4 — a plain name/category match against the live catalogue, for a product
 * question the KB doesn't have a canned answer for. Real names and prices only. */
export function catalogueLookup(query: string, products: CatalogProduct[], lang: Lang): string | null {
  const words = significantWords(query);
  if (words.length === 0) return null;

  const matches = products
    .filter((p) => {
      const hay = normalize(`${p.name} ${p.category}`);
      return words.some((w) => hay.includes(w));
    })
    .slice(0, 3);
  if (matches.length === 0) return null;

  const lines = matches.map((p) => {
    const emi = p.price >= 5000 ? `, EMI ${inr(emiPerMonth(p.price))}/mo` : "";
    return `${p.name} — ${inr(p.price)}${emi}`;
  });
  return `${CATALOGUE_INTRO[lang]}\n${lines.join("\n")}`;
}
