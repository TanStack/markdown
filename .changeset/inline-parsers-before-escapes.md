---
"@tanstack/markdown": patch
---

Run inline extensions registered for `\` before the built-in escape, so LaTeX `\(…\)` and `\[…\]` math extensions can see the backslash.
