# Test Plan

## Scope
Console parsing, card sizing, movement, swapping, equation evaluation (HTML/Markdown/auto), sandboxed rendering, and Masonry relayout across desktop, tablet, and mobile breakpoints.

## Automated Tests
- `npm test` - Vitest suite covering command parsing, tokenizer/equation helpers, and console flows.
- `npm run build:server && npm run start:server` - Type-checks/compiles the Node MCP backend.
- Run the Chrom MCP harness against `http://127.0.0.1:8787` to exercise the JSON-RPC layer (cards CRUD, move/swap/resize, summaries, `commands.run`) and ensure the React UI receives the `events.boardUpdated` push.

## Manual Scenarios
1. Resize extremes: `make card 1 4x24`, confirm clamping on mobile and tablet.
2. Move and swap repeatedly; the layout should stay packed without overlapping cards.
3. Equation HTML: `change card N to html(https://text.pollinations.ai/...in%20html)` renders structured markup.
4. Equation Markdown: `change card N to md(https://text.pollinations.ai/quick%20tips)` shows headings and lists.
5. Auto Pollinations: `change card N to https://text.pollinations.ai/BATNA` converts text when HTML is absent.
6. Image literal: add `<img>` with a large asset; ensure it fits within the card shell and scrolls as needed.
7. Sandbox: verify remote scripts inside iframes cannot reach the parent document.
8. Server toggle: switch the console to **Server** mode, issue a command via the UI, and confirm the board updates (and vice versa when toggled back to **Local**).

## Cross-Device
Test on 1440px+, ~900px, and ~375-414px widths. Confirm `.w3`/`.w4` cards snap to full width and tall content scrolls inside the card body.

