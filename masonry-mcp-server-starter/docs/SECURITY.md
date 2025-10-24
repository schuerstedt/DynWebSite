# Security Considerations

- Sandbox all untrusted content with `iframe sandbox="allow-scripts"` and `srcdoc`; avoid `allow-same-origin` unless absolutely required.
- Enforce payload byte caps and remote fetch timeouts.
- CORS: default to localhost only.
- No persistence of secrets; local dev only.
