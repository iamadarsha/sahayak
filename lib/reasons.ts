/**
 * Deterministic "why" prose — built from i18n templates and domain.ts numbers only.
 * This is what renders when there is no LLM (key unset, every model failed), and it is
 * also the fallback the LLM prose replaces when available. It never invents a number:
 * every {placeholder} here comes from buildCard() or Need.
 */
import { t, tpl, type Lang } from "./i18n";
import { fodderNeedKgHr, type Need, type Product } from "./domain";

interface CardLike {
  product: Product;
  fodderMinutes: number | null;
}

const comfortableBigha = (ratedHp: number | null) => Math.max(1, Math.floor((ratedHp ?? 3) / 1.5));

export function buildReasonHtml(card: CardLike, need: Need, lang: Lang): string {
  const p = card.product;

  switch (p.intent) {
    case "fodder": {
      if (need.animals) {
        return tpl(t(lang, "whyFodder"), {
          n: need.animals,
          kg: fodderNeedKgHr(need.animals),
          cap: p.capacityKgHr ?? "?",
          min: card.fodderMinutes ?? "?",
        });
      }
      return tpl(t(lang, "whyFodderNoCount"), { cap: p.capacityKgHr ?? "?" });
    }
    case "milk": {
      const y = need.animals ? tpl(t(lang, "youHave"), { n: need.animals }) : "";
      let html = tpl(t(lang, "whyMilk"), { a: p.animalsServed ?? "?", y });
      if (need.animals && (p.animalsServed ?? 0) < need.animals) {
        html += t(lang, "whyMilkLow");
      }
      return html;
    }
    case "water": {
      const y = need.landBigha ? tpl(t(lang, "youSaid"), { n: need.landBigha }) : "";
      return tpl(t(lang, "whyWater"), { l: comfortableBigha(p.ratedHp), y });
    }
    case "till": {
      const y = need.landBigha ? tpl(t(lang, "youSaid"), { n: need.landBigha }) : "";
      return tpl(t(lang, "whyTill"), { l: comfortableBigha(p.ratedHp), y });
    }
    case "grass": {
      if (need.garden) return t(lang, "whyGardenGrass");
      return tpl(t(lang, "whyFarmGrass"), { note: "" });
    }
    default:
      return "";
  }
}

export function buildAssumptionText(card: CardLike, lang: Lang): string | null {
  switch (card.product.intent) {
    case "fodder":
      return t(lang, "assumeFodder");
    case "milk":
      return t(lang, "assumeMilk");
    case "water":
    case "till":
      return t(lang, "assumeLand");
    default:
      return null;
  }
}
