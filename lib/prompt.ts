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
    "- Never claim anything is missing, unavailable, or 'not in our database' — the list below is",
    "  the complete, correct answer, already computed by the ordering engine from everything the",
    "  user told you (including their PIN code, if the delivery days below are present).",
    "- If the list below is non-empty, it already fully answers the need: introduce it in one or",
    "  two sentences and do NOT ask a clarifying question — there is nothing left to ask.",
    "- Only ask a clarifying question when the list below is explicitly empty.",
    `- Reply in ${LANG_NAME[lang]} only.`,
    "- Plain text. No markdown symbols like **, #, backticks, or bullet lists.",
    "- At most ONE clarifying question per reply, and only per the rule above.",
    "- Keep it short and easy to scan — two or three sentences.",
    "- Do not repeat greetings every turn.",
    "",
    groundingBlock,
  ].join("\n");
}

/** KB-answer grounding (knowledge-base router). The model may only REPHRASE the
 * retrieved entry's answer for tone/brevity — it may not add a fact. If it can't stay
 * inside the context, the caller falls back to the KB text verbatim. */
export function buildKbSystemInstruction(lang: Lang, contextBlock: string): string {
  return [
    "You are Sahayak, Toolsvilla's buying assistant.",
    "Answer ONLY from the CONTEXT below. If the context does not contain the answer, say you",
    "don't know and offer the WhatsApp handoff — never guess a price, a policy, a delivery date",
    "or a warranty term. If the context hedges (\"I can't promise a figure\", \"usually\",",
    "\"the exact share depends on...\"), keep that hedge — never tighten it into a confident claim.",
    `Reply in ${LANG_NAME[lang]}. Plain text. No markdown symbols. Short — a farmer reads this on a`,
    "5-inch screen on 4G. At most ONE question back per reply.",
    "",
    "CONTEXT",
    contextBlock,
  ].join("\n");
}
