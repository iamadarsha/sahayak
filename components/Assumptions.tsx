"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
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
        className="flex items-center gap-1 text-md3-label-lg text-on-surface-variant underline decoration-dotted underline-offset-2"
      >
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
        {TOGGLE_LABEL[lang]}
      </button>
      {open ? <p className="mt-1 text-md3-label-lg text-on-surface-variant">{text}</p> : null}
    </div>
  );
}
