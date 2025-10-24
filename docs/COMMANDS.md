# Commands Grammar (Authoritative)

All commands are case-insensitive and trimmed. Whitespace collapses to single spaces. Numbers are decimal.

### Help
`help`  
Returns a summary of available commands and examples.

### Resize
`make card <id> <W>x<H>`  
Clamp `W` to 1..4 and `H` to 1..24. Example: `make card 1 1x5`.

### Move / Swap / Shuffle
`move card <id> to <position>` moves an item to a 1-based position.  
`swap card <a> and <b>` swaps two cards.  
`shuffle` randomizes order.

### Content (trusted)
`content card <id> html <HTML>` injects a trusted HTML snippet directly.  
`content card <id> iframe <url>` embeds a live page; rendered inside a sandbox with `src` and optional `srcdoc`.  
`content card <id> clear` resets to the sketch placeholder.

### Change (Equations)
`change card <id> to <equation_or_"literal">`

Equation is `+`-joined tokens, where tokens are:
- `card <id>`
- `html(<url>)`  -> fetch as raw HTML and embed
- `md(<url>)` or `markdown(<url>)` -> fetch as markdown-ish text, convert to HTML
- `<img ...>`   -> literal HTML image tag (kept as-is inside the sandbox)
- `<url>` from `text.pollinations.ai` -> auto-detect HTML vs Markdown, then embed
- any other text -> escaped literal

Examples:  
`change card 1 to "123"`  
`change card 1 to card 2 + " -- combined"`  
`change card 1 to html(https://text.pollinations.ai/...in%20html)`  
`change card 1 to md(https://text.pollinations.ai/quick%20tips)`  
`change card 1 to card 2 + https://text.pollinations.ai/BATNA + <img src="https://image.pollinations.ai/prompt/..."/>`

### Testing
Runtime tests now execute through the Chrom MCP harness outside the card console. See `docs/TESTPLAN.md` for instructions.
