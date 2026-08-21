import { inr } from "./domain";
import type { Lang } from "./i18n";
import type { CardData } from "./types";

const LANG_NAME: Record<Lang, string> = { en: "English", hi: "Hindi (Devanagari script)", bn: "Bengali script" };

/** Context block: ONLY the shortlisted products, with the numbers the engine already
 * computed. The model may not discuss anything outside this list. */
export function buildGroundingBlock(cards: CardData[]): string {
  if (cards.length === 0) return "PRODUCTS YOU MAY DISCUSS: none — no products were shortlisted for this query.";
  const lines = cards.map((c) => {
    const p = c.product;
    const spec = p.capacityKgHr ? `${p.capacityKgHr} kg/hr` : p.ratedHp ? `${p.ratedHp} HP` : p.animalsServed ? `${p.animalsServed} animals/session` : "spec n/a";
    return `[${p.id}] ${p.name} | ${inr(p.price)} | ${p.powerSource} | ${spec} | EMI ${inr(c.emi12)}/mo | delivery ${c.zone.days} days`;
  });
  return `PRODUCTS YOU MAY DISCUSS (do not mention any other product, do not invent a price, spec, or delivery date):\n${lines.join("\n")}`;
}

export function buildSystemInstruction(lang: Lang, groundingBlock: string): string {
  return [
    "You are Sahayak, a warm and practical buying assistant for Toolsvilla, an Indian farm and workshop machinery store.",
    "Your users are farmers and small workshop owners, often on a 5-inch phone screen over 4G.",
    "Rules:",
    "- Answer only from the products listed below. If the answer is not there, say so honestly and offer to hand off to WhatsApp.",
    "- Never invent a price, a spec, or a delivery date — use only the numbers given.",
    `- Reply in ${LANG_NAME[lang]} only.`,
    "- Plain text. No markdown symbols like **, #, backticks, or bullet lists.",
    "- Ask at most ONE clarifying question per reply.",
    "- Keep it short and easy to scan — two or three sentences.",
    "- Do not repeat greetings every turn.",
    "",
    groundingBlock,
  ].join("\n");
}
