import type { InlineNode, InlineParser, ParseOptions } from './types.js'
import { footnoteId, normalizeReferenceLabel, parseDestination, plainText, sanitizeUrl } from './utils.js'

export function parseInline(value: string, options: ParseOptions = {}): InlineNode[] {
  const parsers = options.extensions?.flatMap(extension => extension.inlineParser ? [extension.inlineParser] : []) ?? []
  const marker = parsers.length
    ? new RegExp(inlineMarker.source + '|[' + parsers.map(parser => parser.markers).join('').replace(/[\\\]\[\-^]/g, '\\$&') + ']', 'g')
    : inlineMarker
  let result = parseInlineRaw(value, options, {
    scans: Math.max(value.length * scansPerCharacter, 1024), depth: 0, links: 0, parsers, marker,
  })

  for (const extension of options.extensions ?? []) {
    result = extension.transformInline?.(result, { options }) ?? result
  }

  return result
}

function hasLink(node: InlineNode): boolean {
  return node.type === 'link' || ('children' in node && node.children.some(hasLink))
}

interface ScanBudget {
  scans: number
}

interface InlineParseBudget extends ScanBudget {
  depth: number
  links: number
  parsers: InlineParser[]
  marker: RegExp
}

const maxInlineDepth = 32
const scansPerCharacter = 16
const inlineMarker = /[\n\\`!\[_*~<]/g
const literalMarker = /[\n\\]/g

function parseInlineRaw(
  value: string,
  options: ParseOptions,
  budget: InlineParseBudget,
  inLink = false,
): InlineNode[] {
  if (budget.depth >= maxInlineDepth) return value ? [{ type: 'text', value }] : []
  budget.depth++
  // Image alt text is parsed with stripped options and shares only the budget.
  const parsers = options.extensions ? budget.parsers : []
  const marker = parsers.length ? budget.marker : inlineMarker

  const nodes: InlineNode[] = []
  let index = 0
  let text = ''
  let done = ''
  // Keep speculative link and tag scans from consuming the parser budget.
  // An extension may consume the start of a code span. Keep the original
  // delimiter search when its callbacks could affect the result.
  const codeSpans: CodeSpanLookahead | undefined = !parsers.length && value.includes('`') ? { ...options, scans: budget.scans, ticks: { scans: budget.scans } } : undefined

  const pushText = () => {
    if (done || text) {
      nodes.push({ type: 'text', value: done + text })
      text = done = ''
    }
  }

  scan: while (index < value.length) {
    const char = value[index]!
    const next = value[index + 1]

    if (char === '`') {
      const tickCount = countRun(value, index, '`')
      const close = findClosingRun(value, index + tickCount, tickCount, budget)
      if (close !== -1) {
        pushText()
        nodes.push({
          type: 'inlineCode',
          // Strip one padding space at each end, except in an all-space span.
          value: value.slice(index + tickCount, close).replace(/\n/g, ' ').replace(/^ (?! *$)(.*) $/s, '$1'),
        })
        index = close + tickCount
        continue
      }
      text += value.slice(index, index + tickCount)
      index += tickCount
      continue
    }

    for (const parser of parsers) {
      if (!parser.markers.includes(char) || budget.scans-- <= 0) continue
      const result = parser.parse({
        source: value, index, options, inLink,
        parseInline: source => parseInlineRaw(source, options, budget, inLink),
      })
      if (!result) continue
      if (!Number.isInteger(result.length) || result.length <= 0 || result.length > value.length - index) {
        throw new RangeError('Inline parser must consume a positive length within the source')
      }
      pushText()
      nodes.push(result.node)
      if (hasLink(result.node)) budget.links++
      index += result.length
      continue scan
    }

    if (char === '\n') {
      // Classify from the source line, not text exposed by a rejected link.
      const hard = /  \r?$/.test(value.substring(index - 3, index))
      // Trim only the current line, so a long paragraph is never flattened per line.
      done += /\s/.test(value[index - 1]!) ? text.trimEnd() : text
      text = ''
      if (hard) {
        pushText()
        nodes.push({ type: 'break' })
      } else done += '\n'
      index++
      continue
    }

    if (char === '[' || (char === '!' && next === '[')) {
      const image = char === '!'
      const footnote = next === '^' && parseFootnoteReference(value, index, options, budget)
      if (footnote) {
        pushText()
        nodes.push(footnote.node)
        budget.links++
        index = footnote.end
        continue
      }

      const parsed = parseLinkish(value, index + Number(image), options, budget)
      if (parsed) {
        const links = budget.links
        const children = parseInlineRaw(parsed.label, image ? (options.references ? { references: options.references } : {}) : options, budget, !image)
        const nested = !image && budget.links !== links
        const defaultUrl = sanitizeUrl(parsed.href)
        const href = options.urlTransform ? options.urlTransform(parsed.href, image ? 'image' : 'link', defaultUrl) : defaultUrl
        if (href !== null && (image || (!nested && (href || !parsed.href)))) {
          pushText()
          nodes.push({
            ...(image ? { type: 'image' as const, src: href, alt: plainText(children, '\n') } : { type: 'link' as const, href, children }),
            ...(parsed.title ? { title: parsed.title } : {}),
          })
        } else {
          if (nested) text += '['
          for (const child of children) {
            if (child.type === 'text') text += child.value
            else {
              pushText()
              nodes.push(child)
            }
          }
        }
        // An inner link disables its outer opener, but not the trailing markup.
        budget.links = image ? links : budget.links + 1
        index = nested ? index + parsed.label.length + 1 : parsed.end
        continue
      }
    }

    if (char === '*' || char === '_' || char === '~') {
      let size = countRun(value, index, char)
      let close = -1
      if (budget.scans > 0 && size > 2) {
        if (char === '*' && !/\s/.test(value[index + size]!)) {
          close = findDelimiter(value, index + 3, char, 3, budget, codeSpans)
          size = 2
        }
        if (char === '_') size = 2
      }
      if (close !== -1) {
        // Leave the inner ** pair for recursive parsing.
        size = 1
        close += 2
      } else if (size <= 2 && (char !== '_' || canUseUnderscore(value[index + size], value[index - 1]))) {
        close = findDelimiter(value, index + size, char, size, budget, codeSpans)
      }
      if (close !== -1) {
        pushText()
        nodes.push({
          type: char === '~' ? 'strike' : size === 2 ? 'strong' : 'emphasis',
          children: parseInlineRaw(value.slice(index + size, close), options, budget, inLink),
        })
        index = close + size
      } else {
        text += char.repeat(size)
        index += size
      }
      continue
    }

    if (char === '<' && options.allowHtml) {
      const close = findInlineHtmlEnd(value, index, budget)
      if (close !== -1) {
        pushText()
        nodes.push({ type: 'inlineHtml', value: value.slice(index, close + 1) })
        index = close + 1
        continue
      }
    }

    // After extensions, so one registered for `\` can claim backslash syntax (LaTeX `\(…\)`) before it is unescaped.
    if (char === '\\') {
      if (next === '\n') {
        pushText()
        nodes.push({ type: 'break' })
        index += 2
        continue
      }

      if (next && /[!-/:-@\[-`{-~]/.test(next)) {
        text += next
        index += 2
        continue
      }
    }

    // Reset after recursive parsing; exhausted budgets still allow escapes.
    const search = budget.scans > 0 ? marker : literalMarker
    search.lastIndex = index + 1
    const end = search.exec(value)?.index ?? value.length
    text += value.slice(index, end)
    index = end
  }

  pushText()
  budget.depth--
  return nodes
}

interface ParsedFootnoteReference {
  node: InlineNode
  end: number
}

interface ParsedLink {
  label: string
  href: string
  title?: string
  end: number
}

function parseFootnoteReference(value: string, open: number, options: ParseOptions, budget: ScanBudget): ParsedFootnoteReference | undefined {
  const close = findCharacter(value, open + 2, ']', budget)
  if (close === -1) return undefined

  const label = value.slice(open + 2, close)
  const key = normalizeReferenceLabel(label)
  const definition = options.footnotes?.[key]
  if (!definition || !options.footnoteOrder) return undefined

  let number = options.footnoteOrder.indexOf(key) + 1
  if (!number) number = options.footnoteOrder.push(key)

  const referenceIndex = (options.footnoteCounts?.[key] ?? 0) + 1
  if (options.footnoteCounts) options.footnoteCounts[key] = referenceIndex

  return {
    node: {
      type: 'footnoteReference',
      id: definition.id ?? footnoteId(definition.label),
      number,
      ...(referenceIndex > 1 ? { referenceIndex } : {}),
    },
    end: close + 1,
  }
}

function parseLinkish(value: string, open: number, options: ParseOptions, budget: ScanBudget): ParsedLink | undefined {
  const closeBracket = findBalanced(value, open, '[', ']', budget)
  if (closeBracket === -1) return undefined

  const label = value.slice(open + 1, closeBracket)
  let end = closeBracket + 1
  let definition: { href: string; title?: string } | undefined

  if (value[end] === '(') {
    const closeParen = findBalanced(value, end, '(', ')', budget)
    if (closeParen === -1) return undefined

    definition = parseDestination(value.slice(end + 1, closeParen).trim())
    end = closeParen + 1
  } else if (value[end] === '[') {
    const closeReference = findBalanced(value, end, '[', ']', budget)
    if (closeReference === -1) return undefined

    definition = options.references?.[normalizeReferenceLabel(value.slice(end + 1, closeReference) || label)]
    end = closeReference + 1
  } else {
    definition = options.references?.[normalizeReferenceLabel(label)]
  }

  if (definition) {
    return {
      ...definition,
      label,
      end,
    }
  }

  return undefined
}

function findInlineHtmlEnd(value: string, start: number, budget: ScanBudget): number {
  const end = findCharacter(value, start + 1, '>', budget)
  return end !== -1 && isInlineHtml(value.slice(start, end + 1)) ? end : -1
}

function isInlineHtml(value: string): boolean {
  return /^<(?:!--(?:[\s\S]*--|-?)|\?[\s\S]*\?|![A-Z][\s\S]*|!\[CDATA\[[\s\S]*\]\]|\/[A-Za-z][\w:-]*\s*|[A-Za-z][\w:-]*(?:\s+[A-Za-z_:][\w:.-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?)>$/.test(value)
}

function findBalanced(value: string, openIndex: number, open: string, close: string, budget: ScanBudget): number {
  // Reject missing closers with a native search, charging the same shared budget.
  if (findCharacter(value, openIndex + 1, close, budget) === -1) return -1
  let depth = 0
  for (let index = openIndex; index < value.length; index++) {
    if (--budget.scans < 0) return -1
    if (value[index] === '\\') {
      index++
      continue
    }
    if (value[index] === open) depth++
    if (value[index] === close) {
      depth--
      if (depth === 0) return index
    }
  }
  return -1
}

function countRun(value: string, index: number, char: string, budget?: ScanBudget): number {
  let count = 0
  while (value[index + count] === char) {
    if (budget && --budget.scans < 0) break
    count++
  }
  return count
}

function findClosingRun(value: string, start: number, count: number, budget: ScanBudget, probe = budget): number {
  let index = start
  while ((index = findCharacter(value, index, '`', probe)) !== -1) {
    const size = countRun(value, index, '`', probe)
    if (probe.scans < 0) return -1
    if (size === count) return index
    index += size
    probe = budget
  }
  return -1
}

type CodeSpanLookahead = ParseOptions & ScanBudget & { ticks: ScanBudget }

type InlineRange = [start: number, end: number, outer: InlineRange | undefined, link: boolean, image: boolean | undefined]

// Ranges open at the closer the last recursive findDelimiter call returned.
let closerRange: InlineRange | undefined

function findDelimiter(
  value: string,
  start: number,
  char: string,
  length: number,
  budget: InlineParseBudget,
  codeSpans: CodeSpanLookahead | undefined,
  range?: InlineRange,
): number {
  if (char === '~') {
    if (length === 1 && /[\s\d]/.test(value[start]!)) return -1
  } else if (char === '*' && (/\s/.test(value[start]!)
    // An opener after a letter or digit cannot precede a code span.
    || (codeSpans && value[start] === '`' && !canUseUnderscore('`', value[start - length - 1])))) return -1
  // Scan the label for an emphasis closer, including when a nested link would
  // reject the outer link. A backtick in the suffix is not a code-span opener.
  for (let index = start; index < value.length; index++) {
    if (--budget.scans < 0) return -1
    const marker = value[index]
    if (marker === '\\') {
      index++
      continue
    }
    if (codeSpans && codeSpans.scans > 0) {
      // A recursive delimiter match can step past several nested ranges at once.
      while (range && index > range[1]) range = range[2]
      const limit = range?.[0] ?? value.length
      if (index < limit) {
        if (marker === '`') {
          const count = countRun(value, index, '`', budget)
          const ticks = codeSpans.ticks
          const close = findClosingRun(value, index + count, count, ticks, ticks.scans > 0 ? ticks : budget)
          index = (close !== -1 && close < limit ? close : index) + count - 1
          continue
        }
        let start = index
        let end = -1
        let nestedLink = false
        if (marker === '<' && codeSpans.allowHtml && !range?.[4]) {
          end = findInlineHtmlEnd(value, index, codeSpans)
        } else if (marker === '[' || (marker === '!' && value[index + 1] === '[')) {
          const image = marker === '!'
          const bracket = index + Number(image)
          // Image labels parse without footnotes, like the main parser.
          const link = (!(image || range?.[4]) && codeSpans.footnoteOrder && value[bracket + 1] === '^'
            && parseFootnoteReference(value, bracket, { ...codeSpans, footnoteOrder: [], footnoteCounts: {} }, codeSpans))
            || parseLinkish(value, bracket, codeSpans, codeSpans)
          if (link) {
            index = bracket
            nestedLink = !image
            if ('label' in link) start = bracket + link.label.length + 2
            end = link.end - 1
          }
        }
        if (end !== -1 && end < limit) {
          // A nested link or footnote rejects the parent link, exposing its suffix.
          if (nestedLink && range?.[3]) range = range[2]
          range = [start, end, range, nestedLink && start !== index, marker === '!' || range?.[4]]
        }
      }
    }
    if (marker !== char) continue
    const size = countRun(value, index, char, budget)
    if (size < length) continue
    const before = value[index - 1]!
    const after = value[index + length]
    if (char === '~') {
      if (before === '~' || after === '~') {
        index += size - 1
        continue
      }
      if (length === 1 && /\s/.test(before)) return -1
    } else {
      if (size > 1 && length === 1) {
        const close = findDelimiter(value, index + size, char, size, budget, codeSpans, range)
        if (close > index + size) {
          index = close + size - 1
          range = closerRange
          continue
        }
      }
      // After punctuation, a closer obeys the rule of 3. After a code span it
      // must also be right-flanking, so it cannot be followed by a letter or digit.
      // The rule of 3 uses the whole run, including what a recursive match consumed.
      let from = index
      while (value[from - 1] === char) from--
      const outside = value[from - 1]
      // An escaped asterisk just before the run is literal, not a delimiter.
      let escape = from
      while (value[--escape] === '\\') {}
      if (char === '*' && (size < 4 || length === 1) && (/\s/.test(before) || (codeSpans && (from - escape) % 2
        && canUseUnderscore(value[index + size], outside)
        && (canUseUnderscore(outside, value[index + size]) ? length % 3 + (size + index - from) % 3 == 3 : outside === '`')))) {
        index += size - 1
        continue
      }
      if (char === '_' && !canUseUnderscore(before, after)) continue
    }
    closerRange = range
    return index
  }
  return -1
}

function findCharacter(value: string, start: number, character: string, budget: ScanBudget): number {
  if (budget.scans <= 0) return -1
  const index = value.indexOf(character, start)
  budget.scans -= (index < 0 ? value.length : index + 1) - start
  return budget.scans < 0 ? -1 : index
}

function canUseUnderscore(inside = ' ', outside = ''): boolean {
  return !/\s/.test(inside) && !/[\p{L}\p{N}]/u.test(outside)
}
