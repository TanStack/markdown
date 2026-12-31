# Bundle Size Results

Generated: 2026-12-31T08:24:46.478Z

Bundles are ESM, browser-targeted, minified with esbuild, then gzip and brotli compressed. Framework runtimes are externalized for the React and Octane adapters.

| Group | Entry | Min bytes | Gzip bytes | Brotli bytes |
| :--- | :--- | ---: | ---: | ---: |
| tanstack | parser only | 12934 | 5490 | 5059 |
| tanstack | html renderer no highlighter | 18155 | 7358 | 6739 |
| tanstack | html renderer with external highlighter stub | 18191 | 7377 | 6787 |
| tanstack | react adapter | 18181 | 7308 | 6709 |
| tanstack | octane adapter | 18118 | 7276 | 6686 |
| tanstack | docs extension preset | 6196 | 2288 | 2070 |
| tanstack | callouts extension | 438 | 329 | 274 |
| tanstack | streaming extension | 699 | 311 | 253 |
| tanstack | react adapter with streaming extension | 18873 | 7491 | 6868 |
| tanstack | tabs transforms | 3154 | 1214 | 1075 |
| markdown | marked | 41415 | 12548 | 11509 |
| markdown | markdown-it | 148242 | 52655 | 44023 |
| markdown | micromark | 53283 | 15420 | 13712 |
| markdown | commonmark | 159687 | 48084 | 39793 |
| markdown | markdown-wasm browser js+wasm | 66387 | 31275 | 26431 |
| markdown | unified remark+rehype | 119588 | 36843 | 32686 |
| tanstack-public | . | 18385 | 7478 | 6871 |
| tanstack-public | ./html | 18345 | 7462 | 6823 |
| tanstack-public | ./html/streaming | 19920 | 8002 | 7330 |
| tanstack-public | ./parser | 13067 | 5578 | 5131 |
| tanstack-public | ./react | 18381 | 7414 | 6800 |
| tanstack-public | ./octane | 18321 | 7385 | 6779 |
| tanstack-public | ./extensions/callouts | 592 | 425 | 356 |
| tanstack-public | ./extensions/comment-components | 1073 | 647 | 542 |
| tanstack-public | ./extensions/docs | 6360 | 2383 | 2155 |
| tanstack-public | ./extensions/framework | 1422 | 707 | 612 |
| tanstack-public | ./extensions/headings | 1038 | 581 | 482 |
| tanstack-public | ./extensions/streaming | 838 | 403 | 334 |
| tanstack-public | ./extensions/tabs | 3401 | 1329 | 1185 |
| tanstack-public | ./extensions/autolinks | 963 | 630 | 564 |
