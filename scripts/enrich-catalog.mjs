#!/usr/bin/env node
/**
 * Enrich the scraped catalogue with the structured fields the recommender needs.
 *
 * The scraper gives us name + description + specs{}. None of that is directly
 * filterable. This derives the four things that actually decide a recommendation
 * for an Indian farm buyer:
 *
 *   powerSource  hand | electric-1ph | electric-3ph | petrol | diesel | battery | pto | none | na
 *   capacityKgHr for fodder machines (chaff cutters)
 *   ratedHp      for pumps, motors, tillers
 *   animalsServed for milking machines (from litre capacity)
 *
 * Run AFTER scrape-toolsvilla.mjs:
 *   node scripts/enrich-catalog.mjs
 */
import fs from 'node:fs/promises';

const IN = process.argv[2] || 'data/toolsvilla-catalog.json';
const OUT = process.argv[3] || 'data/toolsvilla-catalog.json';

const src = JSON.parse(await fs.readFile(IN, 'utf8'));

const hay = (p) =>
  [p.name, p.description, ...Object.entries(p.specs || {}).map(([k, v]) => `${k} ${v}`)]
    .join(' ')
    .toLowerCase();

function powerSource(t) {
  if (/\bthree phase\b|\b3 phase\b|\b3-phase\b/.test(t)) return 'electric-3ph';
  if (/without motor|motor not included|no motor|without engine/.test(t)) return 'none';
  if (/\bpto\b|tractor operated/.test(t)) return 'pto';
  if (/\bdiesel\b/.test(t)) return 'diesel';
  if (/\bpetrol\b|\b2 stroke\b|\b4 stroke\b|\b2-stroke\b|\b4-stroke\b|\bcc\b engine|\bgx\d/.test(t)) return 'petrol';
  if (/\bbattery\b|cordless|\b\d+v\b lithium/.test(t)) return 'battery';
  if (/hand operated|manual operated|hand-operated|\bmanual\b/.test(t)) return 'hand';
  if (/single phase|\b1 phase\b|\b1-phase\b|220\s?v|\bmotor\b|\belectric\b/.test(t)) return 'electric-1ph';
  return 'na';
}

/** "300 to 500 Kg/Hr", "500-600 kg/hr", "Upto 200 kg/hour" -> 500 (use the upper bound) */
function capacityKgHr(t) {
  const m =
    t.match(/(\d{2,5})\s*(?:to|-|–)\s*(\d{2,5})\s*kg\s*\/?\s*(?:hr|hour)/) ||
    t.match(/(?:upto|up to)\s*(\d{2,5})\s*kg\s*\/?\s*(?:hr|hour)/) ||
    t.match(/(\d{2,5})\s*kg\s*\/?\s*(?:hr|hour)/);
  if (!m) return null;
  return Number(m[2] || m[1]);
}

/** "1 HP", "6.5 HP", "0.5HP" -> 6.5 */
function ratedHp(t) {
  const m = t.match(/(\d+(?:\.\d+)?)\s*hp\b/);
  return m ? Number(m[1]) : null;
}

/** Milking machines are sold by bucket litres. ~2.5 L per animal per session. */
function animalsServed(t) {
  const m = t.match(/(\d{1,3})\s*(?:litres?|liters?|ltrs?|l)\b/);
  if (!m) return null;
  return Math.max(1, Math.round(Number(m[1]) / 2.5));
}

/** Spares and accessories must never be recommended as a primary machine. */
function isSpare(p, t) {
  return (
    p.intent === 'spare' ||
    /\bspare\b|\bblade\b|\bgasket\b|\bpack of\b|\bnozzle\b|\bgear set\b|\bliner\b|\battachment\b|\bpulsator\b|\brecoil starter\b|\bconnector\b|\br pin\b|\bcage wheel\b/.test(t)
  );
}

let n = 0;
for (const p of src.products) {
  const t = hay(p);
  p.powerSource = powerSource(t);
  p.capacityKgHr = capacityKgHr(t);
  p.ratedHp = ratedHp(t);
  p.animalsServed = p.intent === 'milk' ? animalsServed(t) : null;
  p.isSpare = isSpare(p, t);
  // one short line the LLM and the card can both use
  p.searchText = [p.name, p.brand, p.category, Object.values(p.specs || {}).join(' ')]
    .join(' ')
    .replace(/\s+/g, ' ')
    .slice(0, 400);
  n++;
}

await fs.writeFile(OUT, JSON.stringify(src, null, 1));

const tally = (fn) => src.products.filter(fn).length;
console.log(`Enriched ${n} products -> ${OUT}`);
console.log(`  powerSource resolved : ${tally((p) => p.powerSource !== 'na')}`);
console.log(`  capacity (kg/hr)     : ${tally((p) => p.capacityKgHr)}`);
console.log(`  rated HP             : ${tally((p) => p.ratedHp)}`);
console.log(`  spares flagged       : ${tally((p) => p.isSpare)}`);
