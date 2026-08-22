"use client";

import { LANG_LABEL, type Lang } from "@/lib/i18n";

const LANGS: Lang[] = ["en", "hi", "bn"];

export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className="tactile-well flex items-center gap-0.5 rounded-pill bg-fill p-0.5" role="group">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          aria-pressed={lang === l}
          className={`press flex h-11 min-w-11 items-center justify-center rounded-pill px-3 text-subheadline font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
            lang === l ? "tactile-fill bg-surface text-label shadow-float" : "text-label-secondary"
          }`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}
