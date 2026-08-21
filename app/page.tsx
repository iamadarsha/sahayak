"use client";

import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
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

  function handleBack() {
    setStarted(false);
    setFirstText("");
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-background-secondary px-0 py-0 md:px-4 md:py-6">
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-surface md:h-[min(92vh,880px)] md:w-[430px] md:rounded-card md:border md:border-separator md:shadow-float">
        <header className="material flex h-11 shrink-0 items-center justify-between border-b border-separator px-2">
          {started ? (
            <button
              type="button"
              onClick={handleBack}
              className="press flex h-11 items-center gap-0.5 pl-1 pr-2 text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <ChevronLeft size={22} strokeWidth={1.75} />
              <span className="text-body">{t(lang, "appName")}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 pl-2">
              <span className="text-headline font-bold text-label">{t(lang, "appName")}</span>
              <span className="text-subheadline text-label-secondary">{t(lang, "tagline")}</span>
            </div>
          )}
          <LangToggle lang={lang} onChange={setLang} />
        </header>

        {started ? (
          <Chat lang={lang} initialText={firstText} />
        ) : (
          <Landing lang={lang} onChip={handleFirstMessage} />
        )}

        <p className="shrink-0 bg-caution-container px-4 py-2 text-center text-footnote text-caution">
          {t(lang, "disclaimer")}
        </p>
      </div>
    </main>
  );
}
