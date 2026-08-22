/**
 * Scope guard — stage 1 of the router, runs BEFORE the need parser. "What is the
 * price on Amazon" and "how much urea per bigha" both score above the KB retrieval
 * threshold against real entries; running retrieval first would leak them through.
 */
import kbData from "@/data/knowledge-base.json";
import { normalize } from "./kb";
import type { Lang } from "./i18n";

export type DenyClass = "competitor" | "advisory" | "safety" | "accountData" | "generic";

interface DenyPattern {
  any: string[];
  with: string[];
}

const scope = (
  kbData as unknown as {
    scope: {
      refusal: Record<DenyClass, Record<Lang, string>>;
      unknownInDomain: { first: Record<Lang, string>; escalate: Record<Lang, string> };
      denyTriggers: Record<DenyClass, string[]>;
      denyPatterns: Partial<Record<DenyClass, DenyPattern[]>>;
    };
  }
).scope;

export const REFUSAL = scope.refusal;
export const UNKNOWN_IN_DOMAIN = scope.unknownInDomain;

const DENY_TRIGGERS = scope.denyTriggers;
const DENY_PATTERNS = scope.denyPatterns;

export interface ScopeMatch {
  class: DenyClass;
  refusal: Record<Lang, string>;
}

/** denyTriggers first (literal substrings), then denyPatterns (an `any` term plus a
 * `with` term, both required — this is what separates "do you sell pesticides" from
 * "which pesticide for my paddy"). Returns null when nothing is out of scope. */
export function checkScope(text: string): ScopeMatch | null {
  const t = normalize(text);

  for (const cls of Object.keys(DENY_TRIGGERS) as DenyClass[]) {
    for (const trigger of DENY_TRIGGERS[cls]) {
      if (t.includes(normalize(trigger))) {
        return { class: cls, refusal: REFUSAL[cls] };
      }
    }
  }

  for (const cls of Object.keys(DENY_PATTERNS) as DenyClass[]) {
    const patterns = DENY_PATTERNS[cls] ?? [];
    for (const p of patterns) {
      const anyHit = p.any.some((term) => t.includes(normalize(term)));
      const withHit = p.with.some((term) => t.includes(normalize(term)));
      if (anyHit && withHit) {
        return { class: cls, refusal: REFUSAL[cls] };
      }
    }
  }

  return null;
}
