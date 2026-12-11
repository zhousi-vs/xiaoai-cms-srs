import type { SensitiveWord } from "./types";

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

export function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hasRichContent(html: string): boolean {
  if (stripHtml(html).length > 0) return true;
  return /<img\b/i.test(html);
}

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  const allowed = new Set(["P", "BR", "STRONG", "EM", "B", "I", "UL", "OL", "LI", "H2", "H3", "BLOCKQUOTE", "IMG", "DIV"]);
  const walk = (node: Node) => {
    const children = [...node.childNodes];
    children.forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!allowed.has(el.tagName)) {
          el.replaceWith(...[...el.childNodes]);
          return;
        }
        [...el.attributes].forEach((attr) => {
          if (el.tagName === "IMG" && attr.name === "src") {
            const src = attr.value;
            if (!src.startsWith("data:image/") && !src.startsWith("blob:")) el.removeAttribute("src");
          } else if (attr.name !== "src") {
            el.removeAttribute(attr.name);
          }
        });
        walk(el);
      }
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

export interface ScanHit {
  word: string;
  level: SensitiveWord["level"];
}

export function scanContent(text: string, words: SensitiveWord[]): ScanHit[] {
  const plain = text.toLowerCase();
  const hits: ScanHit[] = [];
  words
    .filter((w) => w.enabled && w.word.trim().length >= 2)
    .forEach((w) => {
      if (plain.includes(w.word.trim().toLowerCase())) hits.push({ word: w.word, level: w.level });
    });
  return hits;
}

export function coverSvg(label: string, c1: string, c2: string): string {
  const safe = label.replace(/[<>&]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="800" height="480" fill="url(#g)"/><text x="400" y="260" text-anchor="middle" fill="white" font-size="54" font-family="PingFang SC, Microsoft YaHei, sans-serif">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
