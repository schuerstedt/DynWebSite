# Security & Privacy

All untrusted content is rendered inside a sandboxed iframe using `srcdoc`. The sandbox permits scripts but denies same-origin and top navigation by default. Do not grant `allow-same-origin` or `allow-top-navigation` without a conscious design decision.

HTML injected via `content card <id> html …` is considered trusted input and inserted as `innerHTML`. Use only for developer-authored snippets. For third-party sources, prefer `change card …` equations with `html(url)` so it lands inside the sandbox.

No user data leaves the browser in MVP. Future persistence should encrypt at rest when local, and authenticate requests when remote.

