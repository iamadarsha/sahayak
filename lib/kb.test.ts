import { describe, expect, it } from "vitest";
import { retrieveKbAnswer } from "./kb";
import { checkScope } from "./scope";
import { parseNeed } from "./domain";

describe("kb retrieval — must answer properly", () => {
  const cases: Array<[string, string]> = [
    ["what can you do for me", "meta-01"],
    ["what is the price of your products", "cat-02"],
    ["tell me the price of your product", "cat-02"],
    ["is emi available", "emi-01"],
    ["cash on delivery kitna advance", "cod-02"],
    ["how can i pay", "pay-01"],
    ["how do i maintain it", "ins-04"],
    ["do you sell pesticides", "cat-01"],
    ["what are tv coins", "coin-01"],
    ["will it run on single phase", "ins-02"],
    ["वारंटी कितनी है", "ret-03"],
    ["कितने दिन में डिलीवरी होगी", "del-01"],
    ["ডেলিভারি খরচ কত", "del-02"],
    ["is toolsvilla genuine", "co-01"],
    ["it arrived damaged", "ret-02"],
    ["how do i sell on toolsvilla", "sell-01"],
  ];

  for (const [query, expectedId] of cases) {
    it(`"${query}" -> ${expectedId}`, () => {
      const match = retrieveKbAnswer(query);
      expect(match).not.toBeNull();
      expect(match?.entry.id).toBe(expectedId);
    });
  }
});

describe("scope guard — must refuse politely", () => {
  const generic = [
    "who is the prime minister",
    "cricket score today",
    "write me a python script",
    "tell me a joke",
    "will it rain tomorrow",
    "translate this into french",
  ];
  const competitor = ["what is the price on amazon", "is flipkart cheaper"];
  const advisory = [
    "how much urea per bigha",
    "which pesticide for my paddy",
    "my cow is sick what medicine should i give",
  ];
  const safety = ["how to remove the blade guard", "can i run it without the cover"];
  const accountData = ["what is my password"];

  for (const q of generic) {
    it(`"${q}" -> generic`, () => expect(checkScope(q)?.class).toBe("generic"));
  }
  for (const q of competitor) {
    it(`"${q}" -> competitor`, () => expect(checkScope(q)?.class).toBe("competitor"));
  }
  for (const q of advisory) {
    it(`"${q}" -> advisory`, () => expect(checkScope(q)?.class).toBe("advisory"));
  }
  for (const q of safety) {
    it(`"${q}" -> safety`, () => expect(checkScope(q)?.class).toBe("safety"));
  }
  for (const q of accountData) {
    it(`"${q}" -> accountData`, () => expect(checkScope(q)?.class).toBe("accountData"));
  }
});

describe("scope guard — denyPatterns require both an `any` and a `with` term, not just a shared word", () => {
  it('"do you sell pesticides" is not blocked as advisory (no dosage/quantity term present)', () => {
    expect(checkScope("do you sell pesticides")).toBeNull();
  });
});

describe("machine-need path — must still work exactly as before, unaffected by the router", () => {
  const machineQueries = [
    "I have 8 buffaloes, fodder cutting takes 2 hours daily",
    "मेरे पास 5 भैंस हैं, बिजली सिर्फ सिंगल फेज है",
    "৩ বিঘা জমি, জলের পাম্প লাগবে, বিদ্যুৎ নেই",
  ];

  for (const q of machineQueries) {
    it(`"${q}" passes the scope guard untouched`, () => {
      expect(checkScope(q)).toBeNull();
    });
    it(`"${q}" still resolves a machine intent via parseNeed()`, () => {
      expect(parseNeed(q).intent).not.toBeNull();
    });
  }
});

describe("kb retrieval — below-threshold queries fall through", () => {
  it("a nonsense short string returns null, never a low-confidence guess", () => {
    expect(retrieveKbAnswer("xyz qwerty")).toBeNull();
  });
});
