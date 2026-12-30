import { parseInline } from './inline.js'
import type {
  BlockNode,
  CodeBlockNode,
  FootnoteItemNode,
  HeadingNode,
  InlineNode,
  ListItemNode,
  ListNode,
  MarkdownDocument,
  ParseOptions,
  TableCellNode,
  TableNode,
} from './types.js'
import { createSlugger, footnoteId, isBlank, normalizeInput, normalizeReferenceLabel, parseDestination, plainText, stripIndent } from './utils.js'

type Slugger = ReturnType<typeof createSlugger>

interface BlockParseBudget {
  depth: number
}

const maxBlockDepth = 64
const fenceStart = /^( {0,3})(`{3,}|~{3,})(.*)$/

export function parseMarkdown(markdown: string, options: ParseOptions = {}): MarkdownDocument {
  let lines = normalizeInput(markdown).split('\n')
  let frontmatter: string | undefined

  if (options.frontmatter !== false && lines[0] === '---') {
    const end = lines.findIndex((line, index) => index > 0 && line === '---')
    if (end > 0) {
      frontmatter = lines.slice(1, end).join('\n')
      lines = lines.slice(end + 1)
    }
  }

  const { lines: content, references, footnotes } = extractDefinitions(lines)
  const footnoteOrder: string[] = []
  const footnoteCounts: Record<string, number> = Object.create(null)
  const hasReferences = Object.keys(references).length
  const hasFootnotes = Object.keys(footnotes).length
  const parseOptions =
    hasReferences || hasFootnotes
      ? {
          ...options,
          ...(hasReferences && { references }),
          ...(hasFootnotes && { footnotes, footnoteOrder, footnoteCounts }),
        }
      : options

  const slugger = createSlugger()
  const children = createBlockParser(content, parseOptions, slugger).parse()
  if (footnoteOrder.length) {
    children.push(createFootnotesBlock(footnotes, footnoteOrder, parseOptions, slugger))
  }
  let document: MarkdownDocument = { type: 'root', ...(frontmatter !== undefined && { frontmatter }), children }

  for (const extension of parseOptions.extensions ?? []) {
    document = extension.transformDocument?.(document, { options: parseOptions }) ?? document
  }

  return document
}

function createBlockParser(
  inputLines: string[],
  options: ParseOptions,
  slugger: Slugger,
  budget: BlockParseBudget = { depth: 0 },
  sourceColumns?: number[],
) {
  let cursor = 0
  let looseBlocks = false
  return {
    parse,
    get loose() {
      return looseBlocks
    },
  }

  function parse(): BlockNode[] {
    if (budget.depth >= maxBlockDepth) {
      const value = inputLines.slice(cursor).join('\n')
      cursor = inputLines.length
      return value ? [{ type: 'paragraph', children: parseInline(value, options) }] : []
    }

    budget.depth++
    const nodes: BlockNode[] = []

    while (cursor < inputLines.length) {
      if (isBlank(current())) {
        if (nodes.length) looseBlocks = true
        cursor++
        continue
      }

      // Letter-led text cannot open a fence, heading, rule, quote, or list.
      // It can still be a table header, so table detection remains below.
      const node = parseExtensionBlock() ??
        (/^[a-z]/i.test(current()) ? undefined : (
          parseFence() ??
          parseHeading() ??
          parseThematicBreak() ??
          parseBlockquote() ??
          parseList()
        )) ??
        parseTable() ??
        parseHtmlBlock() ??
        parseParagraph()

      nodes.push(node)
    }

    budget.depth--
    return nodes
  }

  function sourceColumn(index = cursor): number {
    return sourceColumns?.[index] ?? 0
  }

  function createNestedParser(lines: string[], columns?: number[]) {
    return createBlockParser(lines, options, slugger, budget, columns)
  }

  function parseExtensionBlock(): BlockNode | undefined {
    for (const extension of options.extensions ?? []) {
      let consumed = 0
      const node = extension.parseBlock?.({
        lines: inputLines,
        index: cursor,
        options: options,
        parseInline: value => parseInline(value, options),
        parseBlocks: value => createNestedParser(normalizeInput(value).split('\n')).parse(),
        consume: lines => {
          consumed = lines
        },
      })

      if (node) {
        cursor += Math.max(consumed, 1)
        return node
      }
    }

    return undefined
  }

  function parseFence(): CodeBlockNode | undefined {
    const match = fenceStart.exec(current())
    if (!match) return undefined

    const fence = match[2]!
    const info = match[3]!.trim()
    const code: string[] = []
    cursor++

    while (cursor < inputLines.length) {
      const line = current()
      if (line.includes(fence) && /^ {0,3}(?:`+|~+)\s*$/.test(line)) {
        cursor++
        break
      }
      code.push(stripIndent(line, match[1]!.length))
      cursor++
    }

    return {
      type: 'code',
      value: code.join('\n'),
      ...parseCodeInfo(info),
    }
  }

  function parseHeading(): HeadingNode | undefined {
    const match = current().match(/^ {0,3}(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/)
    if (!match) return undefined

    const depth = match[1]!.length as HeadingNode['depth']
    const rawValue = match[2] ?? ''
    const value = rawValue.replace(/(?:^|[ \t]+)#+[ \t]*$/, '').trim()
    const children = parseInline(value, options)
    const id = createHeadingId(children)
    cursor++

    return { type: 'heading', depth, ...(id && { id }), children }
  }

  function parseThematicBreak(): BlockNode | undefined {
    if (!/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/.test(current())) return undefined
    cursor++
    return { type: 'thematicBreak' }
  }

  function parseBlockquote(): BlockNode | undefined {
    if (!/^ {0,3}>\s?/.test(current())) return undefined

    const quoted: string[] = []
    const columns: number[] = []
    while (cursor < inputLines.length) {
      const line = current()
      const match = line.match(/^( {0,3}>\s?)(.*)$/s)
      if (!match) {
        if (!isBlank(line)) break
        looseBlocks = true
      }
      const column = sourceColumn()
      quoted.push(match?.[2] ?? '')
      // Quote prefixes can have different widths, even within the same block.
      columns.push(column + indentWidth(match?.[1] ?? '', column))
      cursor++
    }

    return {
      type: 'blockquote',
      children: createNestedParser(quoted, columns).parse(),
    }
  }

  function leadingIndent(line: string, column: number): number {
    return indentWidth(/^[ \t]*/.exec(line)![0], column)
  }

  function parseList(): ListNode | undefined {
    const first = listMarker(current(), sourceColumn())
    if (!first) return undefined

    const items: ListItemNode[] = []
    const ordered = first.ordered
    const baseIndent = first.indent
    let loose = false

    while (cursor < inputLines.length) {
      const marker = listMarker(current(), sourceColumn())
      if (!marker || marker.marker !== first.marker || marker.indent !== baseIndent) break

      let firstLine = marker.content
      const task = firstLine.match(/^\[([ xX])\]\s+(.*)$/)
      const checked = task ? task[1]!.toLowerCase() === 'x' : undefined
      if (task) firstLine = task[2]!

      const itemLines = [firstLine]
      const columns = [sourceColumn() + marker.contentIndent]
      cursor++

      while (cursor < inputLines.length) {
        const line = current()
        const column = sourceColumn()
        const nextMarker = listMarker(line, column)
        if (nextMarker && nextMarker.indent === baseIndent) break
        let nextIndex = cursor + 1
        if (isBlank(line)) {
          while (nextIndex < inputLines.length && isBlank(inputLines[nextIndex]!)) nextIndex++
          const following = inputLines[nextIndex]
          if (following === undefined) break

          const followingMarker = listMarker(following, sourceColumn(nextIndex))
          if (followingMarker?.indent === baseIndent) {
            if (followingMarker.marker !== first.marker) break
            loose = true
            cursor = nextIndex
            break
          }

          if (leadingIndent(following, sourceColumn(nextIndex)) < marker.contentIndent) break
        } else if (leadingIndent(line, column) < marker.contentIndent) {
          if (isBlockStart(line, next())) break
          const trimmed = line.trimStart()
          itemLines.push(trimmed)
          columns.push(column + indentWidth(line.slice(0, line.length - trimmed.length), column))
          cursor++
          continue
        }

        while (cursor < nextIndex) {
          const continuationColumn = sourceColumn()
          itemLines.push(stripIndent(current(), marker.contentIndent, continuationColumn))
          columns.push(continuationColumn + marker.contentIndent)
          cursor++
        }
      }

      // Removing a list prefix does not move the source tab stops.
      const parser = createNestedParser(itemLines, columns)
      items.push({ type: 'listItem', children: parser.parse(), ...(checked !== undefined && { checked }) })
      loose ||= parser.loose
    }

    return {
      type: 'list',
      ordered,
      ...(ordered && { start: first.number! }),
      ...(loose && { loose: true }),
      items,
    }
  }

  function parseTable(): TableNode | undefined {
    const header = current()
    const delimiter = next()
    if (!delimiter || !looksLikeTableHeader(header, delimiter)) return undefined

    const headerCells = splitTableRow(header)
    const align = splitTableRow(delimiter).map(parseAlign)
    const columns = headerCells.length
    const rows: TableCellNode[][] = []
    cursor += 2

    while (cursor < inputLines.length) {
      const line = current()
      if (isBlank(line) || isBlockStart(line, next())) break
      const values = splitTableRow(line)
      rows.push(Array.from({ length: columns }, (_, index) => cell(values[index] ?? '', options)))
      cursor++
    }

    return {
      type: 'table',
      align,
      header: headerCells.map(value => cell(value, options)),
      rows,
    }
  }

  function parseHtmlBlock(): BlockNode | undefined {
    if (!options.allowHtml) return
    const startTag = /^ {0,3}<(?:[A-Za-z]|(!--)|\/[A-Za-z])/.exec(current())
    if (!startTag) return

    const start = cursor
    if (startTag[1]) {
      while (cursor < inputLines.length && !inputLines[cursor++]!.includes('-->')) {}
    } else {
      while (cursor < inputLines.length && !isBlank(current())) cursor++
    }

    return { type: 'html', value: inputLines.slice(start, cursor).join('\n') }
  }

  function parseParagraph(): BlockNode {
    const lines: string[] = []

    while (cursor < inputLines.length) {
      const line = current()
      if (isBlank(line)) break
      if (lines.length > 0 && isBlockStart(line, next())) break
      lines.push(line.trimStart())
      cursor++
    }

    return {
      type: 'paragraph',
      children: parseInline(lines.join('\n').trimEnd(), options),
    }
  }

  function createHeadingId(children: InlineNode[]): string | undefined {
    if (options.headingIds === false) return undefined
    const text = plainText(children)
    if (typeof options.headingIds === 'function') return options.headingIds(text, cursor)
    return slugger(text)
  }

  function current(): string {
    return inputLines[cursor] ?? ''
  }

  function next(): string | undefined {
    return inputLines[cursor + 1]
  }
}

function parseCodeInfo(info: string): Omit<CodeBlockNode, 'type' | 'value'> {
  const langMatch = info.match(/^([A-Za-z0-9_+.#-]+)/)
  const lang = langMatch?.[1]
  const meta = lang ? info.slice(lang.length).trim() : info
  const title = meta.match(/(?:^|\s)(?:title|file)=(?:"([^"]+)"|'([^']+)'|([^\s}]+))/)?.slice(1).find(Boolean)
  const framework = meta.match(/(?:^|\s)framework=(?:"([^"]+)"|'([^']+)'|([^\s}]+))/)?.slice(1).find(Boolean)
  const rangeMatch = meta.match(/\{([^}]+)\}|(?:^|\s)lines=([^\s]+)/)
  const highlightLines = rangeMatch ? parseLineRanges(rangeMatch[1] ?? rangeMatch[2]!) : []

  return {
    ...(lang && { lang }),
    ...(meta && { meta }),
    ...(title && { title, file: title }),
    ...(framework && { framework: framework.toLowerCase() }),
    ...(highlightLines.length && { highlightLines }),
  }
}

function extractDefinitions(lines: string[]) {
  const references: NonNullable<ParseOptions['references']> = Object.create(null)
  const footnotes: NonNullable<ParseOptions['footnotes']> = Object.create(null)
  const footnoteIds = createSlugger(footnoteId)
  const remaining: string[] = []
  let activeFence = ''
  let index = 0

  while (index < lines.length) {
    const line = lines[index]!
    const fence = (!activeFence || line.includes(activeFence)) && fenceStart.exec(line)
    if (fence) {
      if (!activeFence) activeFence = fence[2]!
      else if (fence[2]!.startsWith(activeFence) && isBlank(fence[3]!)) activeFence = ''
    } else if (!activeFence) {
      const footnote = line.match(/^ {0,3}\[\^([^\]\n]+)\]:[ \t]*(.*)$/)
      if (footnote) {
        const label = footnote[1]!
        const content = [footnote[2] ?? '']
        index++

        while (index < lines.length) {
          const continuation = lines[index]!
          if (!/^(?: {4,}|\t)/.test(continuation)) break
          content.push(continuation.replace(/^(?: {4}|\t)/, ''))
          index++
        }

        const key = normalizeReferenceLabel(label)
        if (!footnotes[key]) {
          footnotes[key] = { label, content: content.join('\n'), id: footnoteIds(label) }
        }
        continue
      }

      const definition = line.match(/^ {0,3}\[([^\]\n]+)\]:[ \t]*(\S.*)$/)
      const destination = definition && parseDestination(definition[2]!.trimEnd())
      if (destination) {
        references[normalizeReferenceLabel(definition![1]!)] ??= destination
        index++
        continue
      }
    }

    remaining.push(line)
    index++
  }

  return { lines: remaining, references, footnotes }
}

function createFootnotesBlock(
  footnotes: NonNullable<ParseOptions['footnotes']>,
  footnoteOrder: string[],
  options: ParseOptions,
  slugger: Slugger,
): BlockNode {
  const items: FootnoteItemNode[] = []
  for (let index = 0; index < footnoteOrder.length; index++) {
    const key = footnoteOrder[index]!
    const definition = footnotes[key]
    if (!definition) continue
    items.push({
      id: definition.id ?? footnoteId(definition.label),
      number: index + 1,
      children: createBlockParser(normalizeInput(definition.content).split('\n'), options, slugger).parse(),
    })
  }
  for (const item of items) {
    const count = options.footnoteCounts?.[footnoteOrder[item.number - 1]!] ?? 1
    if (count > 1) item.referenceCount = count
  }
  return { type: 'footnotes', items }
}

function parseLineRanges(value: string): number[] {
  const lines = new Set<number>()
  for (const part of value.split(',')) {
    const match = part.trim().match(/^(\d+)(?:-(\d+))?$/)
    if (!match) continue
    const start = Number(match[1])
    const end = Number(match[2] ?? match[1])
    // Larger integers can stop line++ from making progress.
    if (end > Number.MAX_SAFE_INTEGER) continue
    for (let line = start; line <= end && line < start + 1000; line++) lines.add(line)
  }
  return [...lines].sort((a, b) => a - b)
}

function listMarker(line: string, columnOffset = 0):
  | {
      ordered: boolean
      number?: number
      indent: number
      marker: string
      contentIndent: number
      content: string
    }
  | undefined {
  const match = line.match(/^(\s{0,8})([-+*]|\d{1,9}[.)])(?:([ \t]+)(.*))?$/)
  if (!match) return undefined

  const marker = match[2]!
  const ordered = marker.length > 1
  const indent = indentWidth(match[1]!, columnOffset)
  const markerEnd = indent + marker.length
  return {
    ordered,
    ...(ordered && { number: Number.parseInt(marker, 10) }),
    indent,
    marker: ordered ? marker.at(-1)! : marker,
    contentIndent: markerEnd + (match[3] && match[4] ? indentWidth(match[3], columnOffset + markerEnd) : 1),
    content: match[4] ?? '',
  }
}

function indentWidth(whitespace: string, offset: number): number {
  if (!whitespace.includes('\t')) return whitespace.length
  let column = offset
  for (const char of whitespace) column += char === '\t' ? 4 - (column % 4) : 1
  return column - offset
}

function isBlockStart(line: string, next?: string): boolean {
  const marker = listMarker(line)
  return (
    /^ {0,3}(?:`{3,}|~{3,}|#{1,6}(?:\s|$)|([-*_])(?:\s*\1){2,}\s*$|>)/.test(line) ||
    (marker !== undefined && (!marker.ordered || marker.number === 1)) ||
    (!!next && looksLikeTableHeader(line, next))
  )
}

function looksLikeTableHeader(header: string, delimiter: string): boolean {
  if (!header.includes('|')) return false
  const cells = splitTableRow(delimiter)
  return cells.length === splitTableRow(header).length && cells.every(cell => /^:?-+:?$/.test(cell))
}

function splitTableRow(value: string): string[] {
  const row = value.trim()

  const cells: string[] = []
  let current = ''
  for (let index = row.startsWith('|') ? 1 : 0; index < row.length; index++) {
    const char = row[index]!
    if (char === '\\' && row[index + 1] === '|') {
      current += '|'
      index++
      continue
    }
    if (char === '|') {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  if (current || !row.endsWith('|') || !cells.length) cells.push(current.trim())
  return cells
}

function parseAlign(value: string): 'left' | 'center' | 'right' | undefined {
  if (value.startsWith(':')) return value.endsWith(':') ? 'center' : 'left'
  if (value.endsWith(':')) return 'right'
}

function cell(value: string, options: ParseOptions): TableCellNode {
  return { type: 'tableCell', children: parseInline(value, options) }
}
