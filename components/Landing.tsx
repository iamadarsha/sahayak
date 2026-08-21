"use client";

import { t, type Lang } from "@/lib/i18n";
import { Composer } from "./Composer";

export function Landing({ lang, onChip }: { lang: Lang; onChip: (text: string) => void }) {
  const chips = t(lang, "chips") as string[];

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-5 py-10 text-center">
        <div className="flex flex-col gap-2">
          <h1 className="text-md3-headline-lg font-bold text-on-surface">{t(lang, "heroTitle")}</h1>
          <p className="text-md3-body-lg text-on-surface-variant">{t(lang, "heroSub")}</p>
        </div>
        <div className="flex w-full max-w-sm flex-col gap-2">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onChip(chip)}
              className="w-full rounded-md3-lg border border-outline-variant bg-surface-container-low px-4 py-3 text-left text-md3-body-lg text-on-surface shadow-md3-1 transition-colors hover:bg-surface-container"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>
      <Composer lang={lang} onSubmit={onChip} />
    </div>
  );
}
