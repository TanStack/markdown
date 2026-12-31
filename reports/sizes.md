# Bundle Size Results

Generated: 2026-12-31T07:13:06.191Z

Bundles are ESM, browser-targeted, minified with esbuild, then gzip and brotli compressed. Framework runtimes are externalized for the React and Octane adapters.

| Group | Entry | Min bytes | Gzip bytes | Brotli bytes |
| :--- | :--- | ---: | ---: | ---: |
| tanstack | parser only | 12626 | 5362 | 4928 |
| tanstack | html renderer no highlighter | 17847 | 7236 | 6622 |
| tanstack | html renderer with external highlighter stub | 17883 | 7257 | 6643 |
| tanstack | react adapter | 17872 | 7182 | 6586 |
| tanstack | octane adapter | 17809 | 7150 | 6562 |
| tanstack | docs extension preset | 6196 | 2288 | 2070 |
| tanstack | callouts extension | 438 | 329 | 274 |
| tanstack | streaming extension | 699 | 311 | 253 |
| tanstack | react adapter with streaming extension | 18564 | 7364 | 6754 |
| tanstack | tabs transforms | 3154 | 1214 | 1075 |
| markdown | marked | 41415 | 12548 | 11509 |
| markdown | markdown-it | 148242 | 52655 | 44023 |
| markdown | micromark | 53283 | 15420 | 13712 |
| markdown | commonmark | 159687 | 48084 | 39793 |
| markdown | markdown-wasm browser js+wasm | 66387 | 31275 | 26431 |
| markdown | unified remark+rehype | 119588 | 36843 | 32686 |
| tanstack-public | . | 18076 | 7348 | 6734 |
| tanstack-public | ./html | 18037 | 7332 | 6737 |
| tanstack-public | ./html/streaming | 19612 | 7875 | 7236 |
| tanstack-public | ./parser | 12759 | 5451 | 5011 |
| tanstack-public | ./react | 18072 | 7294 | 6681 |
| tanstack-public | ./octane | 18012 | 7260 | 6651 |
| tanstack-public | ./extensions/callouts | 592 | 425 | 356 |
| tanstack-public | ./extensions/comment-components | 1073 | 647 | 542 |
| tanstack-public | ./extensions/docs | 6360 | 2383 | 2155 |
| tanstack-public | ./extensions/framework | 1422 | 707 | 612 |
| tanstack-public | ./extensions/headings | 1038 | 581 | 482 |
| tanstack-public | ./extensions/streaming | 838 | 403 | 334 |
| tanstack-public | ./extensions/tabs | 3401 | 1329 | 1185 |
| tanstack-public | ./extensions/autolinks | 963 | 630 | 564 |
