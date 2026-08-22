"use client";

import { Leaf, Zap, Wrench, ChevronRight } from "lucide-react";
import { t, type Lang } from "@/lib/i18n";
import { ENTRIES } from "@/lib/kb";
import { Composer } from "./Composer";
import { VoiceButton } from "./VoiceButton";

const CHIP_ICONS = [Leaf, Zap, Wrench, Wrench];
const TALK_TO_PERSON_ENTRY = ENTRIES.find((e) => e.id === "meta-05");

export function Landing({ lang, onChip }: { lang: Lang; onChip: (text: string) => void }) {
  const chips = t(lang, "chips") as string[];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-6">
        <div className="flex flex-col gap-2 text-left">
          <h1 className="max-w-[24ch] text-large-title font-bold text-label">{t(lang, "heroTitle")}</h1>
          <p className="text-body text-label-secondary">{t(lang, "heroSub")}</p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-card bg-accent-container p-5">
          <div className="flex flex-col gap-1">
            <span className="text-caption2 font-semibold uppercase tracking-wide text-accent">
              {t(lang, "tagline")}
            </span>
            <span className="text-title3 font-semibold text-label">{t(lang, "placeholder")}</span>
          </div>
          <VoiceButton lang={lang} onResult={onChip} size={56} variant="filled" />
        </div>

        <div className="flex flex-col gap-2">
          {chips.map((chip, i) => {
            const Icon = CHIP_ICONS[i % CHIP_ICONS.length];
            return (
              <button
                key={chip}
                type="button"
                onClick={() => onChip(chip)}
                className="press flex min-h-14 w-full items-center gap-3 rounded-button bg-background-secondary px-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Icon size={20} strokeWidth={1.75} className="shrink-0 text-label-secondary" />
                <span className="flex-1 text-body text-label">{chip}</span>
                <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-label-tertiary" />
              </button>
            );
          })}
        </div>

        <p className="text-center text-footnote text-label-secondary">{t(lang, "noAccountNeeded")}</p>
      </div>
      <Composer
        lang={lang}
        onSubmit={onChip}
        onTalkToPerson={
          TALK_TO_PERSON_ENTRY ? () => onChip(TALK_TO_PERSON_ENTRY.q[lang][0]) : undefined
        }
      />
    </div>
  );
}
