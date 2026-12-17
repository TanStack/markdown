import { renderToStaticMarkup as renderOctane } from 'octane/server'
import { createElement } from 'react'
import { renderToStaticMarkup as renderReact } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { parseMarkdown, renderHtml } from '../src/index.js'
import { docsMarkdownExtensions } from '../src/extensions/docs.js'
import { Markdown as OctaneMarkdown } from '../src/octane.js'
import { Markdown as ReactMarkdown } from '../src/react.js'
import type { ComponentNode } from '../src/types.js'

const docs = docsMarkdownExtensions()

describe('docs markdown extensions', () => {
  it('renders GitHub-style callouts', () => {
    const document = parseMarkdown('> [!TIP] Custom title\n> Use `redirect_from`.', {
      extensions: docs,
    })
    expect(document.children[0]).not.toHaveProperty('open')

    const html = '<div class="markdown-alert markdown-alert-tip"><p class="markdown-alert-title">Custom title</p><div class="markdown-alert-content"><p>Use <code>redirect_from</code>.</p></div></div>'
    expect(renderHtml(document)).toBe(html)
    expect(renderReact(createElement(ReactMarkdown, { children: document }))).toBe(html)
    expect(renderOctane(OctaneMarkdown, { children: document }).html).toBe(html)
  })

  it.each([
    ['-', 'Polyfill <requirements>', 'Polyfill &lt;requirements&gt;', false],
    ['+', '', 'Tip', true],
  ] as const)('renders %s callouts with native disclosure in every renderer', (marker, title, escapedTitle, open) => {
    const source = `> [!TIP]${marker}${title && ` ${title}`}\n> Use **this** polyfill.`
    const options = { extensions: docs }
    const document = parseMarkdown(source, options)
    expect(document.children[0]).toMatchObject({
      type: 'callout',
      kind: 'tip',
      title: title || 'Tip',
      open,
    })

    const classes = 'class="markdown-alert markdown-alert-tip"'
    const content = `<summary class="markdown-alert-title">${escapedTitle}</summary><div class="markdown-alert-content"><p>Use <strong>this</strong> polyfill.</p></div></details>`
    expect(renderHtml(document)).toBe(`<details${open ? ' open' : ''} ${classes}>${content}`)
    const expectedFrameworkMarkup = `<details${open ? ' open=""' : ''} ${classes}>${content}`
    expect(renderReact(createElement(ReactMarkdown, { children: document }))).toBe(expectedFrameworkMarkup)
    expect(renderOctane(OctaneMarkdown, { children: document }).html).toBe(expectedFrameworkMarkup)
  })

  it('renders heading anchors and collects headings', () => {
    const document = parseMarkdown('# Guide\n\n## Install', {
      extensions: docs,
    })

    expect(document.headings).toEqual([
      { id: 'guide', text: 'Guide', level: 1 },
      { id: 'install', text: 'Install', level: 2 },
    ])
    expect(renderHtml(document, { headingAnchors: true })).toContain(
      '<h2 id="install">Install<a href="#install" aria-hidden="true" class="anchor-heading anchor-heading-link" tabindex="-1">#</a></h2>',
    )
  })

  it('extracts title/file and framework code metadata', () => {
    const document = parseMarkdown('```tsx file="app.tsx" framework="react" {2}\none\ntwo\n```')

    expect(document.children[0]).toMatchObject({
      type: 'code',
      lang: 'tsx',
      title: 'app.tsx',
      file: 'app.tsx',
      framework: 'react',
      highlightLines: [2],
    })

    expect(renderHtml(document)).toContain('data-code-title="app.tsx" data-filename="app.tsx" data-framework="react"')
  })

  it('transforms file tabs from comment components', () => {
    const document = parseMarkdown(
      `<!-- ::start:tabs variant="files" -->

\`\`\`tsx file="app.tsx"
export function App() {}
\`\`\`

\`\`\`css file="styles.css"
body {}
\`\`\`

<!-- ::end:tabs -->`,
      { extensions: docs },
    )

    expect(document.children[0]).toMatchObject({
      type: 'component',
      name: 'tabs',
      properties: {
        'data-attributes': JSON.stringify({
          variant: 'files',
          tabs: [
            { slug: 'file-0', name: 'app.tsx' },
            { slug: 'file-1', name: 'styles.css' },
          ],
        }),
      },
    })
    expect(renderHtml(document)).toContain('data-files-meta=')
    expect(renderHtml(document)).toContain('<md-tab-panel data-tab-slug="file-0" data-tab-index="0">')
  })

  it.each([
    ['heading', 'kind="select"', '## Vite\n\nOne', { kind: 'select' }, 'vite', 'Vite'],
    ['bundler', 'variant="bundler" kind="select"', '## Vite\n\nOne', { variant: 'bundler', kind: 'select' }, 'vite', 'vite'],
    ['file', 'variant="files" kind="select"', '```ts file="a.ts"\n```', { variant: 'files', kind: 'select' }, 'file-0', 'a.ts'],
  ])('keeps the attributes of %s tabs beside the list of tabs', (_, source, body, attributes, slug, name) => {
    const document = parseMarkdown(`<!-- ::start:tabs ${source} tabs="own" -->\n\n${body}\n\n<!-- ::end:tabs -->`, {
      extensions: docs,
    })
    const tabs = document.children[0] as ComponentNode

    expect(JSON.parse(tabs.properties!['data-attributes']!)).toEqual({ ...attributes, tabs: [{ slug, name }] })
  })

  it('transforms package-manager tabs', () => {
    const html = renderHtml(
      `<!-- ::start:tabs variant="package-manager" mode="dev-install" -->

react: @tanstack/react-query
solid: @tanstack/solid-query

<!-- ::end:tabs -->`,
      { extensions: docs },
    )

    expect(html).toContain('data-package-manager-meta=')
    expect(html).toContain('&quot;mode&quot;:&quot;dev-install&quot;')
    expect(html).not.toContain('@tanstack/react-query</p>')
  })

  it('keeps unprefixed package-manager commands on separate shared lines', () => {
    const document = parseMarkdown(
      `<!-- ::start:tabs variant="package-manager" mode="local-install" -->

@tanstack/intent@latest list
@tanstack/intent@latest validate
@tanstack/intent@latest review

<!-- ::end:tabs -->`,
      { extensions: docs },
    )

    expect(document.children[0]).toMatchObject({
      type: 'component',
      children: [],
      properties: {
        'data-package-manager-meta': JSON.stringify({
          packagesByFramework: {
            '': [
              ['@tanstack/intent@latest', 'list'],
              ['@tanstack/intent@latest', 'validate'],
              ['@tanstack/intent@latest', 'review'],
            ],
          },
          mode: 'local-install',
        }),
      },
    })
  })

  it('preserves framework prefix whitespace handling and ignores empty framework lines', () => {
    const document = parseMarkdown(
      `<!-- ::start:tabs variant="package-manager" -->

react:react-first
React : react-second
solid:

<!-- ::end:tabs -->`,
      { extensions: docs },
    )

    expect(document.children[0]).toMatchObject({
      properties: {
        'data-package-manager-meta': JSON.stringify({
          packagesByFramework: {
            react: [['react-first'], ['react-second']],
          },
          mode: 'install',
        }),
      },
    })
  })

  it('includes shared commands in each framework in source order', () => {
    const document = parseMarkdown(
      `<!-- ::start:tabs variant="package-manager" -->

react: react-only
shared-first
solid: solid-only
shared-last
react: react-last

<!-- ::end:tabs -->`,
      { extensions: docs },
    )

    expect(document.children[0]).toMatchObject({
      properties: {
        'data-package-manager-meta': JSON.stringify({
          packagesByFramework: {
            '': [['shared-first'], ['shared-last']],
            react: [['react-only'], ['shared-first'], ['shared-last'], ['react-last']],
            solid: [['shared-first'], ['solid-only'], ['shared-last']],
          },
          mode: 'install',
        }),
      },
    })
  })

  it.each(['install', 'dev-install', 'local-install'])('preserves literal shared commands in %s mode', mode => {
    const document = parseMarkdown(
      `<!-- ::start:tabs variant="package-manager" mode="${mode}" -->

\`\`\`text
@tanstack/intent@latest load <package>#<skill>
@tanstack/intent@latest exclude add package#experimental-*
@tanstack/intent@latest review --base refs/heads/main > .intent/review.json
tool --registry https://registry.example.com --filter name:value
\`\`\`

<!-- ::end:tabs -->`,
      { extensions: docs, allowHtml: true },
    )

    expect(document.children[0]).toMatchObject({
      properties: {
        'data-package-manager-meta': JSON.stringify({
          packagesByFramework: {
            '': [
              ['@tanstack/intent@latest', 'load', '<package>#<skill>'],
              ['@tanstack/intent@latest', 'exclude', 'add', 'package#experimental-*'],
              ['@tanstack/intent@latest', 'review', '--base', 'refs/heads/main', '>', '.intent/review.json'],
              ['tool', '--registry', 'https://registry.example.com', '--filter', 'name:value'],
            ],
          },
          mode,
        }),
      },
    })
  })

  it('keeps package protocols as shared commands and framework prefixes as framework lines', () => {
    const document = parseMarkdown(
      `<!-- ::start:tabs variant="package-manager" -->

https://example.com/package.tgz
file:../local-package
git+ssh://git@example.com/org/package.git
react:@tanstack/react-query
solid: file:../solid-package

<!-- ::end:tabs -->`,
      { extensions: docs },
    )

    const shared = [['https://example.com/package.tgz'], ['file:../local-package'], ['git+ssh://git@example.com/org/package.git']]
    expect(document.children[0]).toMatchObject({
      properties: {
        'data-package-manager-meta': JSON.stringify({
          packagesByFramework: {
            '': shared,
            react: [...shared, ['@tanstack/react-query']],
            solid: [...shared, ['file:../solid-package']],
          },
          mode: 'install',
        }),
      },
    })
  })

  it('transforms framework panels and skips tab headings in collected headings', () => {
    const document = parseMarkdown(
      `<!-- ::start:framework -->

# React

## Install

\`\`\`tsx title="react.tsx"
react()
\`\`\`

# Solid

## Install

solid()

<!-- ::end:framework -->

<!-- ::start:tabs -->

## Hidden

No TOC.

<!-- ::end:tabs -->`,
      { extensions: docs },
    )

    expect(document.headings).toEqual([
      { id: 'install', text: 'Install', level: 2, framework: 'react' },
      { id: 'install-2', text: 'Install', level: 2, framework: 'solid' },
    ])
    const html = renderHtml(document)
    expect(html).toContain('data-available-frameworks=')
    expect(html).toContain('<md-framework-panel data-framework="react">')
    expect(html).not.toContain('Hidden</h2>')
  })
})
