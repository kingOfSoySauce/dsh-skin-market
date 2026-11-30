import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('../', import.meta.url)
const pluginCss = readFileSync(new URL('src/client/SkinMarket.module.css', root), 'utf8')
const siteCss = readFileSync(new URL('site/site.css', root), 'utf8')
const pluginSection = readFileSync(new URL('src/client/SkinMarketSection.tsx', root), 'utf8')

/** Caption scale the public site uses for a card's star count. */
const siteCardStatsScale = {
  'font-size': '11px',
  'line-height': '18px',
  'font-weight': '400',
  gap: '4px',
} as const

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

const pluginFeedMeta = declarationsFor(pluginCss, '.feedMeta')
const siteFeedCardStats = declarationsFor(siteCss, '.feed-card-stats')

describe('market card star meta typography', () => {
  it('uses the public site card stats scale', () => {
    expect(pluginFeedMeta, '.feedMeta declarations').toBeDefined()
    expect(siteFeedCardStats, '.feed-card-stats declarations').toBeDefined()
    for (const [property, value] of Object.entries(siteCardStatsScale)) {
      expect(pluginFeedMeta![property], `.feedMeta ${property}`).toBe(value)
      expect(siteFeedCardStats![property], `.feed-card-stats ${property}`).toBe(value)
    }
  })

  it('maps both star meta colors to their design-token caption color', () => {
    expect(pluginFeedMeta!['color'], '.feedMeta color').toBe('var(--dsw-alias-label-caption)')
    expect(siteFeedCardStats!['color'], '.feed-card-stats color').toBe('var(--caption)')
  })

  it('keeps tabular numerals and a rigid star glyph so star counts do not shift the title row', () => {
    expect(pluginFeedMeta!['font-variant-numeric'], '.feedMeta font-variant-numeric').toBe('tabular-nums')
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
