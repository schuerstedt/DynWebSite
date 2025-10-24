# Product Requirements Document (PRD)
**Product**: Masonry Dynamic Card System  
**Version**: v5 (HTML & Markdown-aware equations)  
**Owner**: Marcus + Agent  
**Date**: 2025-10-24

## 1. Problem & Vision
Teams need a fast way to sketch, rearrange, and compose “cards” of content without design lock-in. The vision is a flexible board where cards can be resized, reordered, and fused together with simple commands, while the layout remains robust on any screen.

## 2. Goals
1. Let users create boards of cards with responsive Masonry layout (4/3/2 cols).
2. Allow cards to be resized with 1×N and up to 4×N width, N up to 24 by default.
3. Support composable content “equations” that mix existing cards, literal text, Markdown/HTML fetched from URLs, and images.
4. Keep layout unbreakable: content scrolls inside cards, no DOM leakage.
5. Provide a minimal chat-like console to execute commands.
6. Persist board state (MVP: in-memory; later: localStorage and server sync).

## 3. Non-Goals
- Full collaborative real-time editing.
- Arbitrary drag/drop moves (console only in MVP, DnD later).
- Security domains beyond sandboxed iframes for untrusted HTML/JS.

## 4. Personas
- **Maker** creates boards rapidly from snippets, links, and quick sketches.
- **Presenter** composes content into themed canvases to teach/explain.
- **Integrator** automates data ingestion via URLs/agents and curates cards.

## 5. Use Cases
- A “Negotiation 101” explainer composed of text from Pollinations and images, blended with locally authored cards.
- Rapid resizing and ordering (“make card 1 1x5”, “move card 1 to 3”, “swap 2 and 7”).
- Content mash-ups: “change card 4 to card 2 + html(https://…/tips) + <img …>”.

## 6. Success Metrics
- Time-to-first-board under 2 minutes.
- >95% command success rate without errors in test suite.
- 0 layout breaks across desktop/tablet/mobile test matrices.

## 7. Scope & Milestones
- **M1 (MVP)**: Masonry layout, resizing, move/swap/shuffle, equation engine with html/md wrappers and Pollinations autodetect, sandboxed rendering, tests.
- **M2**: Persistence, import/export, URL unfurling, better markdown renderer.
- **M3**: Drag & drop, snapping grid editor, multi-board management, agent API.

## 8. Risks & Mitigations
- Untrusted HTML/JS: render via sandboxed iframe `srcdoc` with minimal permissions.
- Third-party latency: show responses in console; avoid blocking layout.
- Mobile overflow: clamp widths; use scroll within card shell.

## 9. Acceptance Criteria
- All commands function per grammar.
- Content equations render HTML/Markdown correctly.
- Test suite passes and layout remains stable on resize.
