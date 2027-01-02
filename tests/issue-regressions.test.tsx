import { createElement as createReactElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup as renderReact } from 'react-dom/server'
import { createElement as createOctaneElement } from 'octane'
import type { OctaneNode } from 'octane'
import { renderToStaticMarkup as renderOctane } from 'octane/server'
import { describe, expect, it, vi } from 'vitest'
import { renderHtml } from '../src/html.js'
import { parseInline } from '../src/inline.js'
import { parseMarkdown } from '../src/parser.js'
import { Markdown as ReactMarkdown } from '../src/react.js'
import { Markdown as OctaneMarkdown } from '../src/octane.js'
import type { CodeHighlighter, InlineComponentNode, InlineNode, MarkdownDocument, MarkdownExtension, RenderOptions } from '../src/types.js'
import { headingCollectionExtension } from '../src/extensions/headings.js'
import { normalizeStaticMarkup } from './helpers/normalize-html.js'

function renderAll(source: string | MarkdownDocument, options: RenderOptions = {}) {
  const html = renderHtml(source, options)
  expect(normalizeStaticMarkup(renderReact(createReactElement(ReactMarkdown, { children: source, ...options })))).toBe(normalizeStaticMarkup(html))
  expect(normalizeStaticMarkup(renderOctane(OctaneMarkdown, { children: source, ...options }).html)).toBe(normalizeStaticMarkup(html))
  return html
}

describe('GitHub issue triage', () => {
  it.each([
    ['3 * 12 and 5 * 7', '3 * 12 and 5 * 7'],
    ['a * b* and *c*', 'a * b* and <em>c</em>'],
    ['*3 * 4* is 12', '<em>3 * 4</em> is 12'],
    ['*3 ** 4*', '<em>3 ** 4</em>'],
    ['a ** b ** c', 'a ** b ** c'],
    ['a *** b *** c', 'a *** b *** c'],
  ])('ignores asterisks that would open before or close after whitespace: %s (#28)', (source, expected) => {
    expect(renderAll(source)).toBe(`<p>${expected}</p>`)
  })

  it('keeps splitting a double-asterisk run that closes one strong span and opens the next', () => {
    expect(renderAll('**item has ****changed**: text')).toBe('<p><strong>item has </strong><strong>changed</strong>: text</p>')
  })

  it('keeps a valid strikethrough closer after a long run of literal tildes', () => {
    const tildes = '~'.repeat(120)
    expect(renderAll(`~~one ${tildes} two~~`)).toBe(`<p><del>one ${tildes} two</del></p>`)
    expect(renderAll(`~one ${tildes} two~`)).toBe(`<p><del>one ${tildes} two</del></p>`)
  })

  it.each([
    ['*a **b** c*', '<em>a <strong>b</strong> c</em>'],
    ['*see **the docs** here*', '<em>see <strong>the docs</strong> here</em>'],
    ['_italic __bold__ tail_', '<em>italic <strong>bold</strong> tail</em>'],
    ['*outer **inner***', '<em>outer <strong>inner</strong></em>'],
  ])('keeps the closed nested-emphasis report fixed: %s (#2)', (source, expected) => {
    expect(renderAll(source)).toBe(`<p>${expected}</p>`)
  })

  it.each(['\n', '\r\n', '\r'])('normalizes line endings without losing content: %j (#6)', newline => {
    expect(renderAll(`first${newline}second${newline}${newline}third`)).toBe('<p>first\nsecond</p>\n<p>third</p>')
  })

  it('preserves raw code metadata for applications rendering an AST (#7)', () => {
    const source = '```js renderer="demo" {1}\nconsole.log(1)\n```'
    const document = parseMarkdown(source)
    expect(document.children[0]).toEqual({
      type: 'code', value: 'console.log(1)', lang: 'js', meta: 'renderer="demo" {1}', highlightLines: [1],
    })
    expect(renderAll(JSON.parse(JSON.stringify(document)))).toBe(renderHtml(source))
  })

  it('forwards escaped fence metadata to pre elements and unescaped metadata to highlighters (#7)', () => {
    const meta = 'renderer="demo" {1} & <unsafe>'
    const highlighter = vi.fn<CodeHighlighter>(() => '<b>highlighted</b>')
    const html = renderAll(`\`\`\`js ${meta}\nconsole.log(1)\n\`\`\``, { highlighter, codeLineNumbers: false })
    expect(html).toContain('data-meta="renderer=&quot;demo&quot; {1} &amp; &lt;unsafe&gt;"')
    expect(html).toContain('<code class="language-js"><b>highlighted</b></code>')
    expect(highlighter).toHaveBeenCalledTimes(3)
    for (const call of highlighter.mock.calls) {
      expect(call).toEqual(['console.log(1)', 'js', { meta, highlightLines: [1], lineNumbers: false }])
    }
  })

  it('exposes fence metadata to framework pre replacements (#7)', () => {
    const source = '> ```js renderer="demo"\n> code\n> ```'
    const reactMeta: unknown[] = []
    const octaneMeta: unknown[] = []
    renderReact(createReactElement(ReactMarkdown, { children: source, components: {
      pre: (props: Record<string, unknown>) => {
        reactMeta.push(props['data-meta'])
        return createReactElement('pre', null, 'replacement')
      },
    } }))
    renderOctane(OctaneMarkdown, { children: source, components: {
      pre: (props: Record<string, unknown>) => {
        octaneMeta.push(props['data-meta'])
        return createOctaneElement('pre', null, 'replacement')
      },
    } })
    expect(reactMeta).toEqual(['renderer="demo"'])
    expect(octaneMeta).toEqual(reactMeta)
  })

  it('leaves metadata-free code output and highlighter options unchanged (#7)', () => {
    const highlighter = vi.fn(() => 'code')
    expect(renderAll('```js\ncode\n```', { highlighter })).toBe('<pre class="tm-code" data-lang="js"><code class="language-js">code</code></pre>')
    expect(highlighter).toHaveBeenCalledWith('code', 'js', {})
  })

  it('renders application-validated data images through the existing AST input (#11)', () => {
    const src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
    const document: MarkdownDocument = { type: 'root', children: [{ type: 'paragraph', children: [{
      type: 'image', src, alt: 'Pixel',
    }] }] }
    expect(renderAll(document)).toBe(`<p><img src="${src}" alt="Pixel"></p>`)
    expect(renderHtml(`![Pixel](${src})`)).toBe('<p><img src="" alt="Pixel"></p>')
    expect(renderHtml('[unsafe](javascript:alert%281%29)')).toBe('<p>unsafe</p>')
  })

  it('supports semantic block components without enabling raw HTML (#13)', () => {
    const document: MarkdownDocument = { type: 'root', children: [{
      type: 'component', name: 'math', tagName: 'math-block', attributes: {},
      properties: { tex: 'E = mc^2 <script>' }, children: [],
    }] }
    expect(renderAll(document)).toBe('<math-block tex="E = mc^2 &lt;script&gt;"></math-block>')
    const react = renderReact(createReactElement(ReactMarkdown, { children: document, components: {
      'math-block': ({ tex }: { tex: string }) => createReactElement('span', null, tex),
    } }))
    const octane = renderOctane(OctaneMarkdown, { children: document, components: {
      'math-block': ({ tex }: { tex: string }) => createOctaneElement('span', null, tex),
    } }).html
    expect(react).toBe('<span>E = mc^2 &lt;script&gt;</span>')
    expect(octane).toBe(react)
  })

  it('renders nested inline components as escaped, serializable phrasing content (#9)', () => {
    const node: InlineComponentNode = {
      type: 'inlineComponent', name: 'badge', attributes: { label: '"<>&' },
      properties: { 'data-status': '"<>&' }, children: [
        { type: 'text', value: 'before ' },
        { type: 'inlineComponent', name: 'inner', tagName: 'mark', attributes: {}, children: [
          { type: 'strong', children: [{ type: 'text', value: '<ready>' }] },
        ] },
        { type: 'text', value: ' after' },
      ],
    }
    const document: MarkdownDocument = { type: 'root', children: [{ type: 'paragraph', children: [node] }] }
    const html = renderAll(JSON.parse(JSON.stringify(document)))
    expect(html).toBe('<p><span data-status="&quot;&lt;&gt;&amp;" data-component="badge" data-attributes="{&quot;label&quot;:&quot;\\&quot;&lt;&gt;&amp;&quot;}">before <mark><strong>&lt;ready&gt;</strong></mark> after</span></p>')
    expect(renderAll(document)).toBe(html)
  })

  it('uses inline transforms in headings, links, emphasis, lists, and table cells (#9)', () => {
    const badge: InlineComponentNode = {
      type: 'inlineComponent', name: 'badge', tagName: 'md-badge', attributes: {},
      properties: { 'data-status': 'ready' }, children: [{ type: 'text', value: 'Ready' }],
    }
    const replace = (nodes: InlineNode[]): InlineNode[] => nodes.map(node => {
      if (node.type === 'text' && node.value === ':ready:') return badge
      return 'children' in node ? { ...node, children: replace(node.children) } : node
    })
    const extension: MarkdownExtension = { name: 'badge', transformInline: replace }
    const source = '# :ready:\n\n[:ready:](/docs) and **:ready:**\n\n- :ready:\n\n| Status |\n| --- |\n| :ready: |'
    const document = parseMarkdown(source, { extensions: [extension, headingCollectionExtension()] })
    expect(document.headings).toEqual([{ id: 'ready', text: 'Ready', level: 1 }])
    const html = renderAll(document)
    const tag = '<md-badge data-status="ready">Ready</md-badge>'
    expect(html).toContain(`<h1 id="ready">${tag}</h1>`)
    expect(html).toContain(`<a href="/docs">${tag}</a> and <strong>${tag}</strong>`)
    expect(html).toContain(`<li>${tag}</li>`)
    expect(html).toContain(`<td>${tag}</td>`)
    expect(renderAll(source, { extensions: [extension] })).toBe(html)

    const react = renderReact(createReactElement(ReactMarkdown, { children: document, components: {
      'md-badge': ({ children, ...props }: { children: ReactNode; 'data-status': string }) => createReactElement('mark', props, children),
    } }))
    const octane = renderOctane(OctaneMarkdown, { children: document, components: {
      'md-badge': ({ children, ...props }: { children: OctaneNode; 'data-status': string }) => createOctaneElement('mark', props, children),
    } }).html
    const htmlOptions: RenderOptions = { extensions: [{ name: 'badge-html', renderHtml(node, context) {
      if (node.type === 'inlineComponent' && node.name === 'badge') {
        return `<mark data-status="ready">${node.children.map(context.renderInline).join('')}</mark>`
      }
    } }] }
    expect(normalizeStaticMarkup(react)).toBe(normalizeStaticMarkup(renderHtml(document, htmlOptions)))
    expect(normalizeStaticMarkup(octane)).toBe(normalizeStaticMarkup(react))
  })
})

describe('space hard breaks (#42)', () => {
  it.each(['\n','\r\n','\r'])('recognizes two or more trailing spaces with %j', newline => {
    expect(renderAll(`a  ${newline}b`)).toBe('<p>a<br>b</p>')
    expect(renderAll(`a   ${newline}b`)).toBe('<p>a<br>b</p>')
  })
  it('uses source whitespace for hard breaks after rejected links', () => {
    expect(parseInline('[a  ](javascript:x)\nb')).toEqual([{ type: 'text', value: 'a  \nb' }])
  })
  it('recognizes a CRLF hard break in direct inline parsing', () => {
    expect(parseInline('a  \r\nb')).toEqual([
      { type: 'text', value: 'a' },
      { type: 'break' },
      { type: 'text', value: 'b' },
    ])
  })
  it('keeps words separated in image descriptions', () => {
    expect(parseInline('![red  \nblue](/img)')).toEqual([
      { type: 'image', src: '/img', alt: 'red\nblue' },
    ])
  })
  it('keeps heading IDs when a custom parser emits a break', () => {
    const extensions = [{ name: 'bar', inlineParser: { markers: '|', parse: () => ({ length: 1, node: { type: 'break' as const } }) } }]
    expect(parseMarkdown('# red|blue', { extensions }).children[0]).toMatchObject({ type: 'heading', id: 'redblue' })
  })
  it('keeps backslash breaks as newlines in image descriptions', () => {
    expect(parseInline('![red\\\nblue](/img)')).toEqual([
      { type: 'image', src: '/img', alt: 'red\nblue' },
    ])
  })
  it('keeps words separated in links inside image descriptions', () => {
    expect(parseInline('![[red  \nblue](/link)](/img)')).toEqual([
      { type: 'image', src: '/img', alt: 'red\nblue' },
    ])
  })
  it('preserves hard breaks in the fallback for a rejected image', () => {
    const options = { urlTransform: () => null }
    const children = [
      { type: 'text', value: 'red' },
      { type: 'break' },
      { type: 'text', value: 'blue' },
    ]
    expect(parseInline('![red  \nblue](/img)', options)).toEqual(children)
    expect(parseInline('![[red  \nblue](/link)](/img)', options)).toEqual([
      { type: 'link', href: '/link', children },
    ])
    expect(renderAll('![red  \nblue](/img)', options)).toBe('<p>red<br>blue</p>')
    expect(renderAll('![[red  \nblue](/link)](/img)', {
      urlTransform: (url, kind) => kind === 'image' ? null : url,
    })).toBe('<p><a href="/link">red<br>blue</a></p>')
  })
  it('recognizes hard breaks after the inline scan budget runs out', () => {
    const prefix = '['.repeat(200) + 'a'
    expect(parseInline(prefix + '  \nb')).toEqual([
      { type: 'text', value: prefix },
      { type: 'break' },
      { type: 'text', value: 'b' },
    ])
  })
  it('preserves soft breaks and terminal whitespace behavior', () => {
    expect(renderAll('a \nb')).toBe('<p>a\nb</p>')
    expect(renderAll('a\nb')).toBe('<p>a\nb</p>')
    expect(renderAll('a  ')).toBe('<p>a</p>')
    expect(renderAll('`a  \nb`')).toBe('<p><code>a   b</code></p>')
  })
})

describe('space hard breaks in containers (#42)', () => {
  it.each([
    ['> a  \n> b', '<blockquote>\n<p>a<br>b</p>\n</blockquote>'],
    ['- a  \n  b', '<ul>\n<li>a<br>b</li>\n</ul>'],
    ['*a  \nb*', '<p><em>a<br>b</em></p>'],
    ['a \t\nb', '<p>a\nb</p>'],
    ['a\t  \nb', '<p>a<br>b</p>'],
  ])('preserves structure in %j', (source, expected) => {
    expect(renderAll(source)).toBe(expected)
  })
})

it('preserves custom inline parser ownership of newline markers', () => {
  expect(renderAll('a\nb', { extensions: [{ name: 'newline', inlineParser: {
    markers: '\n', parse: () => ({ length: 1, node: { type: 'text', value: '|' } }),
  } }] })).toBe('<p>a|b</p>')
})

describe('emphasis closers inside code spans (#41)', () => {
  it.each([
    ['*a `*` b*', '<p><em>a <code>*</code> b</em></p>'],
    ['_a `_` b_', '<p><em>a <code>_</code> b</em></p>'],
    ['**a `**` b**', '<p><strong>a <code>**</code> b</strong></p>'],
    ['~~a `~~` b~~', '<p><del>a <code>~~</code> b</del></p>'],
    ['*a ``x`*`` b*', '<p><em>a <code>x`*</code> b</em></p>'],
    ['*a \\``b*c` y*', '<p><em>a `<code>b*c</code> y</em></p>'],
    ['*a [x](/u`v) y* z`*', '<p><em>a <a href="/u&#96;v">x</a> y</em> z`*</p>'],
    ['*a [x](/u "title`") y* z`*', '<p><em>a <a href="/u" title="title&#96;">x</a> y</em> z`*</p>'],
    ['*a `b* c', '<p><em>a `b</em> c</p>'],
    ['*a \\`*` b', '<p><em>a `</em>` b</p>'],
    ['*a [b* [c](d)](`e`)', '<p><em>a [b</em> <a href="d">c</a>](<code>e</code>)</p>'],
    ['**a [b** [c](d) `e`](f)', '<p><strong>a [b</strong> <a href="d">c</a> <code>e</code>](f)</p>'],
  ])('renders %j', (source, expected) => {
    expect(renderAll(source)).toBe(expected)
  })
})

it('keeps a backtick in an HTML attribute out of the code span search', () => {
  const source = '*a <span title="`"> y* z`*'
  expect(renderHtml(source, { allowHtml: true })).toBe('<p><em>a <span title="`"> y</em> z`*</p>')
})

it('keeps a backtick in a tag inside a link label out of the code span search', () => {
  const source = '*a [b <span title="`"> y* z` T](u)'
  expect(renderHtml(source, { allowHtml: true })).toBe('<p><em>a [b <span title="`"> y</em> z` T](u)</p>')
})

it('still finds the closer after a nested link destination containing a backtick', () => {
  expect(renderAll('*a [b [c](/p`x) y* z` T](u)')).toBe('<p><em>a [b <a href="/p&#96;x">c</a> y</em> z` T](u)</p>')
})

it('still finds the closer after a footnote inside a link label', () => {
  const html = renderHtml('*a [b [^n`] y* z` T](u)\n\n[^n`]: Note')
  expect(html).toContain('<em>a [b <sup>')
  expect(html).toContain('</sup> y</em> z` T](u)')
})

it('does not skip a tag without a backtick when looking for an emphasis closer', () => {
  const source = '*a <b x="*"> `z`'
  expect(renderHtml(source, { allowHtml: true })).toBe('<p><em>a &lt;b x=&quot;</em>&quot;&gt; <code>z</code></p>')
})

it('keeps a backtick in a defined footnote label out of the code span search', () => {
  const html = renderHtml('*a [^x`y] b* `z`\n\n[^x`y]: note')
  expect(html).toContain('<em>a <sup')
  expect(html).toContain('</sup> b</em> <code>z</code>')
})

it('retains the image destination when its alt text looks like a footnote', () => {
  const source = '*a ![^x](/url`x) y* z`*\n\n[^x]: note'
  expect(renderAll(source)).toBe('<p><em>a <img src="/url&#96;x" alt="^x"> y</em> z`*</p>')
})

it('does not probe a footnote when numbering is disabled', () => {
  expect(parseInline('*a [^x`y] b* `z`', { footnotes: { 'x`y': { label: 'x`y', content: 'note' } } })).toEqual([
    { type: 'text', value: '*a [^x' },
    { type: 'inlineCode', value: 'y] b* ' },
    { type: 'text', value: 'z`' },
  ])
})

it('leaves the closer search unchanged when custom inline parsers may consume backticks', () => {
  const math = { name: 'math', inlineParser: { markers: '$', parse: ({ source, index }: { source: string, index: number }) => {
    const end = source.indexOf('$', index + 1)
    return end < 0 ? undefined : { length: end + 1 - index, node: { type: 'inlineCode' as const, value: source.slice(index + 1, end) } }
  } } }
  expect(renderHtml('*a $x`y$ b* and `z`', { extensions: [math] })).toBe('<p><em>a <code>x`y</code> b</em> and <code>z</code></p>')
})

it('keeps parsing later emphasis after unmatched backtick runs', () => {
  const runs = Array.from({ length: 20 }, (_, index) => '`'.repeat(index + 1) + 'x').join(' ')
  expect(renderAll(`*a ${runs} z* **done**`)).toBe(`<p><em>a ${runs} z</em> <strong>done</strong></p>`)
})

it('still recognizes a later code span after unmatched backtick runs', () => {
  const runs = Array.from({ length: 20 }, (_, index) => '`'.repeat(index + 2) + 'x').join(' ')
  const prose = 'this is ordinary text '.repeat(16).trimEnd()
  expect(renderAll(`*a ${runs} z* ${prose} **later \`**\` done**`)).toBe(
    `<p><em>a ${runs} z</em> ${prose} <strong>later <code>**</code> done</strong></p>`,
  )
})

it.each(['!', '\\!'])('keeps a defined footnote after a literal %s inside emphasis', (bang) => {
  const source = '*a ' + bang + '[^x`y] b* `z`\n\n[^x`y]: note'
  const html = renderHtml(source)
  expect(html).toContain('<em>a !<sup>')
  expect(html).toContain('</sup> b</em> <code>z</code>')
})

it('keeps code spans active after a rejected outer link', () => {
  expect(renderAll('*a [b [c](d)](q`r) s` t* u`v`')).toBe(
    '<p><em>a [b <a href="d">c</a>](q<code>r) s</code> t</em> u<code>v</code></p>',
  )
})

it('still recognizes link metadata after unmatched backticks consume the lookahead budget', () => {
  const runs = Array.from({ length: 20 }, (_, index) => '`'.repeat(index + 2) + 'x').join(' ')
  const prose = 'this is ordinary text '.repeat(16).trimEnd()
  const source = '*a ' + runs + ' z* ' + prose + ' *later [x](u`v) b* `z`'
  expect(renderAll(source)).toContain('<em>later <a href="u&#96;v">x</a> b</em> <code>z</code>')
})

it.each(['[x ', '[x]( '])('keeps later emphasis after unmatched %j brackets use up the lookahead', (bracket) => {
  const source = '*a ' + bracket.repeat(16) + 'z* *later [x](u`v) b* `z`'
  expect(renderAll(source)).toContain('<em>later <a href="u&#96;v">x</a> b</em> <code>z</code>')
})

it.each([
  '*a ![[x [^n]](q`r) t* s`](u)\n\n[^n]: note',
  '*a ![b [c [^n]](q`r) t* s`](u)](v)\n\n[^n]: note',
])('does not probe footnotes inside image labels for %j', (source) => {
  expect(renderHtml(source)).toContain('](q`r) t</em> s`](u)')
})

it('keeps emphasis closers visible when an image label contains an HTML-like tag', () => {
  const source = '*a ![b <i x="`"> c` d* e`f](u)'
  expect(renderHtml(source, { allowHtml: true })).toBe('<p><em>a ![b <i x="`"> c` d</em> e`f](u)</p>')
})

it.each([
  ['*a ![[x**](v)](u) y**`c` b* `z`', '<p><em>a <img src="u" alt="x**"> y**<code>c</code> b</em> <code>z</code></p>'],
  ['*a [x](u**q`r) s** t* `z`', '<p><em>a <a href="u**q&#96;r">x</a> s** t</em> <code>z</code></p>'],
  ['*a **[x** y](u`v) b* `z`', '<p><em>a <strong>[x</strong> y](u`v) b</em> <code>z</code></p>'],
  ['*a [**x](u`v)** b* `z`', '<p><em>a <a href="u&#96;v">**x</a>** b</em> <code>z</code></p>'],
])('keeps link ranges in step with nested delimiter matches for %j', (source, expected) => {
  expect(renderAll(source)).toBe(expected)
})

it.each([
  ['*a `**`**b*', '<p><em>a <code>**</code>**b</em></p>'],
  ['*a `uu**u`**)![ u b* `z`', '<p><em>a <code>uu**u</code>**)![ u b</em> <code>z</code></p>'],
  ['*a _**_)`) b** `z`', '<p>*a <em>**</em>)<code>) b** </code>z`</p>'],
  ['*a `x`* b', '<p><em>a <code>x</code></em> b</p>'],
  ['*a `x`*', '<p><em>a <code>x</code></em></p>'],
  ['*a (_****[![``***` b* `z`', '<p><em>a (_</em><em><strong>[![``</strong></em><code>b*</code>z`</p>'],
  ['*a **x****! `z`', '<p><em>a <strong>x</strong></em>*! <code>z</code></p>'],
])('keeps literal delimiters that cannot close after punctuation for %j', (source, expected) => {
  expect(renderAll(source)).toBe(expected)
})

it.each([
  ['a*`**`**', '<p>a*<code>**</code>**</p>'],
  ['*a `*` b*', '<p><em>a <code>*</code> b</em></p>'],
])('keeps asterisks that cannot open before a code span literal for %j', (source, expected) => {
  expect(renderAll(source)).toBe(expected)
})

it.each([
  ['**\\****! `z`', '<strong>*</strong>*!'],
  ['*a \\**! `z`', '<em>a *</em>!'],
  ['**a\\****! `z`', '<strong>a*</strong>*!'],
  ['*a\\***! `z`', '<em>a*</em>*!'],
  ['**a\\\\****! `z`', '<strong>a\\</strong>**!'],
  ['*a\\\\\\***! `z`', '<em>a\\*</em>*!'],
])('does not count an escaped asterisk in the closing run for %j', (source, expected) => {
  expect(renderAll(source)).toBe(`<p>${expected} <code>z</code></p>`)
})
