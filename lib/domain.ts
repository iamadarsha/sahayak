/**
 * Sahayak domain logic — the deterministic layer.
 *
 * RULE: the LLM writes prose. It never decides capacity, power fit, EMI, or delivery.
 * Those are computed here. A hallucinated delivery date is a refund; a hallucinated
 * phase rating is a 58 kg return. Everything in this file has been unit-tested against
 * real Toolsvilla SKUs.
 */

// ── types ──────────────────────────────────────────────────────────────────
export type Lang = 'en' | 'hi' | 'bn';
export type Intent = 'fodder' | 'grass' | 'water' | 'milk' | 'till' | 'tool' | 'spare' | null;
export type PowerAtSite = '1ph' | '3ph' | 'none' | null;
export type PowerSource =
  | 'hand' | 'electric-1ph' | 'electric-3ph' | 'petrol' | 'diesel'
  | 'battery' | 'pto' | 'none' | 'na';

export interface Product {
  id: string; slug: string; url: string; name: string; brand: string;
  price: number; mrp: number | null; discountPct: number;
  inStock: boolean; ratingValue: number | null; ratingCount: number;
  image: string | null; description: string; specs: Record<string, string>;
  category: string; vertical: string; intent: Exclude<Intent, null>;
  powerSource: PowerSource;
  capacityKgHr: number | null; ratedHp: number | null; animalsServed: number | null;
  isSpare: boolean; searchText: string;
}

export interface Need {
  intent: Intent;
  animals: number | null;   // buffaloes / cows
  landBigha: number | null;
  power: PowerAtSite;
  garden: boolean;          // "for my garden" — do not upsell a 52cc
  budget: number | null;
  pincode: string | null;
  raw: string;
}

// ── 1. intent + entity extraction (works on EN / HI / BN) ──────────────────
const KW: Record<string, string[]> = {
  fodder: ['chaff', 'fodder', 'kutti', 'cattle feed', 'bhusa', 'straw',
           'चारा', 'भूसा', 'कुट्टी', 'चाफ', 'चारे', 'চারা', 'খড়', 'কুচি', 'গরুর খাবার'],
  grass:  ['grass', 'weed', 'brush cutter', 'trimmer', 'lawn', 'bush',
           'घास', 'खरपतवार', 'झाड़', 'ঘাস', 'আগাছা', 'ঝোপ'],
  // NOTE: 'जल' is deliberately EXCLUDED — it is a substring of 'बिजली' (electricity)
  // and silently routed every Hindi electricity question to water pumps.
  water:  ['pump', 'water', 'irrigation', 'borewell', 'sinchai',
           'पानी', 'सिंचाई', 'पंप', 'पम्प', 'পাম্প', 'সেচ', 'পানি', 'জলের', 'জল দ'],
  milk:   ['milking', 'milk', 'doodh', 'दूध', 'दुहाई', 'दुहना', 'দুধ', 'দোয়া', 'দোয়ার'],
  // NOTE: bare 'till' removed — it matches 'still', 'until'.
  till:   ['tiller', 'tilling', 'weeder', 'plough', 'plow', 'cultivat', 'रोटावेटर',
           'जुताई', 'टिलर', 'जोतना', 'চাষ', 'লাঙল', 'টিলার'],
  tool:   ['drill', 'grinder', 'saw', 'welding', 'wrench', 'ड्रिल', 'ग्राइंडर', 'ড্রিল'],
};

const ANIMALS = ['buffalo', 'buffaloes', 'cow', 'cows', 'cattle', 'goat', 'animal',
                 'भैंस', 'भेंस', 'गाय', 'पशु', 'बकरी', 'মহিষ', 'গরু', 'পশু', 'ছাগল'];
const LAND    = ['bigha', 'acre', 'hectare', 'katha',
                 'बीघा', 'एकड़', 'हेक्टेयर', 'कट्ठा', 'বিঘা', 'একর', 'হেক্টর', 'কাঠা'];
const NOPOWER = ['no electricity', 'no power', 'without electricity', 'bijli nahi',
                 'बिजली नहीं', 'बिजली नही', 'बिना बिजली', 'বিদ্যুৎ নেই', 'কারেন্ট নেই'];
const ONEPH   = ['single phase', '1 phase', 'one phase',
                 'सिंगल फेज', 'सिंगल फ़ेज', 'एक फेज', 'সিঙ্গল ফেজ', 'এক ফেজ'];
const THREEPH = ['three phase', '3 phase', 'थ्री फेज', 'तीन फेज', 'থ্রি ফেজ', 'তিন ফেজ'];
const GARDEN  = ['garden', 'lawn', 'home', 'house', 'bagicha',
                 'बगीचा', 'बगीचे', 'घर', 'আঙিনা', 'বাগান', 'বাগানের', 'বাড়ি'];

const DIG: Record<string, string> = {
  '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9',
  '০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9',
};
/** Devanagari and Bengali digits -> ASCII, so "৩ বিঘা" parses as 3. */
export const toAsciiDigits = (s: string) => s.replace(/[०-९০-৯]/g, (c) => DIG[c]);

const has = (t: string, arr: string[]) => arr.some((k) => t.includes(k));

export function parseNeed(raw: string): Need {
  const t = toAsciiDigits(raw.toLowerCase());
  const need: Need = {
    intent: null, animals: null, landBigha: null, power: null,
    garden: false, budget: null, pincode: null, raw,
  };

  const pin = t.match(/\b([1-9]\d{5})\b/);
  if (pin) need.pincode = pin[1];

  for (const k of Object.keys(KW)) {
    if (has(t, KW[k])) { need.intent = k as Intent; break; }
  }
  if (!need.intent && has(t, ANIMALS)) need.intent = has(t, KW.milk) ? 'milk' : 'fodder';

  // small numbers only — a 6-digit pincode must never be read as a herd size
  const nums = (t.match(/\b(\d{1,3})\b/g) || []).map(Number);
  if (has(t, ANIMALS) && nums.length) need.animals = nums[0];
  if (has(t, LAND) && nums.length) need.landBigha = nums[nums.length - 1];
  if (!need.landBigha && (need.intent === 'water' || need.intent === 'till') && nums.length) {
    need.landBigha = nums[0];
  }

  const budget = t.match(/(?:budget|under|below|तक|बजट|বাজেট)\D{0,12}(\d{4,7})/);
  if (budget) need.budget = Number(budget[1]);

  if (has(t, NOPOWER)) need.power = 'none';
  else if (has(t, THREEPH)) need.power = '3ph';
  else if (has(t, ONEPH)) need.power = '1ph';

  need.garden = has(t, GARDEN);
  return need;
}

// ── 2. sizing ──────────────────────────────────────────────────────────────
export const GREEN_FODDER_KG_PER_ANIMAL_PER_DAY = 30;
export const MINUTES_PER_ANIMAL_PER_MILKING = 6;

export const fodderNeedKgHr = (animals: number | null) =>
  animals ? animals * GREEN_FODDER_KG_PER_ANIMAL_PER_DAY : 300;

/** Rough field rule: ~1.5 HP of petrol pump per bigha on a normal lift. */
export const pumpHpForLand = (bigha: number | null) =>
  Math.max(2, Math.ceil((bigha ?? 3) * 1.5));

// ── 3. power compatibility ─────────────────────────────────────────────────
export type Fit = 'ok' | 'warn' | 'block';
export function powerFit(site: PowerAtSite, p: PowerSource): { fit: Fit; key: string } {
  if (p === 'petrol' || p === 'diesel' || p === 'hand' || p === 'pto') {
    return site === 'none' ? { fit: 'ok', key: 'phaseNoElecOk' } : { fit: 'ok', key: 'phaseAnywhere' };
  }
  if (p === 'none') return { fit: 'warn', key: 'needMotor' };
  if (site === 'none') return { fit: 'block', key: 'phaseNoElecBlock' };
  if (p === 'electric-3ph' && site === '1ph') return { fit: 'block', key: 'phase3Needed' };
  if (p === 'electric-1ph') return { fit: 'ok', key: 'phase1Ok' };
  if (p === 'battery') return { fit: 'ok', key: 'batteryOk' };
  return { fit: 'ok', key: 'phaseAnywhere' };
}

// ── 4. money ───────────────────────────────────────────────────────────────
export const ANNUAL_RATE = 0.18; // typical rural NBFC consumer-durable rate
export function emiPerMonth(principal: number, months = 12, annualRate = ANNUAL_RATE) {
  const r = annualRate / 12;
  const f = Math.pow(1 + r, months);
  return Math.round((principal * r * f) / (f - 1));
}

/** Daily wage saved by mechanising, by job. Assumptions are shown in the UI. */
const DAILY_SAVING: Record<string, number> = {
  fodder: 65, grass: 65, till: 65, milk: 87, water: 73, tool: 0, spare: 0,
};
export function paybackMonths(price: number, intent: string): number | null {
  const perDay = DAILY_SAVING[intent] ?? 0;
  if (!perDay) return null;
  return Math.max(1, Math.round(price / (perDay * 30)));
}

export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');

// ── 5. serviceability ──────────────────────────────────────────────────────
export interface Zone { days: string; installPartner: boolean; region: string }
export function zoneForPincode(pin: string | null): Zone {
  if (!pin || !/^[1-9]\d{5}$/.test(pin)) return { days: '5-8', installPartner: true, region: 'unknown' };
  const p = parseInt(pin.slice(0, 2), 10);
  if (p >= 78 && p <= 79) return { days: '9-14', installPartner: false, region: 'north-east' };
  if (p >= 18 && p <= 19) return { days: '8-12', installPartner: false, region: 'j&k / ladakh' };
  if ((p >= 70 && p <= 77) || (p >= 81 && p <= 85))
    return { days: '3-5', installPartner: true, region: 'east (WB/BR/JH/OR)' };
  if (p >= 11 && p <= 34) return { days: '4-7', installPartner: true, region: 'north & west' };
  if (p >= 40 && p <= 69) return { days: '5-8', installPartner: true, region: 'west & south' };
  return { days: '6-10', installPartner: false, region: 'other' };
}

// ── 6. retrieval + ranking ─────────────────────────────────────────────────
export interface Scored { product: Product; score: number; reasons: string[] }

/**
 * Deterministic shortlist. Runs BEFORE the LLM and decides what the LLM may talk about.
 * Returns at most `k` products, best first.
 */
export function shortlist(products: Product[], need: Need, k = 3): Scored[] {
  const intent = need.intent;
  if (!intent) return [];

  let pool = products.filter((p) => p.intent === intent && !p.isSpare && p.inStock);
  if (pool.length === 0) pool = products.filter((p) => p.intent === intent && !p.isSpare);
  if (pool.length === 0) return [];

  // hard constraints
  pool = pool.filter((p) => powerFit(need.power, p.powerSource).fit !== 'block');
  if (need.budget) {
    const within = pool.filter((p) => p.price <= need.budget! * 1.15);
    if (within.length >= 2) pool = within;
  }
  // a herd of 5+ should not be fed by hand-cranking when there IS power
  if (intent === 'fodder' && need.power !== 'none' && (need.animals ?? 0) >= 5) {
    const motorised = pool.filter((p) => p.powerSource !== 'hand');
    if (motorised.length >= 2) pool = motorised;
  }
  // milking: if anything can do the whole herd in one session, don't offer a machine
  // that forces two rounds
  if (intent === 'milk' && need.animals) {
    const capable = pool.filter((p) => (p.animalsServed ?? 0) >= need.animals!);
    if (capable.length >= 2) {
      pool = capable;
    } else {
      // nothing covers the whole herd in one session — offer only the machines
      // closest to the ceiling, not a token small one
      const best = Math.max(...pool.map((p) => p.animalsServed ?? 0));
      const near = pool.filter((p) => (p.animalsServed ?? 0) >= best * 0.8);
      if (near.length >= 2) pool = near;
    }
  }
  // tractor PTO only for genuinely large requirements
  if (intent === 'fodder' && fodderNeedKgHr(need.animals) < 1000) {
    pool = pool.filter((p) => p.powerSource !== 'pto');
  }
  // "for my garden" means garden scale — never upsell a 52cc petrol machine
  if (intent === 'grass' && need.garden) {
    const light = pool.filter((p) => p.powerSource === 'electric-1ph' || p.powerSource === 'battery');
    if (light.length >= 2) pool = light;
  }

  const scored: Scored[] = pool.map((p) => {
    let score = 0;
    const reasons: string[] = [];

    if (intent === 'fodder') {
      const need_ = fodderNeedKgHr(need.animals);
      const cap = p.capacityKgHr ?? 0;
      if (cap >= need_) {
        score += 40;
        reasons.push('keeps up with the herd');
        // oversizing costs money and power, but never enough to lose to a machine
        // that cannot keep up at all
        score -= Math.min(8, ((cap - need_) / Math.max(need_, 1)) * 5);
      } else {
        // can't keep up: scale down hard, no bonus
        score += 30 * (cap / Math.max(need_, 1));
      }
      if (p.powerSource === 'none') score -= 12;                              // motor sold separately
    } else if (intent === 'milk') {
      const n = need.animals ?? 4;
      const a = p.animalsServed ?? 0;
      if (a >= n) {
        score += 40;
        reasons.push('one session, whole herd');
        score -= Math.min(8, (a - n) * 1.2);
      } else {
        score += 30 * (a / Math.max(n, 1));
      }
    } else if (intent === 'water' || intent === 'till') {
      const wantHp = intent === 'water' ? pumpHpForLand(need.landBigha) : Math.max(2, (need.landBigha ?? 1) * 1.5);
      const hp = p.ratedHp ?? 0;
      if (hp >= wantHp) {
        score += 40;
        reasons.push('enough power for the plot');
        score -= Math.min(8, (hp - wantHp) * 1.5);
      } else {
        score += 30 * (hp / Math.max(wantHp, 1));
      }
    } else {
      score += 25;
    }

    const fit = powerFit(need.power, p.powerSource);
    if (fit.fit === 'ok') score += 15;
    if (fit.fit === 'warn') score -= 8;

    if (need.budget) score -= Math.max(0, (p.price - need.budget) / need.budget) * 25;
    score -= Math.log10(Math.max(p.price, 1)) * 1.4;   // gentle cheaper-is-better tiebreak
    // NOTE: no discount bonus. Toolsvilla MRPs are inflated (31%, 33%, 37% off is the
    // norm across the catalogue), so discount % carries no signal and would just
    // promote whichever SKU has the most optimistic MRP.
    if (p.ratingCount > 0) score += 4;                 // REAL ratings only

    return { product: p, score, reasons };
  });

  scored.sort((a, b) => b.score - a.score || a.product.price - b.product.price);
  return scored.slice(0, k);
}

/** Spares/consumables that pair with a machine — powers the "Second Order" upsell. */
export function relatedSpares(products: Product[], p: Product, k = 3): Product[] {
  return products
    .filter((s) => s.isSpare && s.category === p.category)
    .sort((a, b) => a.price - b.price)
    .slice(0, k);
}

/** Card payload — every number the UI shows is computed here, never generated. */
export function buildCard(p: Product, need: Need) {
  const zone = zoneForPincode(need.pincode);
  const fit = powerFit(need.power, p.powerSource);
  return {
    product: p,
    emi12: emiPerMonth(p.price, 12),
    emi6: emiPerMonth(p.price, 6),
    paybackMonths: paybackMonths(p.price, p.intent),
    zone,
    powerFit: fit,
    // Toolsvilla shows stars on zero-review products. We refuse to.
    showRating: p.ratingCount > 0,
    fodderMinutes:
      p.intent === 'fodder' && need.animals && p.capacityKgHr
        ? Math.max(1, Math.round((fodderNeedKgHr(need.animals) / p.capacityKgHr) * 60))
        : null,
  };
}
