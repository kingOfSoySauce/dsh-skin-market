import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  MARKET_MARK_CIRCLE_D,
  MARKET_MARK_PATH,
  MARKET_MARK_SHIRT_D,
  MARKET_MARK_VIEWBOX,
  MarketMark,
} from '../src/client/market-icon.tsx'

const repoRoot = new URL('../', import.meta.url)

type MarketMarkInput = Parameters<typeof MarketMark>[0]

function read(path: string): string {
  return readFileSync(new URL(path, repoRoot), 'utf8')
}

function mark(props: MarketMarkInput = {}): string {
  return renderToStaticMarkup(createElement(MarketMark, props))
}

function tag(markup: string, name: string): string | undefined {
  const start = markup.indexOf('<' + name)
  if (start < 0) return undefined
  const end = markup.indexOf('>', start)
  return end < 0 ? undefined : markup.slice(start, end + 1)
}

function attribute(element: string | undefined, name: string): string | undefined {
  if (element === undefined) return undefined
  const marker = ' ' + name + '="'
  const start = element.indexOf(marker)
  if (start < 0) return undefined
  const valueStart = start + marker.length
  const end = element.indexOf('"', valueStart)
  return end < 0 ? undefined : element.slice(valueStart, end)
}

function pathData(markup: string): string | undefined {
  return attribute(tag(markup, 'path'), 'd')
}

/** Every literal paint value used by fill=/stroke= attributes, in markup or source. */
function colorLiterals(markup: string): string[] {
  const values: string[] = []
  for (const at of ['fill=', 'stroke=']) {
    let index = markup.indexOf(at)
    while (index >= 0) {
      const end = markup.indexOf('"', index + at.length + 1)
      if (end < 0) break
      values.push(markup.slice(index + at.length + 1, end))
      index = markup.indexOf(at, end + 1)
    }
  }
  return values
}

describe('MarketMark', () => {
  it('renders the circular site-tab mark as a decorative inline SVG', () => {
    const markup = mark()
    const root = tag(markup, 'svg')
    expect(root).toBeDefined()
    expect(attribute(root, 'viewBox')).toBe(MARKET_MARK_VIEWBOX)
    expect(MARKET_MARK_VIEWBOX).toBe('0 0 256 256')
    expect(attribute(root, 'width')).toBe('16')
    expect(attribute(root, 'height')).toBe('16')
    expect(attribute(root, 'aria-hidden')).toBe('true')
    expect(attribute(root, 'data-tone')).toBe('duotone')
    expect(attribute(root, 'data-active')).toBeUndefined()
    expect(pathData(markup)).toBe(MARKET_MARK_PATH)
    expect(attribute(tag(markup, 'path'), 'fill')).toBe('currentColor')
    expect(attribute(tag(markup, 'path'), 'fill-rule')).toBe('evenodd')
  })

  it('takes its size and active state from the host props', () => {
    expect(attribute(tag(mark({ size: 24 }), 'svg'), 'width')).toBe('24')
    expect(attribute(tag(mark({ size: 24 }), 'svg'), 'height')).toBe('24')
    expect(attribute(tag(mark({ active: true }), 'svg'), 'data-active')).toBe('true')
    expect(attribute(tag(mark({ active: false }), 'svg'), 'data-active')).toBe('false')
  })

  it('closes the content gap without letting the glyph touch the rim', () => {
    const numbers = MARKET_MARK_SHIRT_D.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
    const xs = numbers.filter((_, index) => index % 2 === 0)
    const ys = numbers.filter((_, index) => index % 2 === 1)
    const width = Math.max(...xs) - Math.min(...xs)
    const height = Math.max(...ys) - Math.min(...ys)
    // Small, conservative tightening from the original 59% width; not a new mark.
    expect(width / 256).toBeGreaterThan(0.66)
    expect(width / 256).toBeLessThan(0.72)
    expect(height / 256).toBeGreaterThan(0.54)
    expect(height / 256).toBeLessThan(0.61)
    expect((256 - width) / 2).toBeGreaterThan(35)
    // The disc must stay continuous: every knockout vertex keeps a rim margin.
    let clearance = Infinity
    for (let index = 0; index < numbers.length; index += 2) {
      const radius = Math.hypot(numbers[index] - 128, numbers[index + 1] - 128)
      clearance = Math.min(clearance, 128 - radius)
    }
    expect(clearance).toBeGreaterThan(24)
  })

  it('shares its geometry with the public tab icon and the plugin asset', () => {
    const faviconPath = pathData(read('site/public/favicon.svg'))
    const assetPath = pathData(read('assets/icon.svg'))
    expect(faviconPath).toBeDefined()
    expect(MARKET_MARK_PATH).toBe(faviconPath)
    expect(MARKET_MARK_PATH).toBe(assetPath)
    // The site header renders the same mark, so the page and its tab icon cannot drift.
    expect(read('site/main.tsx')).toContain('className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.svg`}')
    expect(read('src/preview/main.tsx')).toContain('<MarketMark size={16} active />')
    expect(MARKET_MARK_PATH).toBe(MARKET_MARK_CIRCLE_D + ' ' + MARKET_MARK_SHIRT_D)
    // Full circle centred at 128,128 then the t-shirt silhouette.
    expect(MARKET_MARK_CIRCLE_D.startsWith('M128 0 A128 128 0 1 0')).toBe(true)
    expect(MARKET_MARK_CIRCLE_D).toBe('M128 0 A128 128 0 1 0 128 256 A128 128 0 1 0 128 0 Z')
    expect(MARKET_MARK_SHIRT_D.startsWith('M 205.96 68.46')).toBe(true)
  })

  it('paints with currentColor only, so the settings text color supplies light and dark', () => {
    for (const tone of ['duotone', 'mono'] as const) {
      const literals = colorLiterals(mark({ tone }))
      expect(literals.length).toBeGreaterThan(0)
      expect(literals.every(value => value === 'currentColor' || value === 'none')).toBe(true)
      expect(literals).toContain('currentColor')
    }
    const source = read('src/client/market-icon.tsx')
    const literals = colorLiterals(source)
    expect(literals.length).toBeGreaterThan(0)
    expect(literals.every(value => value === 'currentColor' || value === 'none')).toBe(true)
    expect(source).not.toContain('#')
    expect(source).not.toContain('rgb(')
    expect(source).not.toContain('hsl(')
  })

  it('offers a single-ink mono variant with a circular boundary and the t-shirt glyph', () => {
    const markup = mark({ tone: 'mono' })
    expect(attribute(tag(markup, 'svg'), 'data-tone')).toBe('mono')
    const circle = tag(markup, 'circle')
    expect(circle).toBeDefined()
    expect(attribute(circle, 'stroke')).toBe('currentColor')
    expect(attribute(circle, 'fill')).toBe('none')
    expect(pathData(markup)).toBe(MARKET_MARK_SHIRT_D)
    expect(markup).not.toContain(MARKET_MARK_CIRCLE_D)
  })

  it('registers the settings nav icon slot next to the paired section', () => {
    const index = read('src/client/index.ts')
    const sectionStart = index.indexOf("ctx.slots.inject('settings.section',")
    const iconStart = index.indexOf("ctx.slots.inject('settings.section.icon'")
    const pluginsStart = index.indexOf("ctx.slots.inject('plugins.bundle.config'", iconStart)
    expect(sectionStart).toBeGreaterThan(-1)
    expect(iconStart).toBeGreaterThan(sectionStart)
    expect(pluginsStart).toBeGreaterThan(iconStart)
    const section = index.slice(sectionStart, iconStart)
    const icon = index.slice(iconStart, pluginsStart)
    // The icon registration must reuse the section id and order so the host pairs them.
    expect(section).toContain("id: 'skin-market'")
    expect(section).toContain('order: 45')
    expect(icon).toContain("name: 'settings.section.icon'")
    expect(icon).toContain("id: 'skin-market'")
    expect(icon).toContain('order: 45')
    expect(icon).toContain('h(MarketMark, props)')
    expect(index).toContain("import { MarketMark")
  })
})
