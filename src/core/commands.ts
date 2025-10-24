import { MAX_H, MAX_W } from "./constants.js";
import { clamp, evaluateEquation, parseSize } from "./utils.js";
import type { Card } from "./types.js";

export interface CommandOptions {
  command: string;
  cards: Card[];
  evaluator?: typeof evaluateEquation;
}

export interface CommandResult {
  ok: boolean;
  msg: string;
  cards?: Card[];
}

const defaultEvaluator = evaluateEquation;

export async function runCommand({
  command,
  cards,
  evaluator = defaultEvaluator,
}: CommandOptions): Promise<CommandResult> {
  const text = command.trim();
  const lower = text.toLowerCase().replace(/\s+/g, " ");
  if (!lower) return { ok: false, msg: "Empty command" };

  const next = cards.map((card) => ({ ...card }));

  const findCard = (id: number) => next.find((c) => c.id === id);

  if (lower === "help") {
    return {
      ok: true,
      msg: 'make|move|swap|shuffle|content|change. Examples: change card 1 to "Hello" - change card 1 to html(https://example.com/in%20html) - change card 1 to md(https://example.com/markdown) - change card 1 to card 2 + <img ...> - change card 1 to https://text.pollinations.ai/...',
    };
  }

  if (lower === "shuffle") {
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    return { ok: true, msg: "Shuffled", cards: next };
  }

  let m = text.match(/^change\s+card\s+(\d+)\s+to\s+([\s\S]+)$/i);
  if (m) {
    const id = parseInt(m[1], 10);
    const card = findCard(id);
    if (!card) return { ok: false, msg: `Card ${id} not found` };
    try {
      const html = await evaluator(m[2], next);
      Object.assign(card, { mode: "equation", html, src: undefined });
      return { ok: true, msg: `Card ${id} content updated`, cards: next };
    } catch {
      return { ok: false, msg: "Failed to evaluate equation" };
    }
  }

  m = text.match(/^content\s+card\s+(\d+)\s+html\s+([\s\S]+)$/i);
  if (m) {
    const id = parseInt(m[1], 10);
    const card = findCard(id);
    if (!card) return { ok: false, msg: `Card ${id} not found` };
    Object.assign(card, { mode: "html", html: m[2], src: undefined });
    return { ok: true, msg: `HTML set on card ${id}`, cards: next };
  }

  m = text.match(/^content\s+card\s+(\d+)\s+iframe\s+(\S+)$/i);
  if (m) {
    const id = parseInt(m[1], 10);
    const card = findCard(id);
    if (!card) return { ok: false, msg: `Card ${id} not found` };
    Object.assign(card, { mode: "iframe", src: m[2], html: undefined });
    return { ok: true, msg: `iFrame set on card ${id}`, cards: next };
  }

  m = lower.match(/^content card (\d+) clear$/);
  if (m) {
    const id = parseInt(m[1], 10);
    const card = findCard(id);
    if (!card) return { ok: false, msg: `Card ${id} not found` };
    Object.assign(card, { mode: "sketch", html: undefined, src: undefined });
    return { ok: true, msg: `Cleared content on card ${id}`, cards: next };
  }

  m = lower.match(/^make card (\d+) (\d+x\d+)$/);
  if (m) {
    const id = parseInt(m[1], 10);
    const card = findCard(id);
    if (!card) return { ok: false, msg: `Card ${id} not found` };
    const sz = parseSize(m[2]);
    if (!sz) return { ok: false, msg: "Invalid size syntax" };
    card.w = clamp(sz.w, 1, MAX_W);
    card.h = clamp(sz.h, 1, MAX_H);
    return { ok: true, msg: `Card ${id} -> ${card.w}x${card.h}`, cards: next };
  }

  m = lower.match(/^move card (\d+) to (\d+)$/);
  if (m) {
    const id = parseInt(m[1], 10);
    const card = findCard(id);
    if (!card) return { ok: false, msg: `Card ${id} not found` };
    const pos = Math.max(1, Math.min(next.length, parseInt(m[2], 10))) - 1;
    const currentIndex = next.findIndex((c) => c.id === id);
    if (currentIndex === -1) return { ok: false, msg: `Card ${id} not found` };
    const [item] = next.splice(currentIndex, 1);
    next.splice(pos, 0, item);
    return { ok: true, msg: `Moved card ${id} to ${pos + 1}`, cards: next };
  }

  m = lower.match(/^swap card (\d+) and (\d+)$/);
  if (m) {
    const a = parseInt(m[1], 10);
    const b = parseInt(m[2], 10);
    if (a === b) return { ok: false, msg: "Provide two different card ids" };
    const ia = next.findIndex((c) => c.id === a);
    const ib = next.findIndex((c) => c.id === b);
    if (ia === -1 || ib === -1) {
      return { ok: false, msg: `Missing card ${ia === -1 ? a : b}` };
    }
    [next[ia], next[ib]] = [next[ib], next[ia]];
    return { ok: true, msg: `Swapped ${a} <-> ${b}`, cards: next };
  }

  return { ok: false, msg: "Unknown command. Type 'help' for syntax." };
}
