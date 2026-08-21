"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { t, type Lang } from "@/lib/i18n";
import { VoiceButton } from "./VoiceButton";

export function Composer({
  lang,
  onSubmit,
  disabled,
}: {
  lang: Lang;
  onSubmit: (text: string) => void;
  disabled?: boolean;
}) {
  const [value, setValue] = useState("");

  const submit = () => {
    const text = value.trim();
    if (!text || disabled) return;
    onSubmit(text);
    setValue("");
  };

  return (
    <div className="flex w-full items-center gap-2 border-t border-outline-variant bg-surface-container-low p-3">
      <VoiceButton lang={lang} disabled={disabled} onResult={(text) => onSubmit(text)} />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
        }}
        placeholder={t(lang, "placeholder")}
        disabled={disabled}
        className="min-w-0 flex-1 rounded-md3-full border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-md3-body-lg text-on-surface outline-none placeholder:text-on-surface-variant focus:border-primary disabled:opacity-60"
      />
      <button
        type="button"
        onClick={submit}
        disabled={disabled || !value.trim()}
        aria-label="Send"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md3-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        <Send className="h-5 w-5" />
      </button>
    </div>
  );
}
