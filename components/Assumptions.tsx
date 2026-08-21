"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Lang } from "@/lib/i18n";

/** Not part of the 43-string i18n set — a small chrome label, kept local so i18n.ts
 * stays verbatim. */
const TOGGLE_LABEL: Record<Lang, string> = {
  en: "How I worked this out",
  hi: "मैंने यह कैसे निकाला",
  bn: "আমি এটা কীভাবে বার করলাম",
};

export function Assumptions({ text, lang }: { text: string; lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-11 items-center gap-1 text-subheadline text-label-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <ChevronRight
          size={16}
          strokeWidth={1.75}
          className="transition-transform duration-200 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)]"
          style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
        />
        {TOGGLE_LABEL[lang]}
      </button>
      {open ? <p className="mt-1 text-footnote text-label-secondary">{text}</p> : null}
    </div>
  );
}
