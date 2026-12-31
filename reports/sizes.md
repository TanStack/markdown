# Bundle Size Results

Generated: 2026-12-31T05:23:33.370Z

Bundles are ESM, browser-targeted, minified with esbuild, then gzip and brotli compressed. Framework runtimes are externalized for the React and Octane adapters.

| Group | Entry | Min bytes | Gzip bytes | Brotli bytes |
| :--- | :--- | ---: | ---: | ---: |
| tanstack | parser only | 12558 | 5331 | 4898 |
| tanstack | html renderer no highlighter | 17778 | 7209 | 6591 |
| tanstack | html renderer with external highlighter stub | 17814 | 7229 | 6611 |
| tanstack | react adapter | 17803 | 7155 | 6559 |
| tanstack | octane adapter | 17740 | 7118 | 6532 |
| tanstack | docs extension preset | 6196 | 2288 | 2070 |
| tanstack | callouts extension | 438 | 329 | 274 |
| tanstack | streaming extension | 699 | 311 | 253 |
| tanstack | react adapter with streaming extension | 18495 | 7338 | 6726 |
| tanstack | tabs transforms | 3154 | 1214 | 1075 |
| markdown | marked | 41415 | 12548 | 11509 |
| markdown | markdown-it | 148242 | 52655 | 44023 |
| markdown | micromark | 53283 | 15420 | 13712 |
| markdown | commonmark | 159687 | 48084 | 39793 |
| markdown | markdown-wasm browser js+wasm | 66387 | 31275 | 26431 |
| markdown | unified remark+rehype | 119588 | 36843 | 32686 |
| tanstack-public | . | 18007 | 7318 | 6690 |
| tanstack-public | ./html | 17968 | 7304 | 6668 |
| tanstack-public | ./html/streaming | 19543 | 7843 | 7169 |
| tanstack-public | ./parser | 12691 | 5417 | 4972 |
| tanstack-public | ./react | 18003 | 7266 | 6653 |
| tanstack-public | ./octane | 17943 | 7228 | 6621 |
| tanstack-public | ./extensions/callouts | 592 | 425 | 356 |
| tanstack-public | ./extensions/comment-components | 1073 | 647 | 542 |
| tanstack-public | ./extensions/docs | 6360 | 2383 | 2155 |
| tanstack-public | ./extensions/framework | 1422 | 707 | 612 |
| tanstack-public | ./extensions/headings | 1038 | 581 | 482 |
| tanstack-public | ./extensions/streaming | 838 | 403 | 334 |
| tanstack-public | ./extensions/tabs | 3401 | 1329 | 1185 |
| tanstack-public | ./extensions/autolinks | 963 | 630 | 564 |
