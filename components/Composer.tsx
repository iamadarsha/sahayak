"use client";

import { useState } from "react";
import { ArrowUp } from "lucide-react";
import { t, type Lang } from "@/lib/i18n";
import { VoiceButton } from "./VoiceButton";

export function Composer({
  lang,
  onSubmit,
  disabled,
  chips,
}: {
  lang: Lang;
  onSubmit: (text: string) => void;
  disabled?: boolean;
  /** Optional quick-reply chips, scrolled horizontally above the field. */
  chips?: string[];
}) {
  const [value, setValue] = useState("");

  const submit = () => {
    const text = value.trim();
    if (!text || disabled) return;
    onSubmit(text);
    setValue("");
  };

  return (
    <div className="material w-full border-t border-separator">
      {chips && chips.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto px-3 pt-3" style={{ scrollbarWidth: "none" }}>
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onSubmit(chip)}
              disabled={disabled}
              className="press shrink-0 whitespace-nowrap rounded-pill border border-accent px-3 py-1.5 text-subheadline text-accent disabled:opacity-40"
            >
              {chip}
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex w-full items-center gap-2 p-3">
        <VoiceButton lang={lang} disabled={disabled} onResult={(text) => onSubmit(text)} />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder={t(lang, "placeholder")}
          disabled={disabled}
          className="tactile-well min-w-0 flex-1 rounded-pill bg-fill px-3 text-body text-label outline-none placeholder:text-label-tertiary focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
          style={{ height: 44 }}
        />
        <button
          type="button"
          onClick={submit}
          disabled={disabled || !value.trim()}
          aria-label="Send"
          className="press tactile-fill flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-accent text-on-accent disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <ArrowUp size={20} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
