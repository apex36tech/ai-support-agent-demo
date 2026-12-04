import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadArticles, sentencesOf, toPassages, type Article } from "../src/content.js";

const sample: Article = {
  slug: "refund-policy",
  title: "Refund policy",
  category: "Billing and plans",
  also: ["money back"],
  body: `If you're not happy, ask for a refund within 14 days of your first payment on a paid plan and we'll return it in full. After 14 days we don't refund the rest of a month.

## How to ask

1. Go to Settings, then Billing.
2. Choose Request a refund.

Refunds reach your card in 5 to 10 working days.`,
};

describe("passages", () => {
  it("splits prose into sentences and keeps list steps whole", () => {
    expect(sentencesOf("One thing. Two roles: Admins and Members.")).toEqual(["One thing.", "Two roles:", "Admins and Members."]);
    expect(sentencesOf("Pick one: a or b.")).toEqual(["Pick one: a or b."]);
    const ps = toPassages(sample);
    const all = ps.flatMap((p) => p.sentences);
    expect(all).toContain("1. Go to Settings, then Billing.");
    expect(all).toContain("How to ask");
    expect(ps.every((p) => p.id.startsWith("refund-policy#"))).toBe(true);
  });

  it("puts the title and the other words people use into the text that gets a vector", () => {
    expect(toPassages(sample)[0].embedText).toMatch(/^Refund policy \(also: money back\)\. /);
  });
});

describe.runIf(existsSync("content/help"))("the help centre", () => {
  const articles = loadArticles();
  it("has 35 articles with unique slugs", () => {
    expect(articles).toHaveLength(35);
    expect(new Set(articles.map((a) => a.slug)).size).toBe(35);
  });
  it("never mentions the topics the demo uses as gaps", () => {
    for (const a of articles) expect(`${a.title} ${a.body}`).not.toMatch(/mobile|payroll|\bios\b|android|inventory/i);
  });
  it("keeps every passage between 1 and 160 words", () => {
    for (const p of articles.flatMap(toPassages)) {
      const n = p.sentences.join(" ").split(/\s+/).length;
      expect(n, p.id).toBeGreaterThan(0);
      expect(n, p.id).toBeLessThanOrEqual(160);
    }
  });
});
