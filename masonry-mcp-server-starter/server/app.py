from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import Any, Dict
from .store import Store
from .models import Card

app = FastAPI(title="Masonry Card Server")
store = Store()

# --- Static UI (placeholder) ---
app.mount("/static", StaticFiles(directory="web", html=True), name="static")

@app.get("/", response_class=HTMLResponse)
def index():
    return '<!doctype html><meta charset="utf-8"><title>Masonry Cards</title>' \           '<div id="app" style="padding:12px;font:14px system-ui">Open /static/index.html for the React demo.</div>'

# --- REST API ---
@app.get("/api/cards")
def list_cards():
    return [c.model_dump() for c in store.list()]

@app.post("/api/cards")
def create_card(card: Dict[str, Any]):
    c = store.create_card(title=card.get("title") or "Untitled",
                          w=int(card.get("w") or 1), h=int(card.get("h") or 1),
                          mode=card.get("mode") or "sketch",
                          html=card.get("html"), src=card.get("src"))
    return c.model_dump()

@app.get("/api/cards/{id}")
def get_card(id: int):
    c = store.get(id)
    if not c: raise HTTPException(404, "not found")
    return c.model_dump()

@app.patch("/api/cards/{id}")
def patch_card(id: int, patch: Dict[str, Any]):
    c = store.update(id, **patch)
    if not c: raise HTTPException(404, "not found")
    return c.model_dump()

@app.delete("/api/cards/{id}")
def delete_card(id: int):
    ok = store.delete(id)
    if not ok: raise HTTPException(404, "not found")
    return {"ok": True}

@app.post("/api/cards/{id}/resize")
def resize_card(id: int, data: Dict[str, int]):
    c = store.update(id, w=int(data.get("w",1)), h=int(data.get("h",1)))
    if not c: raise HTTPException(404, "not found")
    return {"w": c.w, "h": c.h}

@app.post("/api/cards/{id}/move")
def move_card(id: int, data: Dict[str, int]):
    c = store.move(id, int(data.get("to",1)))
    if not c: raise HTTPException(404, "not found")
    return {"order": c.order}

@app.post("/api/cards/swap")
def swap_cards(data: Dict[str, int]):
    ok = store.swap(int(data.get("a",0)), int(data.get("b",0)))
    if not ok: raise HTTPException(400, "bad ids")
    return {"ok": True}

@app.post("/api/cards/{id}/content")
def set_content(id: int, data: Dict[str, Any]):
    mode = data.get("mode")
    if mode not in {"html","iframe","equation","sketch"}:
        raise HTTPException(400, "bad mode")
    c = store.update(id, mode=mode, html=data.get("html"), src=data.get("src"))
    if not c: raise HTTPException(404, "not found")
    return c.model_dump()

@app.post("/api/cards/{id}/zoom")
def zoom_card(id: int, data: Dict[str, Any]):
    c = store.update(id, zoom=float(data.get("zoom",1.0)))
    if not c: raise HTTPException(404, "not found")
    return {"zoom": c.zoom}

@app.post("/api/cards/{id}/maximize")
def maximize_card(id: int, data: Dict[str, Any]):
    c = store.update(id, maximized=bool(data.get("maximized", False)))
    if not c: raise HTTPException(404, "not found")
    return {"maximized": c.maximized}

@app.post("/api/cards/{id}/summarize")
def summarize_card(id: int):
    c = store.get(id)
    if not c: raise HTTPException(404, "not found")
    # Deterministic stub; wire an LLM in the future
    c.summary = f"{c.title}: {len((c.html or '') + (c.src or ''))} chars content"
    return {"summary": c.summary}

# --- MCP over WebSocket (JSON-RPC) ---
# Minimal JSON-RPC style, not a full MCP reference implementation; enough for agents.
@app.websocket("/mcp")
async def mcp_ws(ws: WebSocket):
    await ws.accept()
    try:
        while True:
            msg = await ws.receive_json()
            rpc_id = msg.get("id")
            method = msg.get("method")
            params = msg.get("params") or {}
            try:
                result = await handle_rpc(method, params)
                await ws.send_json({"id": rpc_id, "result": {"ok": True, "data": result}})
            except Exception as e:
                await ws.send_json({"id": rpc_id, "error": {"code": "server_error", "message": str(e)}})
    except WebSocketDisconnect:
        return

async def handle_rpc(method: str, params: dict):
    if method == "cards.list":
        return {"cards": [c.model_dump() for c in store.list()]}
    if method == "cards.get":
        c = store.get(int(params["id"]))
        if not c: raise Exception("not found")
        return {"card": c.model_dump()}
    if method == "cards.summary":
        c = store.get(int(params["id"]))
        if not c: raise Exception("not found")
        c.summary = f"{c.title}: {len((c.html or '') + (c.src or ''))} chars content"
        return {"summary": c.summary}
    if method == "cards.create":
        c = store.create_card(title=params.get("title") or "Untitled",
                              w=int(params.get("w") or 1), h=int(params.get("h") or 1),
                              mode=params.get("mode") or "sketch",
                              html=params.get("html"), src=params.get("src"))
        return {"card": c.model_dump()}
    if method == "cards.update":
        cid = int(params["id"]); patch = params.get("patch") or {}
        c = store.update(cid, **patch); 
        if not c: raise Exception("not found")
        return {"card": c.model_dump()}
    if method == "cards.delete":
        ok = store.delete(int(params["id"])); 
        if not ok: raise Exception("not found")
        return {"ok": True}
    if method == "cards.move":
        c = store.move(int(params["id"]), int(params["to"]))
        if not c: raise Exception("not found")
        return {"order": c.order}
    if method == "cards.swap":
        ok = store.swap(int(params["a"]), int(params["b"]))
        if not ok: raise Exception("bad ids")
        return {"ok": True}
    if method == "cards.resize":
        c = store.update(int(params["id"]), w=int(params["w"]), h=int(params["h"]))
        if not c: raise Exception("not found")
        return {"w": c.w, "h": c.h}
    if method == "cards.setContent":
        cid = int(params["id"])
        c = store.update(cid, html=params.get("html"), src=params.get("src"))
        if not c: raise Exception("not found")
        return {"card": c.model_dump()}
    if method == "cards.setMode":
        cid = int(params["id"])
        m = params["mode"]
        if m not in {"sketch","html","iframe","equation"}: raise Exception("bad mode")
        c = store.update(cid, mode=m)
        if not c: raise Exception("not found")
        return {"card": c.model_dump()}
    if method == "cards.zoom":
        c = store.update(int(params["id"]), zoom=float(params["zoom"]))
        if not c: raise Exception("not found")
        return {"zoom": c.zoom}
    if method == "cards.maximize":
        c = store.update(int(params["id"]), maximized=bool(params["maximized"]))
        if not c: raise Exception("not found")
        return {"maximized": c.maximized}
    raise Exception("method_not_found")
