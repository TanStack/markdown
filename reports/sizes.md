# Bundle Size Results

Generated: 2026-12-31T07:30:32.935Z

Bundles are ESM, browser-targeted, minified with esbuild, then gzip and brotli compressed. Framework runtimes are externalized for the React and Octane adapters.

| Group | Entry | Min bytes | Gzip bytes | Brotli bytes |
| :--- | :--- | ---: | ---: | ---: |
| tanstack | parser only | 12671 | 5395 | 4950 |
| tanstack | html renderer no highlighter | 17892 | 7267 | 6650 |
| tanstack | html renderer with external highlighter stub | 17928 | 7288 | 6690 |
| tanstack | react adapter | 17917 | 7213 | 6615 |
| tanstack | octane adapter | 17854 | 7181 | 6588 |
| tanstack | docs extension preset | 6196 | 2288 | 2070 |
| tanstack | callouts extension | 438 | 329 | 274 |
| tanstack | streaming extension | 699 | 311 | 253 |
| tanstack | react adapter with streaming extension | 18609 | 7397 | 6808 |
| tanstack | tabs transforms | 3154 | 1214 | 1075 |
| markdown | marked | 41415 | 12548 | 11509 |
| markdown | markdown-it | 148242 | 52655 | 44023 |
| markdown | micromark | 53283 | 15420 | 13712 |
| markdown | commonmark | 159687 | 48084 | 39793 |
| markdown | markdown-wasm browser js+wasm | 66387 | 31275 | 26431 |
| markdown | unified remark+rehype | 119588 | 36843 | 32686 |
| tanstack-public | . | 18121 | 7380 | 6766 |
| tanstack-public | ./html | 18082 | 7364 | 6758 |
| tanstack-public | ./html/streaming | 19657 | 7903 | 7233 |
| tanstack-public | ./parser | 12804 | 5481 | 5035 |
| tanstack-public | ./react | 18117 | 7327 | 6712 |
| tanstack-public | ./octane | 18057 | 7293 | 6681 |
| tanstack-public | ./extensions/callouts | 592 | 425 | 356 |
| tanstack-public | ./extensions/comment-components | 1073 | 647 | 542 |
| tanstack-public | ./extensions/docs | 6360 | 2383 | 2155 |
| tanstack-public | ./extensions/framework | 1422 | 707 | 612 |
| tanstack-public | ./extensions/headings | 1038 | 581 | 482 |
| tanstack-public | ./extensions/streaming | 838 | 403 | 334 |
| tanstack-public | ./extensions/tabs | 3401 | 1329 | 1185 |
| tanstack-public | ./extensions/autolinks | 963 | 630 | 564 |
