export type CardMode = "sketch" | "html" | "iframe" | "equation";

export interface Card {
  id: number;
  title: string;
  w: number;
  h: number;
  mode: CardMode;
  html?: string;
  src?: string;
  zoom?: number;
  maximized?: boolean;
  summary?: string;
  order?: number;
}

export interface BoardSnapshot {
  cards: Card[];
}
