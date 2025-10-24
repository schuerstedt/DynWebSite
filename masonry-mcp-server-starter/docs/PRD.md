# PRD — Masonry Card Server + MCP
**Version:** v1  
**Date:** 2025-10-24  
**Primary stack:** Python (FastAPI, WebSocket), optional Node.js parity later  
**Interface:** Web UI on a local port + MCP tools for agent access

## 1. Vision & Problem
People want a fluid, visual board of “cards” that can be resized, moved, zoomed, and composed, while an automation agent can manipulate those same cards using a secure tool protocol (MCP). The board must render responsively and stay stable regardless of the content, including third‑party HTML.

## 2. Goals
1. Serve a responsive board UI on `http://localhost:<port>` that renders cards in a Masonry-style layout and supports mouse/touch interactions (resize, drag, zoom, maximize).
2. Expose an MCP server with tools to list, summarize, and fully CRUD cards, including content, size, order, and view state.
3. Allow “unlimited” card HTML content while protecting the app from breakage via sandboxing and quotas.
4. Everything test-driven: server unit tests and integration tests, UI e2e later.

## 3. Non-Goals
- Multi-user collaboration in v1 (single-user, single-board in-memory store; disk/file persistence optional).
- Rich auth/ACLs (local dev only).

## 4. Users & Workflows
**Human user** opens the board, arranges cards by drag, pinch/zoom on touch, clicks to maximize, and uses a command bar.  
**Agent (via MCP)** inspects state (“list cards”, “get summary”), edits content/size/order and asks server to generate or update summaries.

## 5. Core Features
- **Card CRUD:** create/delete/update, set content (trusted HTML snippet or sandboxed HTML/Markdown URL), set mode (sketch/html/iframe/equation), set size (WxH, W≤4), set order.
- **Summaries:** each card has a `summary` string; server provides a deterministic placeholder + hook for LLM-backed summarization.
- **Layout:** Masonry grid with 4/3/2 columns and 16px gutters; overflow inside card scrolls.
- **Interactions:** drag to reorder, handle to resize (mouse & touch), double-click to maximize, pinch to zoom content, zoom-to-fit toggle.
- **MCP tools:** list_cards, get_card, summarize_card, create_card, update_card, delete_card, move_card, swap_cards, resize_card, set_card_content, set_card_mode, zoom_card, maximize_card.
- **Persistence (optional in v1):** JSON file snapshot on shutdown / endpoint to export.

## 6. Content Safety & “Unlimited HTML”
Allow arbitrary HTML **inside a sandboxed iframe** via `srcdoc` with `sandbox="allow-scripts"`. Do not grant `allow-same-origin` or top navigation. Enforce per-card byte limits and timeouts on remote fetches to avoid denial-of-service. Trusted small HTML snippets may be mounted directly but are off by default for untrusted input.

## 7. Metrics
- 100% pass on test suite (server + tools).  
- UI keeps 60fps during reorder on a 50-card board on a midrange laptop.  
- No layout break when loading hostile HTML samples (tested).

## 8. Milestones
- **M1 (This starter):** FastAPI server, in-memory store, HTTP REST + MCP tools, basic web UI, tests.  
- **M2:** local JSON persistence, agent-driven summary generation, e2e tests.  
- **M3:** multi-board, import/export, permissions, Node.js parity server.
