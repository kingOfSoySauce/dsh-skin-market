import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  MARKET_MARK_RING,
  MARKET_MARK_SHIRT_PATH,
  MARKET_MARK_SHIRT_TRANSFORM,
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

function ringOf(markup: string): string | undefined {
  return tag(markup, 'circle')
}

function shirtOf(markup: string): string | undefined {
  return tag(markup, 'path')
}

describe('MarketMark', () => {
  it('renders the circular ring and clean t-shirt glyph as a decorative inline SVG', () => {
    const markup = mark()
    const root = tag(markup, 'svg')
    const ring = ringOf(markup)
    const shirt = shirtOf(markup)
    expect(root).toBeDefined()
    expect(attribute(root, 'viewBox')).toBe(MARKET_MARK_VIEWBOX)
    expect(attribute(root, 'width')).toBe('16')
    expect(attribute(root, 'height')).toBe('16')
    expect(attribute(root, 'aria-hidden')).toBe('true')
    expect(attribute(root, 'data-tone')).toBe('duotone')
    expect(attribute(root, 'data-active')).toBeUndefined()
    expect(attribute(ring, 'cx')).toBe(String(MARKET_MARK_RING.cx))
    expect(attribute(ring, 'cy')).toBe(String(MARKET_MARK_RING.cy))
    expect(attribute(ring, 'r')).toBe(String(MARKET_MARK_RING.radius))
    expect(attribute(ring, 'fill')).toBe('none')
    expect(attribute(ring, 'stroke')).toBe('currentColor')
    expect(attribute(ring, 'stroke-width')).toBe(String(MARKET_MARK_RING.strokeWidth))
    expect(attribute(ring, 'opacity')).toBe(String(MARKET_MARK_RING.duotoneOpacity))
    expect(attribute(shirt, 'd')).toBe(MARKET_MARK_SHIRT_PATH)
    expect(attribute(shirt, 'transform')).toBe(MARKET_MARK_SHIRT_TRANSFORM)
    expect(attribute(shirt, 'fill')).toBe('currentColor')
  })

  it('takes its size and active state from the host props', () => {
    expect(attribute(tag(mark({ size: 24 }), 'svg'), 'width')).toBe('24')
    expect(attribute(tag(mark({ size: 24 }), 'svg'), 'height')).toBe('24')
    expect(attribute(tag(mark({ active: true }), 'svg'), 'data-active')).toBe('true')
    expect(attribute(tag(mark({ active: false }), 'svg'), 'data-active')).toBe('false')
  })

  it('keeps the ring and glyph in one ink while the duotone ring stays lighter', () => {
    expect(attribute(ringOf(mark({ tone: 'mono' })), 'opacity')).toBe('1')
    expect(attribute(ringOf(mark({ tone: 'duotone' })), 'opacity')).toBe(String(MARKET_MARK_RING.duotoneOpacity))
    expect(MARKET_MARK_RING.duotoneOpacity).toBeLessThan(1)
  })

  it('shares its exact geometry with the plugin asset and the public tab icon', () => {
    const asset = read('assets/icon.svg')
    const favicon = read('site/public/favicon.svg')
    expect(asset).toBe(favicon)
    expect(ringOf(asset)).toBeDefined()
    expect(attribute(ringOf(asset), 'r')).toBe(String(MARKET_MARK_RING.radius))
    expect(attribute(ringOf(asset), 'stroke-width')).toBe(String(MARKET_MARK_RING.strokeWidth))
    expect(attribute(ringOf(asset), 'opacity')).toBe(String(MARKET_MARK_RING.duotoneOpacity))
    expect(attribute(shirtOf(asset), 'd')).toBe(MARKET_MARK_SHIRT_PATH)
    expect(attribute(shirtOf(asset), 'transform')).toBe(MARKET_MARK_SHIRT_TRANSFORM)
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
    expect(section).toContain("id: 'skin-market'")
    expect(section).toContain('order: 45')
    expect(icon).toContain("name: 'settings.section.icon'")
    expect(icon).toContain("id: 'skin-market'")
    expect(icon).toContain('order: 45')
    expect(icon).toContain('h(MarketMark, props)')
    expect(index).toContain('import { MarketMark')
  })
})
