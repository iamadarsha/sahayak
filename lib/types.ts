import type { CatalogProduct } from "./catalog";

/** The full payload for one recommendation — every number computed by buildCard(),
 * never by the LLM. reasonHtml is filled in once /api/chat returns grounded prose;
 * until then the UI falls back to the deterministic template in lib/reasons.ts. */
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
