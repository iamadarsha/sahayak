import { NextResponse } from "next/server";
import { loadCatalog } from "@/lib/catalog";

export async function GET() {
  const { products, source } = loadCatalog();
  return NextResponse.json({
    ok: true,
    catalogueCount: products.length,
    catalogueSource: source,
    provider: process.env.GEMINI_API_KEY
      ? "gemini"
      : process.env.GROQ_API_KEY
        ? "groq"
        : "deterministic-only",
  });
}
