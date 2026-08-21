#!/usr/bin/env node
/**
 * Toolsvilla catalogue scraper — zero dependencies, Node 18+.
 *
 * WHY THIS WORKS: Toolsvilla product detail pages are server-rendered and embed a
 * complete schema.org Product block in <script type="application/ld+json">, including
 * sku, name, description, brand, price, availability, aggregateRating, shipping,
 * return policy and an additionalProperty[] array that holds the full spec sheet.
 * We never parse the DOM for data — we read the JSON-LD. That is why this is robust.
 *
 * Category listing pages embed an ItemList JSON-LD with product URLs, and paginate
 * with ?page=N.
 *
 * USAGE
 *   node scripts/scrape-toolsvilla.mjs --debug --limit 3      # smoke test first, ALWAYS
 *   node scripts/scrape-toolsvilla.mjs --pages 3 --concurrency 10
 *   node scripts/scrape-toolsvilla.mjs --only farm/sprayers,pump/domestic
 *
 * OUTPUT
 *   data/toolsvilla-catalog.json   { generatedAt, count, categories[], products[] }
 *   data/scrape-report.json        per-category counts + failures, for debugging
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://www.toolsvilla.com';
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

// ── CLI ────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const flag = (n, d) => {
  const i = argv.indexOf(`--${n}`);
  return i === -1 ? d : argv[i + 1];
};
const DEBUG = argv.includes('--debug');
const PAGES = Number(flag('pages', 3));
const CONC = Number(flag('concurrency', 10));
const LIMIT = Number(flag('limit', 0));
const ONLY = flag('only', '');
const OUT = flag('out', 'data/toolsvilla-catalog.json');

// ── Category tree (verified live on 21 Aug 2026) ───────────────────────────
const CATEGORIES = [
  // Farm & Garden
  { path: 'farm/special-farm-tools',            vertical: 'farm',  intent: 'general' },
  { path: 'farm/garden-hand-tools',             vertical: 'farm',  intent: 'garden' },
  { path: 'farm/landscaping/chainsaw',          vertical: 'farm',  intent: 'cutting' },
  { path: 'farm/landscaping/earth-auger',       vertical: 'farm',  intent: 'digging' },
  { path: 'farm/landscaping/lawn-mower',        vertical: 'farm',  intent: 'grass' },
  { path: 'farm/landscaping/leaf-blower',       vertical: 'farm',  intent: 'garden' },
  { path: 'farm/landscaping/trimmers',          vertical: 'farm',  intent: 'grass' },
  { path: 'farm/brush-paddy-crop-cutter/machine', vertical: 'farm', intent: 'grass' },
  { path: 'farm/brush-paddy-crop-cutter/spares', vertical: 'farm', intent: 'spare' },
  { path: 'farm/sprayers/mist-blower',          vertical: 'farm',  intent: 'spray' },
  { path: 'farm/sprayers/power-sprayers',       vertical: 'farm',  intent: 'spray' },
  { path: 'farm/sprayers/agriculture',          vertical: 'farm',  intent: 'spray' },
  { path: 'farm/sprayers/garden-sprayers',      vertical: 'farm',  intent: 'spray' },
  { path: 'farm/sprayers/htp-pump',             vertical: 'farm',  intent: 'spray' },
  { path: 'farm/cultivator-tiller-weeder',      vertical: 'farm',  intent: 'till' },
  { path: 'farm/fogging-machine',               vertical: 'farm',  intent: 'spray' },
  { path: 'farm/solar-products',                vertical: 'farm',  intent: 'power' },
  { path: 'farm/water-pump-machine',            vertical: 'farm',  intent: 'water' },
  { path: 'farm/harvester',                     vertical: 'farm',  intent: 'harvest' },
  { path: 'farm/pipes-sprinklers',              vertical: 'farm',  intent: 'water' },
  // Pumps & Motors
  { path: 'pump/domestic/monoblock',            vertical: 'pump',  intent: 'water' },
  { path: 'pump/domestic/open-well',            vertical: 'pump',  intent: 'water' },
  { path: 'pump/domestic/booster-pump',         vertical: 'pump',  intent: 'water' },
  { path: 'pump/industrial/submersible',        vertical: 'pump',  intent: 'water' },
  { path: 'pump/industrial/dewatering',         vertical: 'pump',  intent: 'water' },
  { path: 'pump/motors-engines/motor',          vertical: 'pump',  intent: 'power' },
  { path: 'pump/motors-engines/engine',         vertical: 'pump',  intent: 'power' },
  // Food processing / dairy
  { path: 'food-processing/dairy/milking-machine', vertical: 'dairy', intent: 'milk' },
  { path: 'food-processing/dairy/chaff-cutter',    vertical: 'dairy', intent: 'fodder' },
  { path: 'food-processing/dairy/others',          vertical: 'dairy', intent: 'milk' },
  { path: 'food-processing/grinder-milling',    vertical: 'food',  intent: 'process' },
  { path: 'food-processing/cutting-machine',    vertical: 'food',  intent: 'process' },
  { path: 'food-processing/dehusking-peeling',  vertical: 'food',  intent: 'process' },
  { path: 'food-processing/juicer-machine',     vertical: 'food',  intent: 'process' },
  { path: 'food-processing/packaging/foot-sealer',   vertical: 'food', intent: 'pack' },
  { path: 'food-processing/packaging/band-sealer',   vertical: 'food', intent: 'pack' },
  { path: 'food-processing/packaging/vacuum-sealer', vertical: 'food', intent: 'pack' },
  // Workshop
  { path: 'workshop/power-tool/drills',         vertical: 'workshop', intent: 'tool' },
  { path: 'workshop/power-tool/cutter',         vertical: 'workshop', intent: 'tool' },
  { path: 'workshop/power-tool/grinders',       vertical: 'workshop', intent: 'tool' },
  { path: 'workshop/power-tool/cordless',       vertical: 'workshop', intent: 'tool' },
  { path: 'workshop/welding/welding-machine',   vertical: 'workshop', intent: 'weld' },
  { path: 'workshop/compressor/air-compressor', vertical: 'workshop', intent: 'tool' },
  { path: 'workshop/construction/generator',    vertical: 'workshop', intent: 'power' },
  { path: 'workshop/cleaning/polishing-machine', vertical: 'workshop', intent: 'clean' },
];

// ── HTTP ───────────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: {
          'user-agent': UA,
          accept: 'text/html,application/xhtml+xml',
          'accept-language': 'en-IN,en;q=0.9',
        },
        redirect: 'follow',
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (i === tries - 1) {
        if (DEBUG) console.warn(`  ! ${url} -> ${err.message}`);
        return null;
      }
      await sleep(500 * (i + 1));
    }
  }
  return null;
}

// ── JSON-LD extraction ─────────────────────────────────────────────────────
function extractLdJson(html) {
  const out = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      const parsed = JSON.parse(m[1].trim());
      // handle @graph and top-level arrays
      if (Array.isArray(parsed)) out.push(...parsed);
      else if (parsed['@graph']) out.push(...parsed['@graph']);
      else out.push(parsed);
    } catch { /* malformed block, skip */ }
  }
  return out;
}

const typeOf = (n) => {
  const t = n && n['@type'];
  return Array.isArray(t) ? t.map(String) : t ? [String(t)] : [];
};
const isType = (n, t) => typeOf(n).some((x) => x.toLowerCase() === t.toLowerCase());

// ── Listing page → product URLs ────────────────────────────────────────────
function productUrlsFromListing(html) {
  const urls = new Set();

  // Strategy 1 (preferred): ItemList JSON-LD
  for (const node of extractLdJson(html)) {
    if (!isType(node, 'ItemList')) continue;
    for (const el of node.itemListElement || []) {
      const u = el?.url || el?.item?.url || (typeof el?.item === 'string' ? el.item : null);
      if (u) urls.add(new URL(u, BASE).href);
    }
  }

  // Strategy 2 (fallback): root-level product slugs in hrefs.
  // Toolsvilla PDPs live at /{slug} — exclude known non-product prefixes.
  if (urls.size === 0) {
    const re = /href=["'](?:https:\/\/www\.toolsvilla\.com)?\/([a-z0-9][a-z0-9-]{6,120})["']/gi;
    const skip = /^(category|page|account|dp|videos|search|cart|checkout|blog|api|seller|brand|login|register)$/i;
    let m;
    while ((m = re.exec(html))) {
      const slug = m[1];
      if (skip.test(slug) || !slug.includes('-')) continue;
      urls.add(`${BASE}/${slug}`);
    }
  }

  return [...urls];
}

// ── PDP → product record ───────────────────────────────────────────────────
function num(v) {
  if (v == null) return null;
  const n = Number(String(v).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}
const first = (v) => (Array.isArray(v) ? v[0] : v);

function parseProduct(html, url, cat) {
  const nodes = extractLdJson(html);
  const p = nodes.find((n) => isType(n, 'Product'));
  if (!p) return null;

  const offer = first(p.offers) || {};
  const price = num(offer.price);
  if (!price) return null;

  // MRP: try common fields, then fall back to scraping the struck-through price.
  let mrp =
    num(offer.highPrice) ||
    num(offer.priceSpecification?.price) ||
    null;
  if (!mrp) {
    const m = html.match(/MRP\s*:?\s*&#8377;|MRP\s*:?\s*₹\s*([0-9,]+)/i);
    if (m && m[1]) mrp = num(m[1]);
  }

  const specs = {};
  for (const ap of [].concat(p.additionalProperty || [])) {
    if (ap?.name) specs[String(ap.name).trim()] = String(ap.value ?? '').trim();
  }

  const breadcrumb = nodes.find((n) => isType(n, 'BreadcrumbList'));
  const crumbs = []
    .concat(breadcrumb?.itemListElement || [])
    .map((c) => c?.name)
    .filter(Boolean);

  const images = [].concat(p.image || []).filter((x) => typeof x === 'string');
  const rating = p.aggregateRating || {};
  const ratingCount = num(rating.ratingCount) || 0;

  const desc = String(p.description || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    id: String(p.sku || url.split('/').pop()),
    sku: p.sku || null,
    slug: url.split('/').pop(),
    url,
    name: String(p.name || '').trim(),
    brand: (p.brand && (p.brand.name || p.brand)) || 'Generic',
    price,
    mrp: mrp && mrp > price ? mrp : null,
    discountPct: mrp && mrp > price ? Math.round((1 - price / mrp) * 100) : 0,
    currency: offer.priceCurrency || 'INR',
    inStock: /InStock/i.test(String(offer.availability || '')),
    seller: offer.seller?.name || 'Toolsvilla',
    // IMPORTANT: Toolsvilla shows a default star value even when ratingCount is 0.
    // We keep the raw values and let the app decide — never render stars when count===0.
    ratingValue: ratingCount > 0 ? Number(rating.ratingValue) || null : null,
    ratingCount,
    image: images[0] || null,
    images: images.slice(0, 6),
    description: desc.slice(0, 1800),
    specs,
    breadcrumbs: crumbs,
    category: cat.path,
    vertical: cat.vertical,
    intent: cat.intent,
    // derived, filled by enrich.mjs — kept here so the schema is stable
    powerSource: null,
    capacity: null,
  };
}

// ── Concurrency helper ─────────────────────────────────────────────────────
async function pool(items, size, worker) {
  const out = [];
  let i = 0;
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return out;
}

// ── Main ───────────────────────────────────────────────────────────────────
async function main() {
  const cats = ONLY
    ? CATEGORIES.filter((c) => ONLY.split(',').map((s) => s.trim()).includes(c.path))
    : CATEGORIES;

  console.log(`Toolsvilla scraper · ${cats.length} categories · ${PAGES} page(s) each · concurrency ${CONC}`);

  const report = [];
  const seen = new Set();
  const products = [];

  for (const cat of cats) {
    const urls = new Set();
    for (let page = 1; page <= PAGES; page++) {
      const listUrl = page === 1
        ? `${BASE}/category/${cat.path}`
        : `${BASE}/category/${cat.path}?page=${page}`;
      const html = await get(listUrl);
      if (!html) break;
      const found = productUrlsFromListing(html);
      if (DEBUG) console.log(`  ${listUrl} -> ${found.length} urls`);
      if (found.length === 0) break;
      found.forEach((u) => urls.add(u));
      await sleep(150);
    }

    let list = [...urls].filter((u) => !seen.has(u));
    list.forEach((u) => seen.add(u));
    if (LIMIT) list = list.slice(0, LIMIT);

    const got = await pool(list, CONC, async (u) => {
      const html = await get(u);
      if (!html) return null;
      try {
        return parseProduct(html, u, cat);
      } catch (err) {
        if (DEBUG) console.warn(`  ! parse ${u}: ${err.message}`);
        return null;
      }
    });

    const ok = got.filter(Boolean);
    products.push(...ok);
    report.push({ category: cat.path, urls: list.length, parsed: ok.length });
    console.log(`✓ ${cat.path.padEnd(44)} ${String(ok.length).padStart(4)} / ${list.length}`);

    if (DEBUG && ok.length) {
      console.log('  sample:', JSON.stringify({ ...ok[0], description: ok[0].description.slice(0, 90) }, null, 2).slice(0, 1200));
    }
  }

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(
    OUT,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: BASE,
        count: products.length,
        categories: cats.map((c) => c.path),
        products,
      },
      null,
      1
    )
  );
  await fs.writeFile('data/scrape-report.json', JSON.stringify(report, null, 2));

  const withSpecs = products.filter((p) => Object.keys(p.specs).length > 0).length;
  console.log(`\nWrote ${products.length} products -> ${OUT}`);
  console.log(`  with spec sheets: ${withSpecs}`);
  console.log(`  in stock:         ${products.filter((p) => p.inStock).length}`);
  console.log(`  with real ratings:${products.filter((p) => p.ratingCount > 0).length}`);
  if (products.length === 0) {
    console.error('\n!! ZERO PRODUCTS. Re-run with --debug --limit 3 --only food-processing/dairy/chaff-cutter');
    console.error('   If listing pages return 0 urls, the site markup changed — check productUrlsFromListing().');
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
