// Loads the Billpond help centre (content/help/**/*.md) and splits each article into passages.
// A passage is a few sentences long: short enough to point at the exact part an answer used,
// long enough to make sense on its own.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export interface Article {
  slug: string;
  title: string;
  category: string;
  also: string[];
  body: string;
}

export interface Passage {
  id: string; // <article slug>#<n>
  article: string;
  title: string;
  category: string;
  ord: number;
  sentences: string[];
  /** What gets turned into a vector: the title and the other words people use give the passage context. */
  embedText: string;
}

const MIN_WORDS = 35;
const MAX_WORDS = 110;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".md") && name !== "README.md" ? [p] : [];
  });
}

export function loadArticles(root = "content/help"): Article[] {
  return walk(root)
    .sort()
    .map((file) => {
      const { data, content } = matter(readFileSync(file, "utf8"));
      for (const key of ["title", "category", "slug"]) {
        if (typeof data[key] !== "string" || !data[key]) throw new Error(`${file}: front matter is missing "${key}"`);
      }
      return {
        slug: data.slug,
        title: data.title,
        category: data.category,
        also: Array.isArray(data.also) ? data.also.map(String) : [],
        body: content.trim(),
      };
    });
}

/** Markdown blocks as plain text. List items and headings are "whole": never split into sentences. */
function blocks(body: string): { text: string; whole: boolean }[] {
  const out: { text: string; whole: boolean }[] = [];
  for (const para of body.split(/\n\s*\n/)) {
    const lines = para.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => /^(\d+\.|[-*])\s+/.test(l))) {
      // A list: each item is its own sentence, keeping the number so steps stay in order
      for (const l of lines) out.push({ text: l.replace(/^[-*]\s+/, ""), whole: true });
    } else {
      const text = lines.join(" ");
      out.push({ text, whole: /^#+\s/.test(text) });
    }
  }
  return out
    .map((b) => ({ ...b, text: b.text.replace(/^#+\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").trim() }))
    .filter((b) => b.text);
}

/** Split a prose block into sentences. List items and headings are already one sentence each. */
export function sentencesOf(block: string): string[] {
  return block
    .split(/(?<=[.!?:])\s+(?=[A-Z0-9"“(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function toPassages(a: Article): Passage[] {
  const groups: string[][] = [];
  let cur: string[] = [];
  let n = 0;
  for (const b of blocks(a.body)) {
    const ss = b.whole ? [b.text] : sentencesOf(b.text);
    const w = words(b.text);
    if (cur.length && n + w > MAX_WORDS && n >= MIN_WORDS) {
      groups.push(cur);
      cur = [];
      n = 0;
    }
    cur.push(...ss);
    n += w;
  }
  if (cur.length) {
    // A short tail joins the passage before it rather than standing alone
    if (groups.length && n < MIN_WORDS / 2) groups[groups.length - 1].push(...cur);
    else groups.push(cur);
  }
  const about = a.also.length ? ` (also: ${a.also.join(", ")})` : "";
  return groups.map((sentences, i) => ({
    id: `${a.slug}#${i + 1}`,
    article: a.slug,
    title: a.title,
    category: a.category,
    ord: i + 1,
    sentences,
    embedText: `${a.title}${about}. ${sentences.join(" ")}`,
  }));
}
