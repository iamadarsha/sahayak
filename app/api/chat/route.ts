import { NextResponse } from "next/server";
import { generateGrounded, type ChatTurn } from "@/lib/llm";
import { buildGroundingBlock, buildSystemInstruction } from "@/lib/prompt";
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

  const { userMessage, messages, lang, cards } = body as {
    userMessage: string;
    messages: ChatTurn[];
    lang: unknown;
    cards: CardData[];
  };
  const safeLang: Lang = lang === "hi" || lang === "bn" ? lang : "en";

  const groundingBlock = buildGroundingBlock(cards);
  const systemInstruction = buildSystemInstruction(safeLang, groundingBlock);

  const result = await generateGrounded(systemInstruction, messages, userMessage);

  if (!result) {
    // No provider available or every model failed — the deterministic engine already
    // produced correct cards; the client keeps its templated reason text.
    return NextResponse.json({ reply: null, provider: "deterministic-only" });
  }

  return NextResponse.json({ reply: result.text, provider: result.provider, model: result.model });
}
