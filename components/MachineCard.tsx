"use client";

import { Check, TriangleAlert, CircleAlert, Star } from "lucide-react";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import type { Need } from "@/lib/domain";
import type { CatalogProduct } from "@/lib/catalog";
import { buildReasonHtml, buildAssumptionText } from "@/lib/reasons";
import { Assumptions } from "./Assumptions";

export interface CardData {
  product: CatalogProduct;
  emi12: number;
  emi6: number;
  paybackMonths: number | null;
  zone: { days: string; installPartner: boolean; region: string };
  powerFit: { fit: "ok" | "warn" | "block"; key: string };
  showRating: boolean;
  fodderMinutes: number | null;
  reasonHtml?: string;
}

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

  const flagIcon = { ok: Check, warn: TriangleAlert, block: CircleAlert }[card.powerFit.fit];
  const flagColor = { ok: "text-secondary", warn: "text-tertiary", block: "text-error" }[card.powerFit.fit];

  return (
    <div className={`w-full overflow-hidden rounded-md3-lg border border-outline-variant bg-surface-container-lowest ${index === 0 ? "shadow-md3-2" : "shadow-md3-1"}`}>
      <div className="flex flex-col gap-1.5 p-4">
        <span className="w-fit rounded-md3-full bg-primary-container px-3 py-1 text-md3-label-lg font-semibold text-on-primary-container">
          {label}
        </span>
        <h3 className="text-md3-title-lg font-semibold leading-tight text-on-surface">{p.name}</h3>
        {card.showRating && p.ratingValue ? (
          <div className="flex items-center gap-1 text-md3-label-lg text-on-surface-variant">
            <Star className="h-3.5 w-3.5 fill-tertiary text-tertiary" />
            <span>{p.ratingValue.toFixed(1)}</span>
            <span>({p.ratingCount})</span>
          </div>
        ) : (
          <span className="text-md3-label-lg text-on-surface-variant">{t(lang, "noReviews")}</span>
        )}
        <div className="flex items-baseline gap-2 pt-1">
          <span className="text-md3-title-lg font-bold text-on-surface">{inr(p.price)}</span>
          {p.mrp && p.mrp > p.price ? (
            <>
              <span className="text-md3-label-lg text-on-surface-variant line-through">{inr(p.mrp)}</span>
              <span className="text-md3-label-lg font-medium text-secondary">{p.discountPct}% off</span>
            </>
          ) : null}
        </div>
      </div>

      {reason ? (
        <div className="border-t border-outline-variant/60 bg-surface-container-low px-4 py-3">
          <p
            className="text-md3-body-lg text-on-surface-variant [&_b]:font-semibold [&_b]:text-on-surface"
            dangerouslySetInnerHTML={{ __html: reason }}
          />
          {assumption ? <Assumptions text={assumption} lang={lang} /> : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 divide-x divide-outline-variant/60 border-t border-outline-variant/60">
        <div className="p-3">
          <div className="text-md3-label-lg uppercase tracking-wide text-on-surface-variant">{t(lang, "emi")}</div>
          <div className="text-md3-title-lg font-semibold text-on-surface">{inr(card.emi12)}</div>
        </div>
        <div className="p-3">
          <div className="text-md3-label-lg uppercase tracking-wide text-on-surface-variant">{t(lang, "payback")}</div>
          <div className="text-md3-title-lg font-semibold text-on-surface">
            {card.paybackMonths ? `${card.paybackMonths} ${t(lang, "months")}` : "—"}
          </div>
        </div>
        <div className="border-t border-outline-variant/60 p-3">
          <div className="text-md3-label-lg uppercase tracking-wide text-on-surface-variant">{t(lang, "capacity")}</div>
          <div className="text-md3-body-lg font-medium text-on-surface">
            {p.capacityKgHr ? `${p.capacityKgHr} ${t(lang, "kgHr")}` : p.ratedHp ? `${p.ratedHp} HP` : "—"}
          </div>
        </div>
        <div className="border-t border-outline-variant/60 p-3">
          <div className="text-md3-label-lg uppercase tracking-wide text-on-surface-variant">{t(lang, "delivery")}</div>
          <div className="text-md3-body-lg font-medium text-on-surface">
            {card.zone.days} {t(lang, "days")}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-outline-variant/60 px-4 py-3">
        <div className={`flex items-start gap-2 text-md3-label-lg ${flagColor}`}>
          {(() => {
            const Icon = flagIcon;
            return <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />;
          })()}
          <span>{t(lang, card.powerFit.key as StringKey)}</span>
        </div>
        {!card.zone.installPartner ? (
          <div className="flex items-start gap-2 text-md3-label-lg text-error">
            <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{t(lang, "installNo")}</span>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-outline-variant/60 p-3">
        <a
          href={productHref(p)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center rounded-md3-full bg-primary px-3 py-2.5 text-md3-label-lg font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {t(lang, "viewProduct")}
        </a>
        <button
          type="button"
          onClick={() => onAskWhatsApp(p.name)}
          className="flex items-center justify-center rounded-md3-full border border-outline px-3 py-2.5 text-md3-label-lg font-semibold text-on-surface transition-colors hover:bg-surface-container-high"
        >
          {t(lang, "askWhatsApp")}
        </button>
      </div>
    </div>
  );
}
