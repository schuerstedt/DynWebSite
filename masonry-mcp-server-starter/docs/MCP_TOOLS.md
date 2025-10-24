# MCP Tools - Cards

Transport: JSON-RPC over WebSocket at `/mcp`  
Content-Type: application/json

## Common
All methods return `{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "code": str, "message": str } }`.

## Methods
### cards.list
Params: `{}`  
Returns: `{ "cards": [Card] }`

### cards.get
Params: `{ "id": int }`  
Returns: `{ "card": Card }`

### cards.summary
Params: `{ "id": int, "regenerate": bool=false }`  
Returns: `{ "summary": str }`

### cards.create
Params: `{ "title"?: str, "w"?: int, "h"?: int, "mode"?: str, "html"?: str, "src"?: str }`  
Returns: `{ "card": Card }`

### cards.update
Params: `{ "id": int, "patch": Partial<Card> }`  
Returns: `{ "card": Card }`

### cards.delete
Params: `{ "id": int }`

### cards.move
Params: `{ "id": int, "to": int }` - 1-based target order

### cards.swap
Params: `{ "a": int, "b": int }`

### cards.resize
Params: `{ "id": int, "w": int, "h": int }` (w clamp 1..4, h clamp 1..24)

### cards.setContent
Params: `{ "id": int, "html"?: str, "src"?: str }`

### cards.setMode
Params: `{ "id": int, "mode": "sketch"|"html"|"iframe"|"equation" }`

### cards.zoom
Params: `{ "id": int, "zoom": float }` (0.1..2.0)

### cards.maximize
Params: `{ "id": int, "maximized": bool }`

### commands.run
Params: `{ "command": str }`  
Returns: `{ "ok": bool, "msg": str, "cards"?: [Card] }`  
Executes a console command (same grammar as the in-app command bar). Successful mutations broadcast `events.boardUpdated` to all connected clients.

> Summaries are required when card content is created or modified. Supply a short `summary` string in `cards.create`, `cards.update`, `cards.setContent`, or include it in the `commands.run` flow so every card keeps an up-to-date digest.

