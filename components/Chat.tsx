"use client";

import { useEffect, useRef, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import type { Need } from "@/lib/domain";
import { Composer } from "./Composer";
import { MachineCard, type CardData } from "./MachineCard";

type Msg =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; kind: "text"; text: string }
  | { id: string; role: "assistant"; kind: "cards"; text: string; cards: CardData[]; need: Need };

interface RecommendResponse {
  need: Need;
  lang: Lang;
  cards: CardData[];
  needsPincode?: boolean;
}

let idCounter = 0;
const nextId = () => `m${++idCounter}`;

export function Chat({ lang, initialText }: { lang: Lang; initialText: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const awaitingPincodeRef = useRef(false);
  const pendingTextRef = useRef("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function runTurn(userText: string) {
    setMessages((m) => [...m, { id: nextId(), role: "user", text: userText }]);
    setLoading(true);

    const combinedText = awaitingPincodeRef.current
      ? `${pendingTextRef.current} ${userText}`
      : userText;

    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: combinedText, lang }),
      });
      const data: RecommendResponse = await res.json();

      if (data.needsPincode) {
        awaitingPincodeRef.current = true;
        pendingTextRef.current = combinedText;
        setMessages((m) => [...m, { id: nextId(), role: "assistant", kind: "text", text: t(lang, "askPin") }]);
      } else if (data.cards.length > 0) {
        awaitingPincodeRef.current = false;
        pendingTextRef.current = "";
        setMessages((m) => [
          ...m,
          { id: nextId(), role: "assistant", kind: "text", text: t(lang, "found") },
          { id: nextId(), role: "assistant", kind: "cards", text: "", cards: data.cards, need: data.need },
        ]);
      } else {
        awaitingPincodeRef.current = false;
        pendingTextRef.current = "";
        setMessages((m) => [
          ...m,
          {
            id: nextId(),
            role: "assistant",
            kind: "text",
            text: `${t(lang, "noneTitle")} ${t(lang, "none")}`,
          },
        ]);
      }
    } catch {
      setMessages((m) => [
        ...m,
        { id: nextId(), role: "assistant", kind: "text", text: t(lang, "offline") },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    setMessages([{ id: nextId(), role: "assistant", kind: "text", text: t(lang, "greeting") }]);
    // One-time conversation kickoff, not a render-derived mirror — this starts an
    // async turn rather than synchronising external state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialText) void runTurn(initialText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleAskWhatsApp(productName: string) {
    setMessages((m) => [
      ...m,
      { id: nextId(), role: "user", text: `${t(lang, "askWhatsApp")}: ${productName}` },
      { id: nextId(), role: "assistant", kind: "text", text: t(lang, "waSent") },
    ]);
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-md3-lg rounded-tr-sm bg-primary-container px-4 py-2.5 text-md3-body-lg text-on-primary-container">
                  {msg.text}
                </div>
              </div>
            );
          }
          if (msg.kind === "text") {
            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[85%] rounded-md3-lg rounded-tl-sm bg-surface-container px-4 py-2.5 text-md3-body-lg text-on-surface">
                  {msg.text}
                </div>
              </div>
            );
          }
          return (
            <div key={msg.id} className="flex flex-col gap-3">
              {msg.cards.map((card, i) => (
                <MachineCard
                  key={card.product.id}
                  card={card}
                  index={i}
                  cards={msg.cards}
                  need={msg.need}
                  lang={lang}
                  onAskWhatsApp={handleAskWhatsApp}
                />
              ))}
            </div>
          );
        })}
        {loading ? (
          <div className="flex justify-start">
            <div className="max-w-[85%] animate-pulse rounded-md3-lg rounded-tl-sm bg-surface-container px-4 py-2.5 text-md3-body-lg text-on-surface-variant">
              {t(lang, "thinking")}
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>
      <Composer lang={lang} onSubmit={(text) => void runTurn(text)} disabled={loading} />
    </div>
  );
}
