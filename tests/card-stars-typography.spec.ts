import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('../', import.meta.url)
const pluginCss = readFileSync(new URL('src/client/SkinMarket.module.css', root), 'utf8')
const pluginSection = readFileSync(new URL('src/client/SkinMarketSection.tsx', root), 'utf8')

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Parse the declarations of the first standalone rule for `selector`.
 * Comments are stripped first so a commented-out value can never satisfy the contract.
 */
function declarationsFor(css: string, selector: string): Record<string, string> | undefined {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const opening = new RegExp(`(?:^|[\\s,{}])${escapeRegExp(selector)}(?![\\w-])\\s*\\{`).exec(source)
  if (!opening) return undefined
  const start = opening.index + opening[0].lastIndexOf('{')
  let depth = 0
  let end = -1
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    else if (source[index] === '}') {
      depth -= 1
      if (depth === 0) { end = index; break }
    }
  }
  if (end === -1) return undefined
  const declarations: Record<string, string> = {}
  for (const chunk of source.slice(start + 1, end).split(';')) {
    const colon = chunk.indexOf(':')
    if (colon === -1) continue
    const property = chunk.slice(0, colon).trim().toLowerCase()
    if (property) declarations[property] = chunk.slice(colon + 1).trim()
  }
  return declarations
}

const feedMeta = declarationsFor(pluginCss, '.feedMeta')

describe('market card star meta typography', () => {
  it('uses the host official secondary metadata scale instead of the muted site caption', () => {
    expect(feedMeta, '.feedMeta declarations').toBeDefined()
    expect(feedMeta!['color']).toBe('var(--dsw-alias-label-secondary)')
    expect(feedMeta!['color']).not.toBe('var(--dsw-alias-label-caption)')
    expect(feedMeta!['font-size']).toBe('var(--dsw-font-xxs-12-font-size)')
    expect(feedMeta!['line-height']).toBe('var(--dsw-font-xxs-12-line-height)')
    expect(feedMeta!['font-weight']).toBe('400')
  })

  it('keeps the caption row compact and numerically stable', () => {
    expect(feedMeta!['gap']).toBe('4px')
    expect(feedMeta!['font-variant-numeric']).toBe('tabular-nums')
    expect(feedMeta!['white-space']).toBe('nowrap')
    expect(declarationsFor(pluginCss, '.feedMeta svg')?.['flex'], '.feedMeta svg flex').toBe('none')
  })

  it('keeps the site-parity 12px star glyph in the plugin market card title row', () => {
    const marker = pluginSection.indexOf('css.feedMeta')
    expect(marker, 'css.feedMeta usage in SkinMarketSection.tsx').toBeGreaterThan(-1)
    const closing = pluginSection.indexOf('</span>', marker)
    expect(closing, 'closing span for the feed meta').toBeGreaterThan(marker)
    expect(pluginSection.slice(marker, closing)).toMatch(/<StarIcon\s+size=\{12\}/)
  })
})
