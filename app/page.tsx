"use client";

import { useEffect, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import { LangToggle } from "@/components/LangToggle";
import { Landing } from "@/components/Landing";
import { Chat } from "@/components/Chat";

export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const [started, setStarted] = useState(false);
  const [firstText, setFirstText] = useState("");

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  function handleFirstMessage(text: string) {
    setFirstText(text);
    setStarted(true);
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-surface-dim px-0 py-0 md:px-4 md:py-6">
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-surface md:h-[min(92vh,880px)] md:w-[430px] md:rounded-md3-lg md:border md:border-outline-variant md:shadow-md3-3">
        <header className="flex shrink-0 items-center justify-between border-b border-outline-variant bg-surface-container-lowest px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-md3-title-lg font-bold text-primary">{t(lang, "appName")}</span>
            <span className="text-md3-label-lg text-on-surface-variant">{t(lang, "tagline")}</span>
          </div>
          <LangToggle lang={lang} onChange={setLang} />
        </header>

        {started ? (
          <Chat lang={lang} initialText={firstText} />
        ) : (
          <Landing lang={lang} onChip={handleFirstMessage} />
        )}

        <p className="shrink-0 border-t border-outline-variant bg-surface-container-lowest px-4 py-1.5 text-center text-md3-label-lg text-on-surface-variant">
          {t(lang, "disclaimer")}
        </p>
      </div>
    </main>
  );
}
