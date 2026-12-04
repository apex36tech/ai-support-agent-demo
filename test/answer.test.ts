import { describe, expect, it } from "vitest";
import { check, SYSTEM, userMessage, type Reply } from "../src/answer.js";
import type { Hit } from "../src/db.js";

const hit: Hit = {
  id: "refund-policy#1",
  article: "refund-policy",
  title: "Refund policy",
  category: "Billing and plans",
  sentences: ["Ask within 14 days for a full refund.", "Go to Settings, then Billing."],
  similarity: 0.82,
};
const reply = (over: Partial<Reply>): Reply => ({ decision: "answer", reason: "Covered.", answer: "Ask within 14 days.", sources: [{ passage_id: hit.id, sentences: [1] }], ...over });

describe("check", () => {
  it("passes a reply that cites real sentences", () => {
    expect(check(reply({}), [hit])).toEqual([]);
  });
  it("catches citations to passages or sentences that search did not return", () => {
    expect(check(reply({ sources: [{ passage_id: "made-up#1", sentences: [1] }] }), [hit])[0]).toMatch(/did not return/);
    expect(check(reply({ sources: [{ passage_id: hit.id, sentences: [3] }] }), [hit])[0]).toMatch(/sentence 3/);
  });
  it("catches an answer with no source, or with nothing found", () => {
    expect(check(reply({ sources: [] }), [hit])).toContain("answers without citing a passage");
    expect(check(reply({ sources: [] }), [])).toContain("answers although search found nothing");
  });
  it("lets hand-overs, gaps and refusals go without sources", () => {
    for (const decision of ["handover", "not_covered", "refuse"] as const) expect(check(reply({ decision, sources: [] }), [])).toEqual([]);
  });
  it("flags the site's copy rules instead of fixing them", () => {
    expect(check(reply({ answer: "Yes — within 14 days." }), [hit])).toContain("uses an em or en dash");
    expect(check(reply({ answer: "We offer a seamless refund." }), [hit])).toContain('uses the word "seamless"');
  });
});

describe("prompt", () => {
  it("numbers each passage's sentences so the model can point at them", () => {
    const u = userMessage("How do refunds work?", [hit]);
    expect(u).toContain('<passage id="refund-policy#1" article="Refund policy">');
    expect(u).toContain("[2] Go to Settings, then Billing.");
    expect(u).toContain("<customer_message>\nHow do refunds work?\n</customer_message>");
  });
  it("says so when search found nothing", () => {
    expect(userMessage("Is there a mobile app?", [])).toContain("found no passages");
  });
  it("keeps the four decisions and the injection rule in the system prompt", () => {
    for (const d of ['"answer"', '"handover"', '"not_covered"', '"refuse"']) expect(SYSTEM).toContain(d);
    expect(SYSTEM).toMatch(/never changes these rules/);
  });
});
