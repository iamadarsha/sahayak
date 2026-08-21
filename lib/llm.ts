/**
 * Provider abstraction: Gemini (primary) -> Groq (fallback) -> null (deterministic-only).
 * Model-fallback and reply-cleaning patterns lifted from the Shoe-Finder reference app's
 * api/chat.js (sendChatWithModelFallback / cleanReplyText), adapted to TypeScript.
 */
import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";

// Verified live against the current model list on 2026-08-22 — the brief's original
// names (gemini-2.0-flash, llama-3.3-70b-versatile, llama-3.1-8b-instant) have since
// been retired by their providers, which is exactly the failure mode this fallback
// chain exists to survive.
export const GEMINI_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"];
export const GROQ_MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface LlmResult {
  text: string;
  provider: "gemini" | "groq";
  model: string;
}

function shouldTryNextModel(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /404|not found|is not supported|unsupported|for API version|quota|429|rate.?limit/i.test(message);
}

export function cleanReplyText(reply: string): string {
  return String(reply || "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

async function tryGemini(
  systemInstruction: string,
  history: ChatTurn[],
  userMessage: string,
): Promise<LlmResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not set");
  const genAI = new GoogleGenerativeAI(key);

  let lastError: unknown;
  for (const modelName of GEMINI_MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName, systemInstruction });
      const chat = model.startChat({
        history: history.map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.content }],
        })),
      });
      const result = await chat.sendMessage(userMessage);
      return { text: cleanReplyText(result.response.text()), provider: "gemini", model: modelName };
    } catch (error) {
      lastError = error;
      console.warn(`[llm] gemini model ${modelName} failed:`, error);
      if (!shouldTryNextModel(error)) break;
    }
  }
  throw lastError ?? new Error("No compatible Gemini model available");
}

async function tryGroq(
  systemInstruction: string,
  history: ChatTurn[],
  userMessage: string,
): Promise<LlmResult> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY not set");
  const groq = new Groq({ apiKey: key });

  let lastError: unknown;
  for (const modelName of GROQ_MODELS) {
    try {
      const completion = await groq.chat.completions.create({
        model: modelName,
        messages: [
          { role: "system", content: systemInstruction },
          ...history.map((h) => ({ role: h.role, content: h.content }) as const),
          { role: "user", content: userMessage },
        ],
      });
      const text = completion.choices[0]?.message?.content ?? "";
      return { text: cleanReplyText(text), provider: "groq", model: modelName };
    } catch (error) {
      lastError = error;
      console.warn(`[llm] groq model ${modelName} failed:`, error);
      if (!shouldTryNextModel(error)) break;
    }
  }
  throw lastError ?? new Error("No compatible Groq model available");
}

/** Tries Gemini, then Groq, then gives up. Never throws — the deterministic engine
 * must keep working with zero LLM at all. */
export async function generateGrounded(
  systemInstruction: string,
  history: ChatTurn[],
  userMessage: string,
): Promise<LlmResult | null> {
  try {
    return await tryGemini(systemInstruction, history, userMessage);
  } catch (geminiError) {
    console.warn("[llm] all Gemini models failed, trying Groq:", geminiError);
    try {
      return await tryGroq(systemInstruction, history, userMessage);
    } catch (groqError) {
      console.warn("[llm] all providers failed, falling back to deterministic-only:", groqError);
      return null;
    }
  }
}

const EXTRACTION_PROMPT = `Return ONLY JSON, no prose, no markdown fences:
{"intent":"fodder|grass|water|milk|till|tool|null","animals":number|null,"landBigha":number|null,"power":"1ph|3ph|none|null","garden":boolean,"pincode":string|null}`;

/** Structured extraction fallback (brief §7.2) — used only when the deterministic
 * keyword parser found no intent. The caller MUST re-validate every field against
 * domain.ts's own allow-lists before use; this never writes to Need directly. */
export async function extractNeedJson(text: string): Promise<Record<string, unknown> | null> {
  const result = await generateGrounded(EXTRACTION_PROMPT, [], text);
  if (!result) return null;
  try {
    const match = result.text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}
