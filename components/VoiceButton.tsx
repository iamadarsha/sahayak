"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { SPEECH_LOCALE, t, type Lang } from "@/lib/i18n";

/** Not part of the 43-string i18n set — an accessible name for the icon-only mic
 * button, kept local so i18n.ts stays verbatim. */
const MIC_LABEL: Record<Lang, string> = {
  en: "Voice input",
  hi: "आवाज़ से बताएं",
  bn: "ভয়েস দিয়ে বলুন",
};

interface MinimalSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => MinimalSpeechRecognition;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function VoiceButton({
  lang,
  onResult,
  disabled,
}: {
  lang: Lang;
  onResult: (text: string) => void;
  disabled?: boolean;
}) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(false);
  const recognitionRef = useRef<MinimalSpeechRecognition | null>(null);

  useEffect(() => {
    // Feature detection needs `window`, so it can only run after mount (SSR has none).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(getRecognitionCtor() !== null);
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  if (!supported) {
    return (
      <span
        title={t(lang, "voiceUnsupported")}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md3-full text-on-surface-variant/50"
      >
        <MicOff className="h-5 w-5" />
      </span>
    );
  }

  const toggle = () => {
    setError(false);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = SPEECH_LOCALE[lang];
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) onResult(transcript);
    };
    recognition.onerror = () => {
      setError(true);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled}
      title={error ? t(lang, "voiceError") : undefined}
      aria-label={MIC_LABEL[lang]}
      aria-pressed={listening}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md3-full transition-colors disabled:opacity-40 ${
        listening
          ? "bg-error text-on-error animate-mic-pulse"
          : "bg-secondary-container text-on-secondary-container hover:opacity-90"
      }`}
    >
      <Mic className="h-5 w-5" />
    </button>
  );
}
