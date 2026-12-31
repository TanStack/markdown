# Bundle Size Results

Generated: 2026-12-31T05:11:59.944Z

Bundles are ESM, browser-targeted, minified with esbuild, then gzip and brotli compressed. Framework runtimes are externalized for the React and Octane adapters.

| Group | Entry | Min bytes | Gzip bytes | Brotli bytes |
| :--- | :--- | ---: | ---: | ---: |
| tanstack | parser only | 12534 | 5316 | 4898 |
| tanstack | html renderer no highlighter | 17754 | 7192 | 6578 |
| tanstack | html renderer with external highlighter stub | 17790 | 7213 | 6598 |
| tanstack | react adapter | 17779 | 7139 | 6545 |
| tanstack | octane adapter | 17716 | 7101 | 6520 |
| tanstack | docs extension preset | 6196 | 2288 | 2070 |
| tanstack | callouts extension | 438 | 329 | 274 |
| tanstack | streaming extension | 699 | 311 | 253 |
| tanstack | react adapter with streaming extension | 18471 | 7318 | 6706 |
| tanstack | tabs transforms | 3154 | 1214 | 1075 |
| markdown | marked | 41415 | 12548 | 11509 |
| markdown | markdown-it | 148242 | 52655 | 44023 |
| markdown | micromark | 53283 | 15420 | 13712 |
| markdown | commonmark | 159687 | 48084 | 39793 |
| markdown | markdown-wasm browser js+wasm | 66387 | 31275 | 26431 |
| markdown | unified remark+rehype | 119588 | 36843 | 32686 |
| tanstack-public | . | 17983 | 7304 | 6673 |
| tanstack-public | ./html | 17944 | 7289 | 6654 |
| tanstack-public | ./html/streaming | 19519 | 7828 | 7161 |
| tanstack-public | ./parser | 12667 | 5401 | 4959 |
| tanstack-public | ./react | 17979 | 7250 | 6646 |
| tanstack-public | ./octane | 17919 | 7208 | 6606 |
| tanstack-public | ./extensions/callouts | 592 | 425 | 356 |
| tanstack-public | ./extensions/comment-components | 1073 | 647 | 542 |
| tanstack-public | ./extensions/docs | 6360 | 2383 | 2155 |
| tanstack-public | ./extensions/framework | 1422 | 707 | 612 |
| tanstack-public | ./extensions/headings | 1038 | 581 | 482 |
| tanstack-public | ./extensions/streaming | 838 | 403 | 334 |
| tanstack-public | ./extensions/tabs | 3401 | 1329 | 1185 |
| tanstack-public | ./extensions/autolinks | 963 | 630 | 564 |
