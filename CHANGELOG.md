# @tanstack/markdown

## 1.2.6

### Patch Changes

- 5b106e5: Keep a numbered list after an indented bullet list separate instead of swallowing the number into the last bullet (#66).

## 1.2.5

### Patch Changes

- a5fca69: Recognize two or more trailing spaces as a hard line break and preserve whitespace inside multiline code spans. Fixes #42.

## 1.2.4

### Patch Changes

- 0b22041: Keep spaced asterisks in expressions like `3 * 12 and 5 * 7` as text, including inside emphasis.

## 1.2.3

### Patch Changes

- c6ec7fc: Keep the attributes of a `tabs` comment component. Heading, file, and bundler tabs replaced them with the list of tabs, so `<!-- ::start:tabs kind="select" -->` lost `kind`.

## 1.2.2

### Patch Changes

- 34b7123: Run inline extensions registered for `\` before the built-in escape, so LaTeX `\(…\)` and `\[…\]` math extensions can see the backslash.

## 1.2.1

### Patch Changes

- 5748154: Support foldable callouts in HTML, React, and Octane. Use `> [!TIP]- Title` for a callout that starts closed or `> [!TIP]+ Title` for one that starts open. Both use native HTML disclosure controls.

## 1.2.0

### Minor Changes

- 99b0a32: Add an optional HTML rendering session at `@tanstack/markdown/html/streaming` that reuses escaped code while appending to a standalone open fence. Every update returns complete HTML. Edits to an eligible open fence rebuild its header and escape its body. Other syntax and custom options use full rendering.

## 1.1.1

### Patch Changes

- d0a5dab: Fix parser to stop looping forever on U+2028 or U+2029 in blockquotes.

## 1.1.0

### Minor Changes

- 90796de: Add a separately imported HTTP(S) autolink extension using the inline source parser API. Recognize pasted URLs and angle-bracket URLs before Markdown punctuation changes their contents, preserve code and explicit links, and apply the existing application URL policy. Core and docs-preset defaults are unchanged.

## 1.0.1

### Patch Changes

- 3385b4c: Correct the packaged AST guidance for version 1 and clarify bundle measurements, streaming reparsing, and supported adapter versions.

## 1.0.0

### Major Changes

- 7cd68d4: Release the documented Markdown parser, HTML/React/Octane renderers, AST and extension APIs as version 1.0. Define the compatibility and trusted-content contracts, validate installed package entry points, and gate releases on supported server and browser rendering tests. Include the optional source-level inline parser contract for custom syntax without changing default parsing. Existing 0.0.16 calls require no migration.

### Minor Changes

- 771ab04: Add opt-in source-level inline parsers to Markdown extensions. Declare starting characters and return a standard inline node with an explicit consumed length, before built-in formatting changes the source. Preserve escape and code precedence, expose link-label context, and share parser budgets with nested parsing.

## 0.0.16

### Patch Changes

- 967a294: Support framework-independent commands in package-manager tabs. Lines without a framework prefix are shared commands, and named framework groups include shared lines in source order. Preserve existing framework-prefixed commands and URL and path specifiers.

## 0.0.15

### Patch Changes

- f37686a: Speed up plain fenced-code rendering with the React streaming extension by retaining completed code text nodes across updates. Reduce parser overhead and shrink every affected public bundle without adding runtime dependencies.
  
  Add unfinished-fence benchmarks at 4, 16, and 64 KiB, browser comparisons with Streamdown and streaming-markdown, and regression coverage for streamed text, custom code components, and hydration.
- eb6ef72: Forward raw code-fence metadata to `pre[data-meta]` and highlighter options in HTML, React, and Octane.
  
  Add portable `InlineComponentNode` output for custom inline extensions, using the existing component maps without requiring raw HTML or a bundled math engine.
  
  Add `urlTransform(url, kind, defaultUrl)` for application-controlled link and image policies. Default URL screening is unchanged; returning `null` removes a link or image while keeping its label content.
  
  Use single-pass attribute escaping, expand renderer and security regression coverage, and update documentation and shipped skills. The combined renderer increase is 74-78 gzip bytes, with no new runtime dependencies.
  
  Code fences with metadata now include an additional escaped HTML attribute. Consumers with exhaustive `InlineNode` switches should handle the new `inlineComponent` variant.

## 0.0.14

### Patch Changes

- 04f450c: Improve Markdown compatibility and parsing speed while reducing parser, renderer, and documentation extension bundles.
  
  - Preserve code span whitespace and exact backtick delimiters, handle escaped punctuation and nested emphasis, and retain formatted image alt text.
  - Correct nested list tightness, ordered lists starting at zero, indented code fences, escaped table pipes, and link destinations and reference labels. Prevent nested link anchors.
  - Avoid generated heading and footnote definition ID collisions, preserve headings across footnote content, and render backreferences for footnotes ending in non-paragraph blocks.
  - Keep callouts within quoted content, preserve prototype-shaped comment attributes and package-manager names, and guard oversized code-line ranges.
  - Reduce repeated scanning and allocations in inline parsing, React and Octane list rendering, and documentation extensions.
  
  Add regression coverage, ratchet 403 CommonMark examples, and enforce minified, gzip, and Brotli budgets for every public entry point. Existing public APIs and runtime dependencies are unchanged.
