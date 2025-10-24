# Architecture

- **MasonryDynamic**: main React component orchestrating state and relayout.
- **CardView**: visual renderer for each card; applies width class and height CSS variable.
- **Console**: command input, quick example buttons, history log.
- **Equation Engine**: async compiler that fetches tokens, converts Markdown to HTML when needed, and builds a single HTML document for sandboxed rendering.

### Sequence of a Change
1. User types a command.
2. Console calls `onCommand`; parser matches and executes.
3. State mutates via `setCards`.
4. `useEffect` calls `msnry.reloadItems()` and `msnry.layout()`.
5. UI updates; card content scrolls if taller than allocated rows.

