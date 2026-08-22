"use client";

import type { Lang } from "@/lib/i18n";
import type { FollowUp } from "@/lib/kb";

/** Friendlier than the raw category slug, kept local since it's chrome, not one of
 * the 43 i18n strings. */
const CATEGORY_LABEL: Record<string, Record<Lang, string>> = {
  meta: { en: "About Sahayak", hi: "सहायक के बारे में", bn: "সহায়ক সম্পর্কে" },
  catalogue: { en: "Catalogue", hi: "कैटलॉग", bn: "ক্যাটালগ" },
  money: { en: "Money", hi: "पैसे", bn: "টাকা" },
  delivery: { en: "Delivery", hi: "डिलीवरी", bn: "ডেলিভারি" },
  returns: { en: "Returns", hi: "वापसी", bn: "ফেরত" },
  orders: { en: "Orders", hi: "ऑर्डर", bn: "অর্ডার" },
  support: { en: "Support", hi: "सहायता", bn: "সহায়তা" },
  company: { en: "Company", hi: "कंपनी", bn: "কোম্পানি" },
  seller: { en: "Selling", hi: "बेचना", bn: "বিক্রি" },
};

const PROTOTYPE_LABEL: Record<Lang, string> = { en: "Prototype", hi: "प्रोटोटाइप", bn: "প্রোটোটাইপ" };

export function KbAnswer({
  text,
  category,
  verified,
  followUps,
  lang,
  onFollowUp,
}: {
  text: string;
  category: string;
  verified: boolean;
  followUps: FollowUp[];
  lang: Lang;
  onFollowUp: (label: string) => void;
}) {
  const chipLabel = verified ? (CATEGORY_LABEL[category]?.[lang] ?? category) : PROTOTYPE_LABEL[lang];

  return (
    <div className="flex flex-col gap-2">
      <div
        style={{ borderBottomLeftRadius: "var(--radius-field)" }}
        className="animate-rise-fade max-w-[85%] rounded-card border border-separator bg-surface px-4 py-2.5 text-body text-label"
      >
        <p>{text}</p>
        <span
          className={`mt-2 inline-block rounded-badge px-1.5 py-0.5 text-caption2 font-semibold uppercase tracking-wide ${
            verified ? "bg-background-secondary text-label-secondary" : "bg-caution-container text-caution"
          }`}
        >
          {chipLabel}
        </span>
      </div>
      {followUps.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {followUps.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFollowUp(f.label)}
              className="press rounded-pill border border-accent px-3 py-1.5 text-subheadline text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {f.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
