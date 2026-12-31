# Bundle Size Results

Generated: 2026-12-31T04:11:17.057Z

Bundles are ESM, browser-targeted, minified with esbuild, then gzip and brotli compressed. Framework runtimes are externalized for the React and Octane adapters.

| Group | Entry | Min bytes | Gzip bytes | Brotli bytes |
| :--- | :--- | ---: | ---: | ---: |
| tanstack | parser only | 13013 | 5506 | 5086 |
| tanstack | html renderer no highlighter | 18235 | 7374 | 6777 |
| tanstack | html renderer with external highlighter stub | 18271 | 7395 | 6795 |
| tanstack | react adapter | 18260 | 7329 | 6726 |
| tanstack | octane adapter | 18197 | 7296 | 6721 |
| tanstack | docs extension preset | 6196 | 2288 | 2070 |
| tanstack | callouts extension | 438 | 329 | 274 |
| tanstack | streaming extension | 699 | 311 | 253 |
| tanstack | react adapter with streaming extension | 18952 | 7506 | 6916 |
| tanstack | tabs transforms | 3154 | 1214 | 1075 |
| markdown | marked | 41415 | 12548 | 11509 |
| markdown | markdown-it | 148242 | 52655 | 44023 |
| markdown | micromark | 53283 | 15420 | 13712 |
| markdown | commonmark | 159687 | 48084 | 39793 |
| markdown | markdown-wasm browser js+wasm | 66387 | 31275 | 26431 |
| markdown | unified remark+rehype | 119588 | 36843 | 32686 |
| tanstack-public | . | 18464 | 7489 | 6847 |
| tanstack-public | ./html | 18425 | 7477 | 6835 |
| tanstack-public | ./html/streaming | 20000 | 8011 | 7359 |
| tanstack-public | ./parser | 13146 | 5594 | 5139 |
| tanstack-public | ./react | 18460 | 7434 | 6824 |
| tanstack-public | ./octane | 18400 | 7400 | 6819 |
| tanstack-public | ./extensions/callouts | 592 | 425 | 356 |
| tanstack-public | ./extensions/comment-components | 1073 | 647 | 542 |
| tanstack-public | ./extensions/docs | 6360 | 2383 | 2155 |
| tanstack-public | ./extensions/framework | 1422 | 707 | 612 |
| tanstack-public | ./extensions/headings | 1038 | 581 | 482 |
| tanstack-public | ./extensions/streaming | 838 | 403 | 334 |
| tanstack-public | ./extensions/tabs | 3401 | 1329 | 1185 |
| tanstack-public | ./extensions/autolinks | 963 | 630 | 564 |
