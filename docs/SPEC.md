# Technical Specification
**Component**: MasonryDynamic (React)  
**Layout Engine**: desandro/masonry-layout  
**Version**: v5

## Architecture
The board is a React component that renders a Masonry container. Each card renders inside a `.grid-item` that carries width classes `w1…w4`. Height is simulated by a CSS variable `--rows` that determines the inner content shell’s height, letting Masonry measure and pack items. A console component parses commands and updates React state. Masonry is told to `reloadItems()` and `layout()` after changes.

## Data Model
```ts
type CardMode = "sketch" | "html" | "iframe" | "equation";

interface Card {
  id: number;
  title: string;
  w: number;   // 1..4
  h: number;   // 1..24
  mode: CardMode;
  html?: string; // html or compiled equation output
  src?: string;  // iframe url
}
```

The board keeps `cards: Card[]` in state. Initial seeds are in `PRESET_CARDS`.

## Command Grammar
See `docs/COMMANDS.md` for authoritative grammar and edge cases.

## Equation Engine
Input is either a quoted literal `"…"` or a `+`-joined sequence of tokens. Tokens include:
- `card N`: snapshot of another card’s current content as HTML.
- `html(url)`: fetches URL and embeds response as raw HTML.
- `md(url)` or `markdown(url)`: fetches URL, converts Markdown-ish text to HTML via a lightweight converter.
- bare `https://text.pollinations.ai/...`: fetched and auto-detected as HTML vs Markdown then rendered appropriately.
- `<img …>`: literal image tag, allowed as-is.
- any other token: treated as literal text with HTML-escaping.

The compiled HTML is rendered in a sandboxed iframe via `srcdoc`, keeping outer layout safe.

## State & Relayout
Every mutation updates `cards`. A `useEffect` runs `msnry.reloadItems()` then `msnry.layout()` on each change to keep the layout tight.

## Responsiveness
Baseline desktop assumptions: 4 columns and 16px gutters. Tablet collapses to 3 columns; mobile to 2. Width classes re-calc per breakpoint so `.w3` and `.w4` snap to full width on smaller screens.

## Accessibility
- Console input is labeled by placeholder; consider `aria-label` in M2.
- Card iframes use `title` attributes.
- Ensure focus states and keyboard operation for console buttons.

## Performance
- Debounce layout calls with a short `setTimeout(0)` to batch React paints.
- Equation fetches are async; do not block UI thread.
- Images are constrained to card width to avoid overflows.

## Extensibility
- Add `renderCard` prop to customize visuals without changing layout contract.
- Add persistence adapter interface for localStorage/server.

## Security
- Untrusted content is always in an iframe sandbox (`allow-scripts` only). Avoid `allow-same-origin` unless necessary. Do not pass parent access.
- Direct `innerHTML` mode is kept for trusted snippets only, by explicit `content card N html …` command.
