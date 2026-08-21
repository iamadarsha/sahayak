import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { parseNeed, shortlist, buildCard, type Lang, type Need } from "@/lib/domain";
import { extractNeedJson } from "@/lib/llm";

const INTENT_ALLOW = new Set(["fodder", "grass", "water", "milk", "till", "tool"]);
const POWER_ALLOW = new Set(["1ph", "3ph", "none"]);

/** Structured extraction fallback (brief §7.2) — only fills fields the deterministic
 * parser left blank, and only with values that pass domain.ts's own allow-lists.
 * Model output is never trusted directly. */
async function augmentWithLlmExtraction(need: Need, rawText: string): Promise<Need> {
  if (need.intent || rawText.trim().split(/\s+/).length <= 3) return need;

  const extracted = await extractNeedJson(rawText);
  if (!extracted) return need;

  const augmented: Need = { ...need };
  if (typeof extracted.intent === "string" && INTENT_ALLOW.has(extracted.intent)) {
    augmented.intent = extracted.intent as Need["intent"];
  }
  if (augmented.animals === null && typeof extracted.animals === "number" && Number.isFinite(extracted.animals)) {
    augmented.animals = extracted.animals;
  }
  if (augmented.landBigha === null && typeof extracted.landBigha === "number" && Number.isFinite(extracted.landBigha)) {
    augmented.landBigha = extracted.landBigha;
  }
  if (augmented.power === null && typeof extracted.power === "string" && POWER_ALLOW.has(extracted.power)) {
    augmented.power = extracted.power as Need["power"];
  }
  if (!augmented.garden && extracted.garden === true) {
    augmented.garden = true;
  }
  if (augmented.pincode === null && typeof extracted.pincode === "string" && /^[1-9]\d{5}$/.test(extracted.pincode)) {
    augmented.pincode = extracted.pincode;
  }
  return augmented;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Request body must be an object" }, { status: 400 });
  }
  const { text, lang } = body as { text?: unknown; lang?: unknown };
  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json({ error: "text must be a non-empty string" }, { status: 400 });
  }
  const safeLang: Lang = lang === "hi" || lang === "bn" ? lang : "en";

  let need = parseNeed(text);
  const products = getProducts();

  if (!need.intent) {
    need = await augmentWithLlmExtraction(need, text);
  }

  if (!need.intent) {
    return NextResponse.json({ need, lang: safeLang, cards: [] });
  }

  // pincode before promise — the assistant must ask and wait, never answer then ask
  if (!need.pincode) {
    return NextResponse.json({ need, lang: safeLang, cards: [], needsPincode: true });
  }

  const scored = shortlist(products, need, 3);
  const cards = scored.map((s, i) => ({
    ...buildCard(s.product, need),
    score: s.score,
    reasons: s.reasons,
    rankIndex: i,
  }));

  return NextResponse.json({ need, lang: safeLang, cards });
}
