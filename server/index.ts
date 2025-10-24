import cors from "cors";
import express from "express";
import { createServer } from "http";
import { WebSocket, WebSocketServer } from "ws";
import {
  BoardStore,
  buildInitialCards,
  CreateCardInput,
  UpdateCardInput,
} from "../src/core/store.js";
import { runCommand } from "../src/core/commands.js";

type RpcRequest = {
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
};

type RpcResponse =
  | { id: RpcRequest["id"]; result: unknown }
  | { id: RpcRequest["id"]; error: { code: string; message: string } };

const PORT = Number(process.env.PORT || 8787);
const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const store = new BoardStore(buildInitialCards());

const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: "/mcp" });
const clients = new Set<WebSocket>();

function snapshot() {
  return store.snapshot();
}

function requireSummary(summary: unknown) {
  if (typeof summary !== "string" || !summary.trim()) {
    throw new Error("summary is required");
  }
}

function applyCardUpdate(id: number, patch: UpdateCardInput) {
  if (
    patch.summary === undefined &&
    (patch.html !== undefined ||
      patch.src !== undefined ||
      patch.mode !== undefined)
  ) {
    throw new Error("summary is required when updating card content");
  }
  const card = store.update(id, patch);
  if (!card) throw new Error("not found");
  broadcastBoard();
  return card;
}

function broadcastBoard() {
  const payload = JSON.stringify({
    method: "events.boardUpdated",
    params: { cards: snapshot() },
  });
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

async function executeCommand(command: string) {
  const result = await runCommand({ command, cards: snapshot() });
  if (result.cards) {
    store.setCards(result.cards);
    broadcastBoard();
    return { ...result, cards: snapshot() };
  }
  return result;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/cards", (_req, res) => {
  res.json({ cards: snapshot() });
});

app.post("/api/cards", (req, res) => {
  try {
    requireSummary(req.body?.summary);
    const input: CreateCardInput = {
      title: req.body?.title,
      w: req.body?.w,
      h: req.body?.h,
      mode: req.body?.mode,
      html: req.body?.html,
      src: req.body?.src,
      summary: req.body?.summary,
    };
    const card = store.create(input);
    broadcastBoard();
    res.status(201).json({ card });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

app.get("/api/cards/:id", (req, res) => {
  const card = store.get(Number(req.params.id));
  if (!card) return res.status(404).json({ error: "not found" });
  res.json({ card });
});

app.patch("/api/cards/:id", (req, res) => {
  try {
    const id = Number(req.params.id);
    const patch: UpdateCardInput = {
      title: req.body?.title,
      w: req.body?.w,
      h: req.body?.h,
      mode: req.body?.mode,
      html: req.body?.html,
      src: req.body?.src,
      summary: req.body?.summary,
      zoom: req.body?.zoom,
      maximized: req.body?.maximized,
    };
    const card = applyCardUpdate(id, patch);
    res.json({ card });
  } catch (error) {
    const message = (error as Error).message;
    res.status(message === "not found" ? 404 : 400).json({ error: message });
  }
});

app.delete("/api/cards/:id", (req, res) => {
  const ok = store.delete(Number(req.params.id));
  if (!ok) return res.status(404).json({ error: "not found" });
  broadcastBoard();
  res.json({ ok: true });
});

app.post("/api/cards/:id/resize", (req, res) => {
  try {
    const card = applyCardUpdate(Number(req.params.id), {
      w: req.body?.w,
      h: req.body?.h,
      summary: req.body?.summary,
    });
    res.json({ w: card.w, h: card.h });
  } catch (error) {
    const message = (error as Error).message;
    res.status(message === "not found" ? 404 : 400).json({ error: message });
  }
});

app.post("/api/cards/:id/move", (req, res) => {
  const card = store.move(Number(req.params.id), Number(req.body?.to ?? 1));
  if (!card) return res.status(404).json({ error: "not found" });
  broadcastBoard();
  res.json({ order: card.order });
});

app.post("/api/cards/swap", (req, res) => {
  const ok = store.swap(Number(req.body?.a), Number(req.body?.b));
  if (!ok) return res.status(400).json({ error: "bad ids" });
  broadcastBoard();
  res.json({ ok: true });
});

app.post("/api/cards/:id/zoom", (req, res) => {
  try {
    const card = applyCardUpdate(Number(req.params.id), {
      zoom: req.body?.zoom,
    });
    res.json({ zoom: card.zoom });
  } catch (error) {
    const message = (error as Error).message;
    res.status(message === "not found" ? 404 : 400).json({ error: message });
  }
});

app.post("/api/cards/:id/maximize", (req, res) => {
  try {
    const card = applyCardUpdate(Number(req.params.id), {
      maximized: req.body?.maximized,
    });
    res.json({ maximized: card.maximized });
  } catch (error) {
    const message = (error as Error).message;
    res.status(message === "not found" ? 404 : 400).json({ error: message });
  }
});

app.post("/api/commands", async (req, res) => {
  try {
    const command = String(req.body?.command ?? "");
    if (!command.trim()) throw new Error("command required");
    const result = await executeCommand(command);
    res.json(result);
  } catch (error) {
    res.status(400).json({ ok: false, msg: (error as Error).message });
  }
});

function rpcError(id: RpcRequest["id"], message: string): RpcResponse {
  return { id, error: { code: "server_error", message } };
}

async function handleRpc(method: string, params: Record<string, unknown>) {
  switch (method) {
    case "cards.list":
      return { cards: snapshot() };
    case "cards.get": {
      const card = store.get(Number(params.id));
      if (!card) throw new Error("not found");
      return { card };
    }
    case "cards.summary": {
      const card = store.get(Number(params.id));
      if (!card) throw new Error("not found");
      return {
        summary: card.summary || `${card.title}: ${card.html?.length ?? 0} chars`,
      };
    }
    case "cards.create": {
      requireSummary(params.summary);
      const card = store.create({
        title: params.title as string | undefined,
        w: params.w as number | undefined,
        h: params.h as number | undefined,
        mode: params.mode as any,
        html: params.html as string | undefined,
        src: params.src as string | undefined,
        summary: params.summary as string,
      });
      broadcastBoard();
      return { card };
    }
    case "cards.update": {
      const card = applyCardUpdate(Number(params.id), params.patch as UpdateCardInput);
      return { card };
    }
    case "cards.delete": {
      const ok = store.delete(Number(params.id));
      if (!ok) throw new Error("not found");
      broadcastBoard();
      return { ok: true };
    }
    case "cards.move": {
      const card = store.move(Number(params.id), Number(params.to));
      if (!card) throw new Error("not found");
      broadcastBoard();
      return { order: card.order };
    }
    case "cards.swap": {
      const ok = store.swap(Number(params.a), Number(params.b));
      if (!ok) throw new Error("bad ids");
      broadcastBoard();
      return { ok: true };
    }
    case "cards.resize": {
      const card = applyCardUpdate(Number(params.id), {
        w: Number(params.w),
        h: Number(params.h),
        summary: params.summary as string | undefined,
      });
      return { w: card.w, h: card.h };
    }
    case "cards.setContent": {
      const card = applyCardUpdate(Number(params.id), {
        html: (params.html ?? null) as string | null,
        src: (params.src ?? null) as string | null,
        summary: params.summary as string | undefined,
      });
      return { card };
    }
    case "cards.setMode": {
      const card = applyCardUpdate(Number(params.id), {
        mode: params.mode as any,
        summary: params.summary as string | undefined,
      });
      return { card };
    }
    case "cards.zoom": {
      const card = applyCardUpdate(Number(params.id), {
        zoom: Number(params.zoom),
      });
      return { zoom: card.zoom };
    }
    case "cards.maximize": {
      const card = applyCardUpdate(Number(params.id), {
        maximized: Boolean(params.maximized),
      });
      return { maximized: card.maximized };
    }
    case "commands.run": {
      if (typeof params.command !== "string") throw new Error("command required");
      return executeCommand(params.command);
    }
    default:
      throw new Error("method_not_found");
  }
}

wss.on("connection", (ws) => {
  clients.add(ws);
  ws.on("message", async (data) => {
    let request: RpcRequest;
    try {
      request = JSON.parse(String(data)) as RpcRequest;
    } catch {
      ws.send(JSON.stringify(rpcError(null, "invalid_json")));
      return;
    }

    try {
      const result = await handleRpc(request.method, request.params ?? {});
      const response: RpcResponse = { id: request.id ?? null, result };
      ws.send(JSON.stringify(response));
    } catch (error) {
      ws.send(JSON.stringify(rpcError(request.id ?? null, (error as Error).message)));
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
  });

  ws.send(
    JSON.stringify({
      method: "events.boardUpdated",
      params: { cards: snapshot() },
    })
  );
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
