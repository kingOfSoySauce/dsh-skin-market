// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const pluginCss = readFileSync('src/client/SkinMarket.module.css', 'utf8')
const pluginSection = readFileSync('src/client/SkinMarketSection.tsx', 'utf8')

interface StyleRule { selector: string, body: string, ancestors: string[] }

/** Flat CSS rules with their at-rule ancestors; comments are stripped first. */
function styleRules(css: string): StyleRule[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: StyleRule[] = []
  const open: Array<{ selector: string, bodyStart: number }> = []
  let selectorStart = 0
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    if (character === '{') {
      open.push({ selector: source.slice(selectorStart, index).trim(), bodyStart: index + 1 })
      selectorStart = index + 1
    } else if (character === '}') {
      const rule = open.pop()
      if (rule !== undefined) {
        const body = source.slice(rule.bodyStart, index)
        if (!body.includes('{')) rules.push({ selector: rule.selector, body, ancestors: open.map(entry => entry.selector) })
      }
      selectorStart = index + 1
    }
  }
  return rules
}

function declarations(body: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const chunk of body.split(';')) {
    const colon = chunk.indexOf(':')
    if (colon === -1) continue
    const property = chunk.slice(0, colon).trim().toLowerCase()
    if (property !== '') found[property] = chunk.slice(colon + 1).trim()
  }
  return found
}

/** Class/attribute/pseudo-class count of one compound selector. */
function selectorWeight(selector: string): number {
  const withoutAttributes = selector.replace(/\[[^\]]*\]/g, '')
  const classes = (withoutAttributes.match(/\.[A-Za-z_-][\w-]*/g) ?? []).length
  const attributes = (selector.match(/\[[^\]]*\]/g) ?? []).length
  const pseudos = (withoutAttributes.replace(/::[A-Za-z-]+/g, '').match(/(?<!:):[A-Za-z-]+/g) ?? []).length
  return classes + attributes + pseudos
}

/** Properties the host Modal dialog declares on its own single-class rule. */
const HOST_DIALOG_PROPERTIES = ['width', 'height', 'max-width', 'max-height', 'padding', 'background', 'position']

const MARKET_DIALOG_CLASSES = ['browserModal', 'warningModal', 'modalSurface']
const rules = styleRules(pluginCss)
const dialogRules = rules.filter(rule => !rule.selector.includes('::')
  && rule.selector.split(',').some(selector => MARKET_DIALOG_CLASSES.some(name => new RegExp(`\\.${name}(?![\\w-])`).test(selector))))

describe('market dialog sizing contract', () => {
  it('outranks the host Modal class instead of relying on stylesheet order', () => {
    // The host installs primitive styles after this bundle, so a single class
    // ties with the host's own dialog class and loses. The host's documented
    // pattern for owner overrides is a doubled class.
    const contested = dialogRules.filter(rule => HOST_DIALOG_PROPERTIES.some(property => declarations(rule.body)[property] !== undefined))
    expect(contested.length).toBeGreaterThan(0)
    for (const rule of contested) {
      for (const selector of rule.selector.split(',').map(item => item.trim()).filter(item => MARKET_DIALOG_CLASSES.some(name => new RegExp(`\\.${name}(?![\\w-])`).test(item)))) {
        expect(selectorWeight(selector), `${selector} must beat the host dialog's single-class rule`).toBeGreaterThan(1)
      }
    }
  })

  it('keeps the wide desktop size in the module instead of a portal-scoped head rule', () => {
    const wide = rules.find(rule => rule.ancestors.some(ancestor => ancestor.includes('min-width: 960px'))
      && rule.selector.includes('.browserModal')
      && declarations(rule.body)['width'] !== undefined)
    expect(wide, 'wide dialog rule').toBeDefined()
    expect(declarations(wide!.body)['width']).toBe('min(1280px, calc(100vw - 48px))')
    expect(declarations(wide!.body)['height']).toBe('min(860px, calc(100vh - 48px))')
  })

  it('widens only the settings dialog containing the active fill layout', () => {
    const host = document.createElement('div')
    host.innerHTML = `
      <div role="dialog" data-shortcut-modal="settings"><div><section class="root" data-layout="fill"></section></div></div>
      <div role="dialog" class="browserModal"></div>
      <div role="dialog"><section class="root" data-layout="embedded"></section></div>`
    const rule = rules.find(rule => rule.selector.includes(':has(')
      && rule.ancestors.includes('@media (min-width: 768px)')
      && declarations(rule.body)['width'] === 'min(1280px, calc(100vw - 48px))')
    expect(rule, 'settings width must not depend on the skin detail portal').toBeDefined()
    expect([...host.querySelectorAll(rule!.selector)]).toEqual([host.firstElementChild])
    host.querySelector('.root')!.remove()
    expect(host.querySelector(rule!.selector)).toBeNull()
  })

  it('relaxes the plugin page cap only for the mounted market configuration', () => {
    const host = document.createElement('div')
    host.innerHTML = `<div data-plugin-body>
      <div data-plugin-detail="dsh-skin-market"><section class="root" data-layout="embedded"></section></div>
      <div data-plugin-detail="other"></div>
    </div>`
    const rule = rules.find(rule => rule.selector.includes('[data-plugin-detail')
      && declarations(rule.body)['max-width'] === '1280px')
    expect(rule).toBeDefined()
    expect([...host.querySelectorAll(rule!.selector)]).toEqual([host.querySelector('[data-plugin-detail]')])
    host.querySelector('[data-plugin-detail="other"]')!.append(host.querySelector('.root')!)
    expect(host.querySelector(rule!.selector)).toBeNull()
  })

  it('does not inject a second sizing stylesheet at runtime', () => {
    expect(pluginSection).not.toContain(':has([data-dsh-skin-market])')
    expect(pluginSection).not.toContain('dshSkinMarketWide')
  })
})
