import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { parseNeed, shortlist, buildCard, type Lang } from "@/lib/domain";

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

  const need = parseNeed(text);
  const products = getProducts();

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
