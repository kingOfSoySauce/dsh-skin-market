import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  MARKET_MARK_RING,
  MARKET_MARK_SHIRT_PATH,
  MARKET_MARK_SHIRT_TRANSFORM,
} from '../src/client/market-icon.tsx'

const root = new URL('../', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
  icon?: string
  exports?: Record<string, string>
  files?: string[]
}

/** site/public/favicon.svg is the canonical market mark; the plugin icon must not diverge from it. */
const favicon = readFileSync(new URL('site/public/favicon.svg', root), 'utf8')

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

describe('plugin page metadata', () => {
  it('exports localized display text for the host plugin page', () => {
    for (const language of ['en', 'zh']) {
      const { meta } = JSON.parse(readFileSync(new URL(`locale/${language}.json`, root), 'utf8')) as {
        meta?: { title?: string; description?: string }
      }
      expect(meta?.title?.trim()).not.toBe('')
      expect(meta?.description?.trim()).not.toBe('')
    }
    expect(manifest.exports?.['./locale/*.json']).toBe('./locale/*.json')
    expect(manifest.files).toContain('locale')
  })

  it('ships a theme-aware SVG icon inside the host size limit', () => {
    expect(manifest.icon).toBe('assets/icon.svg')
    const icon = new URL(manifest.icon ?? '', root)
    expect(statSync(icon).size).toBeLessThan(256 * 1024)
    expect(readFileSync(icon, 'utf8')).toContain('prefers-color-scheme: dark')
  })

  it('uses the circular site-tab mark for the plugin icon', () => {
    const icon = readFileSync(new URL(manifest.icon ?? '', root), 'utf8')
    expect(icon).toBe(favicon)
    expect(tag(icon, 'rect')).toBeUndefined()
    const ring = tag(icon, 'circle')
    expect(attribute(ring, 'r')).toBe(String(MARKET_MARK_RING.radius))
    expect(attribute(ring, 'fill')).toBe('none')
    expect(attribute(ring, 'stroke')).toBe('#5F6368')
    expect(attribute(ring, 'stroke-width')).toBe(String(MARKET_MARK_RING.strokeWidth))
    expect(attribute(ring, 'opacity')).toBe(String(MARKET_MARK_RING.duotoneOpacity))
    const shirt = tag(icon, 'path')
    expect(attribute(shirt, 'd')).toBe(MARKET_MARK_SHIRT_PATH)
    expect(attribute(shirt, 'transform')).toBe(MARKET_MARK_SHIRT_TRANSFORM)
    expect(attribute(shirt, 'fill')).toBe('#5F6368')
    // The dark-scheme variant must recolour both strokes of the mark.
    expect(icon).toMatch(/@media\s*\(prefers-color-scheme:\s*dark\)/)
    expect(icon).toContain('stroke:#E8EAED')
    expect(icon).toContain('fill:#E8EAED')
    expect(attribute(tag(icon, 'svg'), 'viewBox')).toBe('0 0 256 256')
    expect(attribute(tag(icon, 'svg'), 'width')).toBe('256')
  })
})
