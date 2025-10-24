# Test Plan

## Unit
- Store CRUD: create, read, update, delete, order, resize clamping.
- Summaries: deterministic stub, length limits.
- Content safety: reject too-large payloads; sandbox flags preserved.

## API
- REST happy paths and errors (404, 400); JSON schemas.
- MCP JSON-RPC contract: method presence, schema validation.

## Integration
- Import demo board; batch operations; hostile HTML fixtures.
- Performance: reorder 50 cards under 50ms per API call.

## Manual UI
- Drag to reorder, resize handle, pinch zoom, double-click maximize.
