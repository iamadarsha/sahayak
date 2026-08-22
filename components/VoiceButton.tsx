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
  size = 44,
  variant = "outline",
}: {
  lang: Lang;
  onResult: (text: string) => void;
  disabled?: boolean;
  /** Tap-target diameter in px — HIG minimum is 44. */
  size?: number;
  /** "outline" (composer, at rest bordered) or "filled" (Landing hero panel). */
  variant?: "outline" | "filled";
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

  const dimension = { width: size, height: size };
  const iconSize = size >= 56 ? 24 : 20;

  if (!supported) {
    return (
      <span
        title={t(lang, "voiceUnsupported")}
        style={dimension}
        className="flex shrink-0 items-center justify-center rounded-pill text-label-tertiary"
      >
        <MicOff size={iconSize} strokeWidth={1.75} />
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

  const restClasses =
    variant === "filled"
      ? "tactile-fill bg-accent text-on-accent"
      : "border border-accent text-accent";

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled}
      style={dimension}
      title={error ? t(lang, "voiceError") : undefined}
      aria-label={MIC_LABEL[lang]}
      aria-pressed={listening}
      className={`press flex shrink-0 items-center justify-center rounded-pill transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
        listening ? "tactile-fill bg-critical text-white animate-mic-pulse" : restClasses
      }`}
    >
      <Mic size={iconSize} strokeWidth={1.75} />
    </button>
  );
}
