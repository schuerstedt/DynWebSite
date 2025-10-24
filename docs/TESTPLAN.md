# Test Plan

## Scope
Console parsing, card sizing, movement, swapping, equation evaluation (HTML/Markdown/auto), sandboxed rendering, and Masonry relayout across desktop, tablet, and mobile breakpoints.

## Automated Tests
Run the Chrom MCP harness to execute the regression checks. The script validates command parsing, size clamping, content mode transitions, ordering operations, and equation rendering without coupling the tests to the in-card console.

## Manual Scenarios
1. Resize extremes: `make card 1 4x24`, confirm clamping on mobile and tablet.
2. Move and swap repeatedly; the layout should stay packed without overlapping cards.
3. Equation HTML: `change card N to html(https://text.pollinations.ai/...in%20html)` renders structured markup.
4. Equation Markdown: `change card N to md(https://text.pollinations.ai/quick%20tips)` shows headings and lists.
5. Auto Pollinations: `change card N to https://text.pollinations.ai/BATNA` converts text when HTML is absent.
6. Image literal: add `<img>` with a large asset; ensure it fits within the card shell and scrolls as needed.
7. Sandbox: verify remote scripts inside iframes cannot reach the parent document.

## Cross-Device
Test on 1440px+, ~900px, and ~375-414px widths. Confirm `.w3`/`.w4` cards snap to full width and tall content scrolls inside the card body.
