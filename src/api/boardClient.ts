import type { Card } from "../core";

export interface CommandResponse {
  ok: boolean;
  msg: string;
  cards?: Card[];
}

type UpdateListener = (cards: Card[]) => void;

const defaultBase =
  (typeof window !== "undefined" && (window as any).__MASONRY_API_BASE) ||
  import.meta.env.VITE_API_BASE ||
  "http://localhost:8787";

export class BoardClient {
  private baseUrl: string;
  private wsUrl: string;
  private ws: WebSocket | null = null;
  private listeners = new Set<UpdateListener>();

  constructor(baseUrl: string = defaultBase) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    const url = new URL(this.baseUrl);
    url.protocol = url.protocol.startsWith("https") ? "wss:" : "ws:";
    url.pathname = "/mcp";
    this.wsUrl = url.toString();
  }

  async fetchBoard(): Promise<Card[]> {
    const res = await fetch(`${this.baseUrl}/api/cards`);
    if (!res.ok) throw new Error(`Failed to fetch cards (${res.status})`);
    const data = await res.json();
    return data.cards ?? [];
  }

  async runCommand(command: string): Promise<CommandResponse> {
    const res = await fetch(`${this.baseUrl}/api/commands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, msg: data?.msg || "Command failed" };
    }
    return data;
  }

  async connect(): Promise<void> {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      const cleanup = () => {
        ws.removeEventListener("open", handleOpen);
        ws.removeEventListener("error", handleError);
      };
      const handleOpen = () => {
        cleanup();
        this.ws = ws;
        ws.addEventListener("message", this.handleMessage);
        ws.addEventListener("close", this.handleClose);
        resolve();
      };
      const handleError = (event: Event) => {
        cleanup();
        reject(event);
      };
      ws.addEventListener("open", handleOpen);
      ws.addEventListener("error", handleError);
    });
  }

  dispose() {
    if (this.ws) {
      this.ws.removeEventListener("message", this.handleMessage);
      this.ws.removeEventListener("close", this.handleClose);
      this.ws.close();
      this.ws = null;
    }
    this.listeners.clear();
  }

  subscribe(listener: UpdateListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private handleMessage = (evt: MessageEvent) => {
    try {
      const payload = JSON.parse(String(evt.data));
      if (payload?.method === "events.boardUpdated") {
        const cards = payload.params?.cards;
        if (Array.isArray(cards)) {
          this.listeners.forEach((listener) => listener(cards));
        }
      }
    } catch {
      // ignore malformed messages
    }
  };

  private handleClose = () => {
    this.ws = null;
  };
}
