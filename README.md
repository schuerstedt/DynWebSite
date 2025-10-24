# Masonry Dynamic Cards

This starter delivers a React implementation of the Masonry Dynamic Card System together with the supporting product docs under `docs/`.

## Getting Started

```bash
npm install
npm run dev:client          # start Vite frontend (http://127.0.0.1:5173)
npm run dev:server          # start MCP/REST backend (http://127.0.0.1:8787)
```

The frontend connects to the backend automatically when it detects the server (toggle between **Server** and **Local** modes via the button under the subtitle). Chrome DevTools MCP can now manipulate cards by calling the backend's JSON-RPC tools; the UI receives live updates through the WebSocket stream.

### Production Build

```bash
npm run build      # outputs to dist/
npm run build:server
npm run preview    # serves the production build locally
# npm run start:server  # run compiled Node backend from dist-server/
```

### Tests

```bash
npm test
```

The Vitest suite covers tokenizer logic, equation evaluation, and command handling. Extend it as you add new commands.

## Project Layout

- `src/MasonryDynamic.tsx` - the core component plus exported utilities for testing.
- `src/api/boardClient.ts` - thin client that talks to the Node backend (REST + WebSocket).
- `src/main.tsx` - Vite entry point that mounts the board to `#root`.
- `tests/` - Vitest + Testing Library specs for console flows and equation helpers.
- `server/index.ts` - Node MCP/REST service sharing the same board core (`src/core/`).
- `docs/` - PRD, tech spec, security notes, and more background material.

Feel free to drop additional samples or integration tests alongside the existing structure. With the Vite dev server running, you can now test-drive the app manually or via the Chrome DevTools MCP automation.

> Note: The backend requires each card to have a summary. When updating content via MCP, be sure to include a short summary string.

Set `VITE_USE_SERVER=true` (and optionally `VITE_API_BASE`) to make the frontend default to Server mode.

