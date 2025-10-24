# Technical Specification — Masonry Card Server + MCP

## 1. Architecture
- **FastAPI HTTP server** serves REST endpoints and static web UI.
- **WebSocket / JSON-RPC** endpoint `/mcp` implements MCP tools.
- **State store** (in memory) keeps a `Board` of `Card` objects; replaceable by a persistence adapter.
- **Renderer** is a React page (served statically) using Masonry and a command console.

## 2. Data Model
```python
class Card(TypedDict):
    id: int
    title: str
    w: int   # 1..4
    h: int   # 1..24
    order: int
    mode: Literal["sketch","html","iframe","equation"]
    html: Optional[str]
    src: Optional[str]
    summary: str
    zoom: float          # 0.1..2.0
    maximized: bool
```
`Board` is a list of `Card` plus counters.

## 3. REST API (subset)
- `GET /api/cards` → `[Card]`
- `POST /api/cards` body `{title?, w?, h?, mode?, html?, src?}` → `Card`
- `GET /api/cards/{id}` → `Card`
- `PATCH /api/cards/{id}` → partial update
- `DELETE /api/cards/{id}` → `{ok}`
- `POST /api/cards/{id}/resize` → `{w,h}`
- `POST /api/cards/{id}/move` body `{to:int}` → `{order}`
- `POST /api/cards/swap` body `{a:int,b:int}`
- `POST /api/cards/{id}/content` body `{mode, html?, src?}`
- `POST /api/cards/{id}/zoom` body `{zoom:float}`
- `POST /api/cards/{id}/maximize` body `{maximized:bool}`
- `POST /api/cards/{id}/summarize` → `{summary}`

All responses JSON; validation via Pydantic.

## 4. MCP Tools (JSON-RPC over WS)
**Method names:** `cards.list`, `cards.get`, `cards.summary`, `cards.create`, `cards.update`, `cards.delete`, `cards.move`, `cards.swap`, `cards.resize`, `cards.setContent`, `cards.setMode`, `cards.zoom`, `cards.maximize`.

Schemas live in `docs/MCP_TOOLS.md`.

## 5. Content Handling
Untrusted HTML/JS is rendered via `<iframe sandbox="allow-scripts" srcdoc="...">`. Large content scrolls within fixed shell height. Remote fetches going through equation engine must obey size limit (default 256KB) and timeout (3s).

## 6. Interactions
- **Reorder:** pointer drag with inertial thresholds; `POST /move` updates order.
- **Resize:** handle at SE corner; updates W/H with grid snapping; PATCH card.
- **Zoom:** wheel/pinch sets `zoom` on card; content scales in inner iframe.
- **Maximize:** toggles full-viewport modal; ESC to exit.

## 7. Tests
- Pytest for store & API. JSON-RPC contract tests for MCP. Fixture boards. Hostile HTML fixtures to ensure sandboxing and layout integrity.
