// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://kingofsoysauce.github.io/dsh-skin-market/"}
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../site/main.tsx'
import { newGuides } from '../site/picks/new-guides.ts'
import { skin } from './fixtures/client-market.tsx'

// Exercise the real opt-out, deduplication and wire format with a stubbed transport.
vi.mock('../site/guide-analytics.ts', async importOriginal => {
  const { createGuideCounter } = await importOriginal<typeof import('../site/guide-analytics.ts')>()
  return { createGuideCounter: () => createGuideCounter('https://counter.example.workers.dev/count') }
})

const skins = ['alpha', 'beta', 'intro'].map(id => ({
  ...skin, id, name: { zh: id, en: id }, package: id, author: id, repo: 'https://github.com/example/' + id,
  category: id === 'intro' ? 'splash' as const : 'skin' as const,
  review: { installation: 'verified', preview: 'verified', compatibility: 'verified' } as const,
  starsSnapshot: 1, featuredRank: 1,
}))
const send = vi.fn(async (_url: string, _init: RequestInit) => {})
const bodies = () => send.mock.calls.map(([, init]) => init.body)
const get = (selector: string) => document.querySelector<HTMLElement>(selector)!
const click = (selector: string) => fireEvent.click(get(selector))
const escape = () => fireEvent.keyDown(window, { key: 'Escape' })
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const show = (search = '') => {
  window.history.replaceState(null, '', '/dsh-skin-market/' + search)
  render(<App skins={skins} />)
}

function mockVisibility() {
  vi.useFakeTimers()
  const observers = new Set<Observer>()
  class Observer {
    targets = new Set<Element>()
    constructor(readonly notify: IntersectionObserverCallback) { observers.add(this) }
    observe(target: Element) { this.targets.add(target) }
    unobserve(target: Element) { this.targets.delete(target) }
    disconnect() { observers.delete(this) }
  }
  vi.stubGlobal('IntersectionObserver', Observer)
  return (selector: string, ratio = 1) => {
    const target: Element = get(selector)
    expect(target).toBeTruthy()
    const entry = { target, isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry
    act(() => {
      for (const observer of observers) {
        if (observer.targets.has(target)) observer.notify([entry], observer as unknown as IntersectionObserver)
      }
    })
  }
}

beforeAll(() => {
  const prototype = HTMLDialogElement.prototype
  if (typeof prototype.showModal === 'function') return
  prototype.showModal = function () { this.open = true }
  prototype.close = function () { this.open = false }
  return () => {
    Reflect.deleteProperty(prototype, 'showModal')
    Reflect.deleteProperty(prototype, 'close')
  }
})
beforeEach(() => {
  send.mockClear()
  vi.stubGlobal('fetch', send)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  cleanup()
  window.localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('anonymous page views', () => {
  it('waits for first visibility and sends only a fixed body once', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    show('?q=private')
    expect(send).not.toHaveBeenCalled()
    for (const value of [false, true, false]) {
      hidden.mockReturnValue(value)
      fireEvent(document, new Event('visibilitychange'))
    }
    expect(bodies()).toEqual(['page:view'])
    expect(send.mock.calls[0]![1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' })
  })

  it.each(['opt-out', 'doNotTrack', 'globalPrivacyControl'])('respects %s on load', signal => {
    if (signal === 'opt-out') window.localStorage.setItem('dsh-skin-market:guide-analytics-disabled', 'true')
    else vi.stubGlobal('navigator', { [signal]: signal === 'doNotTrack' ? '1' : true })
    show()
    expect(send).not.toHaveBeenCalled()
    window.localStorage.clear()
    fireEvent(document, new Event('visibilitychange'))
    expect(send).not.toHaveBeenCalled()
  })
})

describe('skin source attribution', () => {
  it('keeps recommendation clicks separate from a search and restores the original source on Back', async () => {
    show('?q=alpha')
    click('.skin-grid .feed-card-open')
    click('.recommendations [data-skin-id="beta"] .card-install')
    escape()
    click('.recommendations [data-skin-id="beta"] .feed-card-open')
    expect(screen.getByRole('heading', { name: 'beta' })).toBeTruthy()
    window.history.back()
    await screen.findByRole('heading', { name: 'alpha' })
    click('.skin-head .primary')
    expect(bodies()).toEqual(['page:view', 's:search:view-detail:alpha', 's:related:view-install:beta', 's:related:detail:beta', 's:search:install:alpha'])
  })

  it('counts a shared detail as a page view without a detail click, even when there is a search query', () => {
    show('?skin=alpha&q=beta')
    expect(bodies()).toEqual(['page:view'])
    click('.skin-head .primary')
    expect(bodies()).toEqual(['page:view', 's:direct:install:alpha'])
  })

  it('excludes the marketplace and non-skins from all events', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: '安装皮肤市场' }))
    escape()
    const intro = '.skin-grid [data-skin-id="intro"]'
    expect(get(intro).hasAttribute('data-stats-skin')).toBe(false)
    click(intro + ' .card-install')
    escape()
    click('.skin-grid [data-skin-id="alpha"] .card-install')
    escape()
    click(intro + ' .feed-card-open')
    click('.skin-head .primary')
    expect(bodies()).toEqual(['page:view', 's:home:view-install:alpha'])
  })

  it('requires a continuous second at 50% in the foreground, excluding covered cards', () => {
    const intersect = mockVisibility()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    show()
    const alpha = '.skin-grid [data-skin-id="alpha"]'
    intersect(alpha, 0.49)
    advance(1500)
    intersect(alpha, 0.5)
    advance(999)
    hidden.mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    advance(1500)
    hidden.mockReturnValue(false)
    fireEvent(document, new Event('visibilitychange'))
    intersect(alpha)
    advance(999)
    click('.market-install-button')
    advance(1500)
    expect(bodies()).toEqual(['page:view'])
    escape()
    intersect(alpha, 0.5)
    advance(1400)
    expect(bodies()).toEqual(['page:view', 's:home:view:alpha'])
    intersect('.skin-grid [data-skin-id="beta"]')
    click(alpha + ' .feed-card-open')
    intersect('.recommendations [data-skin-id="beta"]')
    advance(1400)
    expect(bodies()).toEqual(['page:view', 's:home:view:alpha', 's:home:detail:alpha', 's:related:view:beta'])
  })

  it('discards queued views on opt-out and starts a fresh exposure after opting back in', () => {
    const intersect = mockVisibility()
    show()
    const alpha = '.skin-grid [data-skin-id="alpha"]'
    intersect(alpha)
    advance(1000)
    click('.privacy-button')
    const dialog = within(screen.getByRole('dialog', { name: '统计与隐私' }))
    fireEvent.click(dialog.getByRole('switch'))
    fireEvent.click(dialog.getByRole('switch'))
    fireEvent.click(dialog.getByRole('button', { name: '关闭' }))
    advance(1500)
    expect(bodies()).toEqual(['page:view'])
    intersect(alpha)
    advance(1400)
    expect(bodies()).toEqual(['page:view', 's:home:view:alpha'])
  })

  it('cancels a pending batch on another tab’s opt-out and flushes fresh views on page exit', () => {
    const intersect = mockVisibility()
    show('?q=alpha')
    const key = 'dsh-skin-market:guide-analytics-disabled'
    const card = '.skin-grid .feed-card'
    intersect(card)
    advance(1000)
    window.localStorage.setItem(key, 'true')
    fireEvent(window, new StorageEvent('storage', { key, newValue: 'true' }))
    window.localStorage.removeItem(key)
    fireEvent(window, new StorageEvent('storage', { key, newValue: null }))
    advance(500)
    expect(bodies()).toEqual(['page:view'])
    intersect(card)
    advance(1000)
    fireEvent(window, new Event('pagehide'))
    expect(bodies()).toEqual(['page:view', 's:search:view:alpha'])
  })

  it('counts actionable picks and guide rows under their own guide, excluding the directory thumbnails', () => {
    const intersect = mockVisibility()
    const [stars, ink] = ['stars', 'ink'].map(id => newGuides.find(guide => guide.id === id)!)
    const picks = [stars, ink].flatMap(guide => guide.choices.map(([id, , , shot]) => ({
      ...skins[0], id, package: id, screenshots: ['https://example.com/' + shot],
    })))
    window.history.replaceState(null, '', '/dsh-skin-market/?guide=stars')
    render(<App skins={picks} />)
    for (const [id] of stars.choices) intersect(`.guide [data-stats-skin="${id}"]`)
    advance(1400)
    const starsBatch = 's:stars:view:' + stars.choices.map(([id]) => id).sort().join(',')
    expect(bodies()).toEqual(['page:view', starsBatch])
    intersect('.skin-grid .feed-card')
    fireEvent.click(screen.getByRole('button', { name: '全部专题' }))
    const cover = '.guide-cover[data-guide="ink"]'
    intersect(cover)
    intersect(cover + ' [data-skin-id]')
    advance(1400)
    expect(bodies()).toEqual(['page:view', starsBatch, 'ink:view'])
    click(cover)
    const [id] = ink.choices[0]
    const row = `.guide-more [data-skin-id="${id}"]`
    intersect(row)
    advance(1400)
    click(row)
    click('.skin-head .primary')
    expect(bodies()).toEqual(['page:view', starsBatch, 'ink:view', 'ink:open', 's:ink:view:' + id, 's:ink:detail:' + id, 's:ink:install:' + id])
  })
})
