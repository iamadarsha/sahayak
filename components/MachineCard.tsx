"use client";

import { Check, AlertTriangle, X, Star } from "lucide-react";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import type { Need } from "@/lib/domain";
import type { CatalogProduct } from "@/lib/catalog";
import type { CardData } from "@/lib/types";
import { buildReasonHtml, buildAssumptionText } from "@/lib/reasons";
import { Assumptions } from "./Assumptions";

export type { CardData };

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function rankLabel(rank: readonly string[], index: number, cards: CardData[]): string {
  if (index === 0) return rank[0];
  const label = cards[index].product.price < cards[0].product.price ? rank[1] : rank[2];
  if (index > 1) {
    const prevLabel = cards[1].product.price < cards[0].product.price ? rank[1] : rank[2];
    if (label === prevLabel) return rank[3];
  }
  return label;
}

function productHref(p: CatalogProduct): string {
  if (p.urlVerified === false) {
    return `https://www.toolsvilla.com/category/${p.category}`;
  }
  return p.url;
}

const FLAG_STYLE = {
  ok: { Icon: Check, color: "text-assured" },
  warn: { Icon: AlertTriangle, color: "text-caution" },
  block: { Icon: X, color: "text-critical" },
} as const;

export function MachineCard({
  card,
  index,
  cards,
  need,
  lang,
  onAskWhatsApp,
}: {
  card: CardData;
  index: number;
  cards: CardData[];
  need: Need;
  lang: Lang;
  onAskWhatsApp: (productName: string) => void;
}) {
  const p = card.product;
  const label = rankLabel(t(lang, "rank"), index, cards);
  const reason = card.reasonHtml ?? buildReasonHtml(card, need, lang);
  const assumption = buildAssumptionText(card, lang);
  const showDiscount = p.mrp !== null && p.mrp > p.price;

  const flag = FLAG_STYLE[card.powerFit.fit];
  const FlagIcon = flag.Icon;

  return (
    <div className="tactile-card w-full overflow-hidden rounded-card border border-separator bg-surface">
      <div className="flex flex-col gap-1.5 p-4">
        <span className="text-caption2 font-semibold uppercase tracking-wide text-accent">{label}</span>
        <h3 className="line-clamp-3 text-title3 font-semibold leading-tight text-label">{p.name}</h3>
        {card.showRating && p.ratingValue ? (
          <div className="flex items-center gap-1 text-caption1 text-label-secondary">
            <Star size={14} strokeWidth={1.75} className="fill-caution text-caution" />
            <span className="tnum">{p.ratingValue.toFixed(1)}</span>
            <span className="tnum">({p.ratingCount})</span>
          </div>
        ) : (
          <span className="text-caption1 text-label-secondary">{t(lang, "noReviews")}</span>
        )}
        <div className="flex items-center gap-2 pt-1">
          <span className="tnum text-title2 font-bold text-label">{inr(p.price)}</span>
          {showDiscount ? (
            <>
              <span className="tnum text-footnote text-label-secondary line-through">{inr(p.mrp as number)}</span>
              <span className="rounded-badge bg-assured px-1.5 py-0.5 text-caption2 font-semibold text-white">
                {p.discountPct}% off
              </span>
            </>
          ) : null}
        </div>
      </div>

      {reason ? (
        <div className="mx-4 mb-4 rounded-button bg-background-secondary p-3">
          <p
            className="text-body text-label [&_b]:font-semibold"
            dangerouslySetInnerHTML={{ __html: reason }}
          />
          {assumption ? <Assumptions text={assumption} lang={lang} /> : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 divide-x divide-separator border-t border-separator">
        <div className="p-3">
          <div className="text-caption2 font-semibold uppercase tracking-wide text-label-secondary">
            {t(lang, "emi")}
          </div>
          <div className="tnum text-headline font-semibold text-assured">{inr(card.emi12)}</div>
        </div>
        <div className="p-3">
          <div className="text-caption2 font-semibold uppercase tracking-wide text-label-secondary">
            {t(lang, "payback")}
          </div>
          <div className="tnum text-headline font-semibold text-label">
            {card.paybackMonths ? `${card.paybackMonths} ${t(lang, "months")}` : "—"}
          </div>
        </div>
        <div className="border-t border-separator p-3">
          <div className="text-caption2 font-semibold uppercase tracking-wide text-label-secondary">
            {t(lang, "capacity")}
          </div>
          <div className="tnum text-headline font-semibold text-label">
            {p.capacityKgHr ? `${p.capacityKgHr} ${t(lang, "kgHr")}` : p.ratedHp ? `${p.ratedHp} HP` : "—"}
          </div>
        </div>
        <div className="border-t border-separator p-3">
          <div className="text-caption2 font-semibold uppercase tracking-wide text-label-secondary">
            {t(lang, "delivery")}
          </div>
          <div className="tnum text-headline font-semibold text-label">
            {card.zone.days} {t(lang, "days")}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-separator px-4 py-3">
        <div className={`flex items-start gap-2 ${flag.color}`}>
          <FlagIcon size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          <span className="text-subheadline">{t(lang, card.powerFit.key as StringKey)}</span>
        </div>
        {!card.zone.installPartner ? (
          <div className="flex items-start gap-2 text-caution">
            <AlertTriangle size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" />
            <span className="text-subheadline">{t(lang, "installNo")}</span>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-separator p-3">
        <a
          href={productHref(p)}
          target="_blank"
          rel="noopener noreferrer"
          className="press tactile-fill flex h-11 items-center justify-center rounded-button bg-accent text-headline font-semibold text-on-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t(lang, "viewProduct")}
        </a>
        <button
          type="button"
          onClick={() => onAskWhatsApp(p.name)}
          className="press flex h-11 items-center justify-center rounded-button bg-accent-container text-headline font-semibold text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t(lang, "askWhatsApp")}
        </button>
      </div>
    </div>
  );
}
