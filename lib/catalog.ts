import { readFileSync } from "fs";
import path from "path";
import type { Product } from "./domain";

/** Seed rows carry a couple of fields the deterministic engine doesn't need but the
 * UI does (category-page fallback for unverified product URLs). */
export interface CatalogProduct extends Product {
  urlVerified?: boolean;
}

interface CatalogFile {
  generatedAt?: string;
  source?: string;
  count?: number;
  products: CatalogProduct[];
}

interface LoadedCatalog {
  products: CatalogProduct[];
  source: "scraped" | "seed";
}

let cached: LoadedCatalog | null = null;

function readCatalogFile(fileName: string): CatalogFile | null {
  try {
    const filePath = path.join(process.cwd(), "data", fileName);
    const raw = readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as CatalogFile;
  } catch {
    return null;
  }
}

/** Loads the scraped catalogue if present, else the 73-SKU seed catalogue. Memoised
 * per server instance — the app must never crash because scraping failed. */
export function loadCatalog(): LoadedCatalog {
  if (cached) return cached;

  const scraped = readCatalogFile("toolsvilla-catalog.json");
  if (scraped && Array.isArray(scraped.products) && scraped.products.length > 0) {
    cached = { products: scraped.products, source: "scraped" };
    console.log(`[catalog] loaded ${scraped.products.length} products from toolsvilla-catalog.json`);
    return cached;
  }

  const seed = readCatalogFile("seed-catalog.json");
  if (seed && Array.isArray(seed.products)) {
    cached = { products: seed.products, source: "seed" };
    console.log(`[catalog] loaded ${seed.products.length} products from seed-catalog.json (fallback)`);
    return cached;
  }

  console.warn("[catalog] no catalogue file found — serving an empty catalogue");
  cached = { products: [], source: "seed" };
  return cached;
}

export function getProducts(): CatalogProduct[] {
  return loadCatalog().products;
}
