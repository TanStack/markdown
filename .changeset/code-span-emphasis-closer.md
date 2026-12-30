---
'@tanstack/markdown': patch
---

Emphasis no longer closes on a delimiter inside a code span, so ``*a `*` b*`` renders emphasis around the code span (#41).
