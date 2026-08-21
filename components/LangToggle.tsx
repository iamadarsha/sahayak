"use client";

import { LANG_LABEL, type Lang } from "@/lib/i18n";

const LANGS: Lang[] = ["en", "hi", "bn"];

export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-md3-full bg-surface-container p-1">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          aria-pressed={lang === l}
          className={`rounded-md3-full px-3 py-1.5 text-md3-label-lg font-semibold transition-colors ${
            lang === l
              ? "bg-primary text-primary-foreground"
              : "text-on-surface-variant hover:bg-surface-container-high"
          }`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}
