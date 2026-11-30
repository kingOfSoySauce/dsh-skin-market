import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('../', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
  icon?: string
  exports?: Record<string, string>
  files?: string[]
}

/** site/public/favicon.svg is the canonical market mark; the plugin icon must not diverge from it. */
const favicon = readFileSync(new URL('site/public/favicon.svg', root), 'utf8')

function tag(markup: string, name: string): string | undefined {
  return new RegExp(`<${name}\\b[^>]*>`).exec(markup)?.[0]
}

function attribute(element: string | undefined, name: string): string | undefined {
  return element === undefined ? undefined : new RegExp(`\\b${name}="([^"]*)"`).exec(element)?.[1]
}

function pathData(svg: string): string | undefined {
  return attribute(tag(svg, 'path'), 'd')
}

function hexFills(svg: string): string[] {
  return [...svg.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{3,8})"/g)].map(match => match[1]!.toUpperCase())
}

function darkModeFill(svg: string): string | undefined {
  return /@media\s*\(prefers-color-scheme:\s*dark\)[^{]*\{[^}]*?fill:\s*(#[0-9A-Fa-f]{3,8})/i.exec(svg)?.[1]?.toUpperCase()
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
    const iconPath = pathData(icon)
    expect(iconPath).toBeDefined()
    expect(iconPath).toBe(pathData(favicon))
    // Circular outer boundary with the favicon t-shirt silhouette knocked out.
    expect(iconPath).toMatch(/^M128 0 A128 128 0 1 0 128 256 A128 128 0 1 0 128 0 Z M/)
    expect(tag(icon, 'rect')).toBeUndefined()
    expect(attribute(tag(icon, 'path'), 'fill-rule')).toBe('evenodd')
    expect(attribute(tag(icon, 'path'), 'fill')).toBe(attribute(tag(favicon, 'path'), 'fill'))
    expect(hexFills(icon)).toEqual(hexFills(favicon))
    expect(darkModeFill(icon)).toBe(darkModeFill(favicon))
    expect(darkModeFill(icon)).toBe('#E8EAED')
    expect(attribute(tag(icon, 'svg'), 'viewBox')).toBe('0 0 256 256')
    expect(attribute(tag(icon, 'svg'), 'width')).toBe('256')
  })
})
