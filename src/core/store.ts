import { MAX_H, MAX_W } from "./constants.js";
import type { Card, CardMode } from "./types.js";
import { clamp, validateSize } from "./utils.js";

export interface CreateCardInput {
  title?: string;
  w?: number;
  h?: number;
  mode?: CardMode;
  html?: string;
  src?: string;
  summary?: string;
}

export interface UpdateCardInput {
  title?: string;
  w?: number;
  h?: number;
  mode?: CardMode;
  html?: string | null;
  src?: string | null;
  zoom?: number;
  maximized?: boolean;
  summary?: string;
}

const SEED_TITLES = [
  "Negotiation Map",
  "BATNA & ZOPA",
  "Anchoring",
  "Framing",
  "Active Listening",
  "Mirroring & Labeling",
  "Questions",
  "Concessions",
  "Packages",
  "Standards",
  "Closing",
  "Ethics",
] as const;

export function buildInitialCards(): Card[] {
  return SEED_TITLES.map((title, index) => ({
    id: index + 1,
    title,
    w: index === 0 ? 2 : 1,
    h: index === 0 ? 2 : index === 1 ? 2 : 1,
    mode: "sketch",
    order: index + 1,
    zoom: 1,
    maximized: false,
    summary: `${title} summary pending`,
  }));
}

export class BoardStore {
  private cards: Card[];
  private nextId: number;

  constructor(seed: Card[] = buildInitialCards()) {
    this.cards = seed.map((card) => ({ ...card }));
    this.nextId = this.cards.reduce((max, c) => Math.max(max, c.id), 0) + 1;
  }

  snapshot(): Card[] {
    return this.sortedCards().map((card) => ({ ...card }));
  }

  get(id: number) {
    return this.cards.find((c) => c.id === id) || null;
  }

  setCards(next: Card[]) {
    this.cards = next.map((c) => ({ ...c }));
    this.nextId = this.cards.reduce((max, c) => Math.max(max, c.id), 0) + 1;
  }

  reset(seed: Card[] = buildInitialCards()) {
    this.cards = seed.map((c) => ({ ...c }));
    this.nextId = this.cards.reduce((max, c) => Math.max(max, c.id), 0) + 1;
  }

  create(input: CreateCardInput = {}) {
    const size = validateSize({
      w: clamp(input.w ?? 1, 1, MAX_W),
      h: clamp(input.h ?? 1, 1, MAX_H),
    });
    const card: Card = {
      id: this.nextId++,
      title: input.title?.trim() || "Untitled",
      w: size.w,
      h: size.h,
      mode: input.mode || "sketch",
      html: input.html ?? undefined,
      src: input.src ?? undefined,
      zoom: 1,
      maximized: false,
      summary: input.summary || "",
      order: this.cards.length + 1,
    };
    this.cards.push(card);
    return { ...card };
  }

  update(id: number, patch: UpdateCardInput) {
    const card = this.cards.find((c) => c.id === id);
    if (!card) return null;

    if (patch.title !== undefined) {
      card.title = patch.title.trim() || card.title;
    }
    if (patch.mode) {
      card.mode = patch.mode;
    }
    if (patch.summary !== undefined) {
      card.summary = patch.summary;
    }
    if (patch.html !== undefined) {
      card.html = patch.html === null ? undefined : patch.html;
    }
    if (patch.src !== undefined) {
      card.src = patch.src === null ? undefined : patch.src;
    }
    if (patch.zoom !== undefined) {
      card.zoom = clamp(patch.zoom, 0.1, 2);
    }
    if (patch.maximized !== undefined) {
      card.maximized = !!patch.maximized;
    }
    if (patch.w !== undefined || patch.h !== undefined) {
      const size = validateSize({
        w: patch.w ?? card.w,
        h: patch.h ?? card.h,
      });
      card.w = size.w;
      card.h = size.h;
    }

    return { ...card };
  }

  delete(id: number) {
    const before = this.cards.length;
    this.cards = this.cards.filter((c) => c.id !== id);
    if (this.cards.length === before) return false;
    this.recalculateOrder();
    return true;
  }

  move(id: number, to: number) {
    const cards = this.sortedCards();
    const card = cards.find((c) => c.id === id);
    if (!card) return null;
    cards.splice(cards.indexOf(card), 1);
    const target = Math.max(1, Math.min(cards.length + 1, to));
    cards.splice(target - 1, 0, card);
    this.reassign(cards);
    return { ...card };
  }

  swap(a: number, b: number) {
    if (a === b) return false;
    const cards = this.sortedCards();
    const ia = cards.findIndex((c) => c.id === a);
    const ib = cards.findIndex((c) => c.id === b);
    if (ia === -1 || ib === -1) return false;
    [cards[ia], cards[ib]] = [cards[ib], cards[ia]];
    this.reassign(cards);
    return true;
  }

  private sortedCards() {
    return [...this.cards].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id - b.id
    );
  }

  private reassign(cards: Card[]) {
    cards.forEach((card, idx) => {
      card.order = idx + 1;
    });
    this.cards = cards;
  }

  private recalculateOrder() {
    this.cards = this.sortedCards().map((card, idx) => ({
      ...card,
      order: idx + 1,
    }));
  }
}
