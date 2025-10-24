import { MAX_H, MAX_W } from "./constants.js";
import type { Card } from "./types.js";

export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

export function parseSize(str: string) {
  const m = String(str).trim().toLowerCase().match(/^(\d+)x(\d+)$/);
  if (!m) return null;
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10) };
}

export const prettySize = (w: number, h: number) => `${w}x${h}`;

export const escapeHTML = (s: string) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

export function isPollinationsText(url: string) {
  try {
    const u = new URL(url);
    return u.hostname.endsWith("text.pollinations.ai");
  } catch {
    return false;
  }
}

function isWrappedFnToken(token: string, name: string) {
  const m = token.match(new RegExp(`^${name}\\((.*)\\)$`, "i"));
  return m ? m[1].trim() : null;
}

export function tokenizeEquation(expr: string) {
  const out: string[] = [];
  let buf = "";
  let inQuotes = false;
  let parenDepth = 0;
  let escapeNext = false;
  for (const ch of expr) {
    if (escapeNext) {
      buf += ch;
      escapeNext = false;
      continue;
    }
    if (inQuotes && ch === "\\") {
      escapeNext = true;
      buf += ch;
      continue;
    }
    if (ch === '"') {
      inQuotes = !inQuotes;
      buf += ch;
      continue;
    }
    if (!inQuotes) {
      if (ch === "(") parenDepth += 1;
      else if (ch === ")" && parenDepth > 0) parenDepth -= 1;
      if (ch === "+" && parenDepth === 0) {
        const token = buf.trim();
        if (token) out.push(token);
        buf = "";
        continue;
      }
    }
    buf += ch;
  }
  const last = buf.trim();
  if (last) out.push(last);
  return out;
}

export function markdownToHtml(src: string) {
  const esc = (s: string) => escapeHTML(s);
  const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let inList = false as boolean;
  let listType: "ul" | "ol" | null = null;
  const flushList = () => {
    if (inList) {
      out.push(`</${listType}>`);
      inList = false;
      listType = null;
    }
  };
  const flushP = (buf: string[]) => {
    if (buf.length) {
      out.push(`<p>${buf.join(" ")}</p>`);
      buf.length = 0;
    }
  };
  let pbuf: string[] = [];
  let fenceLang: string | null = null;
  let fenceBuf: string[] = [];

  const flushFence = () => {
    if (fenceLang === null) return;
    const raw = fenceBuf.join("\n");
    const langLower = fenceLang.toLowerCase();
    if (langLower === "html" || langLower === "htm") {
      out.push(raw);
    } else {
      const code = esc(raw);
      const langClass = fenceLang ? ` class="lang-${fenceLang}"` : "";
      out.push(`<pre><code${langClass}>${code}</code></pre>`);
    }
    fenceLang = null;
    fenceBuf = [];
  };

  for (const rawLine of lines) {
    const fenceMatch = rawLine.match(/^```(\w+)?\s*$/);
    if (fenceMatch) {
      if (fenceLang === null) {
        flushP(pbuf);
        flushList();
        fenceLang = fenceMatch[1] ?? "";
        fenceBuf = [];
      } else {
        flushFence();
      }
      continue;
    }
    if (fenceLang !== null) {
      fenceBuf.push(rawLine);
      continue;
    }

    const line = rawLine.trim();
    if (!line) {
      flushP(pbuf);
      flushList();
      continue;
    }

    const hm = line.match(/^(#{1,3})\s+(.*)$/);
    if (hm) {
      flushP(pbuf);
      flushList();
      const level = hm[1].length;
      out.push(`<h${level}>${esc(hm[2])}</h${level}>`);
      continue;
    }
    let lm: RegExpMatchArray | null = line.match(/^[-*]\s+(.*)$/);
    let ordered = false;
    if (!lm) {
      lm = line.match(/^(\d+)\.\s+(.*)$/);
      ordered = !!lm;
    }
    if (lm) {
      flushP(pbuf);
      if (!inList) {
        listType = ordered ? "ol" : "ul";
        out.push(`<${listType}>`);
        inList = true;
      }
      const itemContent = esc(ordered ? lm[2] : lm[1]);
      out.push(`<li>${itemContent}</li>`);
      continue;
    }
    let s = esc(line)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
    pbuf.push(s);
  }
  flushFence();
  flushP(pbuf);
  flushList();
  return out.join("");
}

export const isImageTagLiteral = (s: string) =>
  /^<img\b[\s\S]*?>$/i.test(s.trim());

export function unwrapHtmlFence(content: string) {
  const match = content.match(/```html\s*[\r\n]+([\s\S]*?)```/i);
  if (match) return match[1].trim();
  return content;
}

export function snapshotCardHTML(card: Card) {
  const title = escapeHTML(card.title);
  if (card.mode === "sketch") {
    return `<div><strong>${title}</strong><div style="margin-top:6px;height:64px;border:2px dashed #999;border-radius:8px"></div></div>`;
  }
  if (card.mode === "html") return card.html || "";
  if (card.mode === "iframe") {
    const safe = card.src ? escapeHTML(card.src) : "";
    return `<div><strong>${title}</strong><div style="margin-top:6px">[iframe: ${safe}]</div></div>`;
  }
  return `<div><strong>${title}</strong></div>`;
}

export async function evaluateEquation(expr: string, cards: Card[]) {
  const trimmed = expr.trim();
  const mQuoted = trimmed.match(/^"([\s\S]*)"$/);
  if (mQuoted) return `<div>${escapeHTML(mQuoted[1])}</div>`;
  const parts = tokenizeEquation(trimmed);
  let html = "";
  for (const part of parts) {
    const htmlUrl = isWrappedFnToken(part, "html");
    if (htmlUrl) {
      try {
        const res = await fetch(htmlUrl);
        const txt = await res.text();
        html += unwrapHtmlFence(txt);
      } catch {
        html += `<em>(failed to fetch HTML)</em>`;
      }
      continue;
    }
    const mdUrl =
      isWrappedFnToken(part, "md") || isWrappedFnToken(part, "markdown");
    if (mdUrl) {
      try {
        const res = await fetch(mdUrl);
        const txt = await res.text();
        html += markdownToHtml(txt);
      } catch {
        html += `<em>(failed to fetch Markdown)</em>`;
      }
      continue;
    }
    const mCard = part.match(/^card\s+(\d+)$/i);
    if (mCard) {
      const id = parseInt(mCard[1], 10);
      const c = cards.find((x) => x.id === id);
      html += c ? snapshotCardHTML(c) : `<em>(missing card ${id})</em>`;
      continue;
    }
    if (/^https?:\/\//i.test(part) && isPollinationsText(part)) {
      try {
        const res = await fetch(part);
        const txt = await res.text();
        const looksHtml = /^[\s\n]*</.test(txt);
        html += looksHtml ? txt : markdownToHtml(txt);
      } catch {
        html += `<em>(failed to fetch text)</em>`;
      }
      continue;
    }
    if (isImageTagLiteral(part)) {
      html += part;
      continue;
    }
    html += `<span>${escapeHTML(part)}</span>`;
  }
  return html || "<em>(empty)</em>";
}

export function validateSize(size: { w: number; h: number }) {
  return {
    w: clamp(size.w, 1, MAX_W),
    h: clamp(size.h, 1, MAX_H),
  };
}
