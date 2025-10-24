# Masonry Dynamic Cards

This starter delivers a React implementation of the Masonry Dynamic Card System together with the supporting product docs under `docs/`.

## Getting Started

```bash
npm install
npm run dev
```

The Vite dev server runs on `http://127.0.0.1:5173`. Use the Chrome DevTools MCP server (configured earlier) to drive browser-based tests, or open the URL directly in your browser.

### Production Build

```bash
npm run build      # outputs to dist/
npm run preview    # serves the production build locally
```

### Tests

```bash
npm test
```

The Vitest suite covers tokenizer logic, equation evaluation, and command handling. Extend it as you add new commands.

## Project Layout

- `src/MasonryDynamic.tsx` - the core component plus exported utilities for testing.
- `src/main.tsx` - Vite entry point that mounts the board to `#root`.
- `tests/` - Vitest + Testing Library specs for console flows and equation helpers.
- `docs/` - PRD, tech spec, security notes, and more background material.

Feel free to drop additional samples or integration tests alongside the existing structure. With the Vite dev server running, you can now test-drive the app manually or via the Chrome DevTools MCP automation.
