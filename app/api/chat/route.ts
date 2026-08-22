import { NextResponse } from "next/server";
import { generateGrounded, type ChatTurn } from "@/lib/llm";
import { buildGroundingBlock, buildSystemInstruction, buildKbSystemInstruction } from "@/lib/prompt";
import type { Lang } from "@/lib/i18n";
import type { CardData } from "@/lib/types";

function validatePayload(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return "Request body must be an object";
  const b = body as Record<string, unknown>;

  if (typeof b.userMessage !== "string" || b.userMessage.trim().length === 0) {
    return "userMessage must be a non-empty string";
  }
  if (b.userMessage.length > 500) return "userMessage must be at most 500 characters";
  if (!Array.isArray(b.messages)) return "messages must be an array";
  for (const m of b.messages) {
    if (typeof m !== "object" || m === null) return "each message must be an object";
    const msg = m as Record<string, unknown>;
    if (msg.role !== "user" && msg.role !== "assistant") return "message role must be user or assistant";
    if (typeof msg.content !== "string") return "message content must be a string";
  }
  if (!Array.isArray(b.cards)) return "cards must be an array";
  if (b.kbContext !== undefined && typeof b.kbContext !== "string") return "kbContext must be a string";
  return null;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validationError = validatePayload(body);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const { userMessage, messages, lang, cards, kbContext } = body as {
    userMessage: string;
    messages: ChatTurn[];
    lang: unknown;
    cards: CardData[];
    kbContext?: string;
  };
  const safeLang: Lang = lang === "hi" || lang === "bn" ? lang : "en";

  let systemInstruction: string;
  if (typeof kbContext === "string") {
    // Knowledge-base rephrase — the model may only reword this text, never add a fact.
    // No catalogue-row augmentation here: audited and found to attach irrelevant
    // products (a generic word like "products" matches a category slug like
    // "solar-products" as a substring) on top of an already-correct, curated KB
    // answer. The KB entry's own text is complete; nothing needs adding.
    systemInstruction = buildKbSystemInstruction(safeLang, kbContext);
  } else {
    const groundingBlock = buildGroundingBlock(cards);
    systemInstruction = buildSystemInstruction(safeLang, groundingBlock);
  }

  const result = await generateGrounded(systemInstruction, messages, userMessage);

  if (!result) {
    // No provider available or every model failed — the deterministic engine already
    // produced the correct answer (cards, or the verbatim KB text); the client keeps
    // its own text and never blocks on the LLM.
    return NextResponse.json({ reply: null, provider: "deterministic-only" });
  }

  return NextResponse.json({ reply: result.text, provider: result.provider, model: result.model });
}
