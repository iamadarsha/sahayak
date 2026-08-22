"use client";

import { useEffect, useRef, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import type { Need } from "@/lib/domain";
import { ENTRIES, type FollowUp } from "@/lib/kb";
import { UNKNOWN_IN_DOMAIN } from "@/lib/scope";
import { Composer } from "./Composer";
import { MachineCard, type CardData } from "./MachineCard";
import { KbAnswer } from "./KbAnswer";

type Msg =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; kind: "text"; text: string }
  | { id: string; role: "assistant"; kind: "cards"; text: string; cards: CardData[]; need: Need }
  | {
      id: string;
      role: "assistant";
      kind: "kb";
      text: string;
      category: string;
      verified: boolean;
      followUps: FollowUp[];
    };

interface RoutedResult {
  kind: "scope" | "kb" | "catalogue" | "unknown";
  text?: string;
  category?: string;
  verified?: boolean;
  followUps?: FollowUp[];
}

interface RecommendResponse {
  need: Need;
  lang: Lang;
  cards: CardData[];
  needsPincode?: boolean;
  routed?: RoutedResult;
}

let idCounter = 0;
const nextId = () => `m${++idCounter}`;

interface ChatApiResponse {
  reply: string | null;
}

const TALK_TO_PERSON_ENTRY = ENTRIES.find((e) => e.id === "meta-05");

export function Chat({ lang, initialText }: { lang: Lang; initialText: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const awaitingPincodeRef = useRef(false);
  const pendingTextRef = useRef("");
  const lastCardsRef = useRef<CardData[]>([]);
  const llmHistoryRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const consecutiveUnmatchedRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function pushHistory(userText: string, replyText: string) {
    llmHistoryRef.current.push({ role: "user", content: userText }, { role: "assistant", content: replyText });
    llmHistoryRef.current = llmHistoryRef.current.slice(-8);
  }

  /** Grounded prose from the LLM. For machine-need cards it's cited to the shortlist;
   * for a KB answer it may only reword `kbContext`, never add a fact. Returns null on
   * any failure (no key, every model down, network error) so the caller falls back to
   * templated or verbatim KB text. */
  async function fetchGroundedReply(
    userText: string,
    cards: CardData[],
    kbContext?: string,
  ): Promise<string | null> {
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userMessage: userText,
          messages: llmHistoryRef.current,
          lang,
          cards,
          ...(kbContext ? { kbContext } : {}),
        }),
      });
      if (!res.ok) return null;
      const data: ChatApiResponse = await res.json();
      return data.reply;
    } catch {
      return null;
    }
  }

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

      if (data.routed) {
        awaitingPincodeRef.current = false;
        pendingTextRef.current = "";

        if (data.routed.kind === "scope") {
          consecutiveUnmatchedRef.current = 0;
          const text = data.routed.text ?? "";
          setMessages((m) => [...m, { id: nextId(), role: "assistant", kind: "text", text }]);
          pushHistory(userText, text);
        } else if (data.routed.kind === "kb") {
          consecutiveUnmatchedRef.current = 0;
          const kbText = data.routed.text ?? "";
          // verified:false entries carry a hedge the humans who wrote them chose
          // deliberately ("I can't promise a figure", "reimbursed after you buy").
          // An LLM asked to shorten that text reliably compresses the hedge away and
          // turns it into a confident claim — so unverified answers skip rephrasing
          // entirely and always render exactly as authored.
          // Hindi/Bengali also skip rephrasing: observed during audit, the model can
          // splice a stray English connective into an otherwise Devanagari/Bengali
          // sentence ("...लागू होती है—not टूट-फूट..."). The source strings are
          // hand-written and clean, so hi/bn always render verbatim.
          const grounded =
            data.routed.verified && lang === "en" ? await fetchGroundedReply(userText, [], kbText) : null;
          const finalText = grounded ?? kbText;
          setMessages((m) => [
            ...m,
            {
              id: nextId(),
              role: "assistant",
              kind: "kb",
              text: finalText,
              category: data.routed?.category ?? "",
              verified: data.routed?.verified ?? false,
              followUps: data.routed?.followUps ?? [],
            },
          ]);
          pushHistory(userText, finalText);
        } else if (data.routed.kind === "catalogue") {
          consecutiveUnmatchedRef.current = 0;
          const text = data.routed.text ?? "";
          setMessages((m) => [...m, { id: nextId(), role: "assistant", kind: "text", text }]);
          pushHistory(userText, text);
        } else {
          consecutiveUnmatchedRef.current += 1;
          const text =
            consecutiveUnmatchedRef.current >= 2
              ? UNKNOWN_IN_DOMAIN.escalate[lang]
              : UNKNOWN_IN_DOMAIN.first[lang];
          setMessages((m) => [...m, { id: nextId(), role: "assistant", kind: "text", text }]);
          pushHistory(userText, text);
        }
      } else if (data.needsPincode) {
        awaitingPincodeRef.current = true;
        pendingTextRef.current = combinedText;
        const askText = t(lang, "askPin");
        setMessages((m) => [...m, { id: nextId(), role: "assistant", kind: "text", text: askText }]);
        pushHistory(userText, askText);
      } else if (data.cards.length > 0) {
        awaitingPincodeRef.current = false;
        pendingTextRef.current = "";
        lastCardsRef.current = data.cards;
        consecutiveUnmatchedRef.current = 0;

        const grounded = await fetchGroundedReply(userText, data.cards);
        const introText = grounded ?? t(lang, "found");

        setMessages((m) => [
          ...m,
          { id: nextId(), role: "assistant", kind: "text", text: introText },
          { id: nextId(), role: "assistant", kind: "cards", text: "", cards: data.cards, need: data.need },
        ]);
        pushHistory(userText, introText);
      } else {
        awaitingPincodeRef.current = false;
        pendingTextRef.current = "";

        const fallback = `${t(lang, "noneTitle")} ${t(lang, "none")}`;
        const replyText =
          lastCardsRef.current.length > 0
            ? ((await fetchGroundedReply(userText, lastCardsRef.current)) ?? fallback)
            : fallback;

        setMessages((m) => [...m, { id: nextId(), role: "assistant", kind: "text", text: replyText }]);
        pushHistory(userText, replyText);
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

  function handleTalkToPerson() {
    if (!TALK_TO_PERSON_ENTRY) return;
    void runTurn(TALK_TO_PERSON_ENTRY.q[lang][0]);
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {messages.map((msg, msgIndex) => {
          const delay = `${Math.min(msgIndex, 4) * 80}ms`;
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div
                  style={{ borderBottomRightRadius: "var(--radius-field)", animationDelay: delay }}
                  className="animate-rise-fade max-w-[85%] rounded-card bg-accent px-4 py-2.5 text-body text-on-accent"
                >
                  {msg.text}
                </div>
              </div>
            );
          }
          if (msg.kind === "text") {
            return (
              <div key={msg.id} className="flex justify-start">
                <div
                  style={{ borderBottomLeftRadius: "var(--radius-field)", animationDelay: delay }}
                  className="animate-rise-fade max-w-[85%] rounded-card border border-separator bg-surface px-4 py-2.5 text-body text-label"
                >
                  {msg.text}
                </div>
              </div>
            );
          }
          if (msg.kind === "kb") {
            return (
              <div key={msg.id} className="flex justify-start">
                <KbAnswer
                  text={msg.text}
                  category={msg.category}
                  verified={msg.verified}
                  followUps={msg.followUps}
                  lang={lang}
                  onFollowUp={(label) => void runTurn(label)}
                />
              </div>
            );
          }
          return (
            <div key={msg.id} className="flex flex-col gap-3">
              {msg.cards.map((card, i) => (
                <div key={card.product.id} className="animate-rise-fade" style={{ animationDelay: `${i * 80}ms` }}>
                  <MachineCard
                    card={card}
                    index={i}
                    cards={msg.cards}
                    need={msg.need}
                    lang={lang}
                    onAskWhatsApp={handleAskWhatsApp}
                  />
                </div>
              ))}
            </div>
          );
        })}
        {loading ? (
          <div className="flex justify-start">
            <div
              style={{ borderBottomLeftRadius: "var(--radius-field)" }}
              className="flex max-w-[85%] items-center gap-1.5 rounded-card border border-separator bg-surface px-4 py-3.5"
            >
              <span className="dot-pulse h-1.5 w-1.5 rounded-pill bg-label-tertiary" style={{ animationDelay: "0ms" }} />
              <span className="dot-pulse h-1.5 w-1.5 rounded-pill bg-label-tertiary" style={{ animationDelay: "150ms" }} />
              <span className="dot-pulse h-1.5 w-1.5 rounded-pill bg-label-tertiary" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>
      <Composer
        lang={lang}
        onSubmit={(text) => void runTurn(text)}
        disabled={loading}
        chips={messages.length <= 1 ? (t(lang, "chips") as string[]) : undefined}
        onTalkToPerson={handleTalkToPerson}
      />
    </div>
  );
}
