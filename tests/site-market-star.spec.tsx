// @vitest-environment jsdom
import React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MarketStar } from '../site/MarketStar.tsx'
import { SitePreferencesProvider } from '../site/preferences.tsx'

const key = 'dsh-skin-market:star-invitation-shown'
const cards = Array.from({ length: 40 }, (_, i) => ({ id: `skin-${i}` }))
const advance = (ms = 1000) => act(() => { vi.advanceTimersByTime(ms) })
const invitation = () => screen.queryByRole('link', { name: /Star/ })

function browse(language: 'zh' | 'en' = 'zh') {
  const page = (detailId?: string, blocked = false) => <SitePreferencesProvider initialLanguage={language}>
    <button>Outside</button>
    <MarketStar cards={cards} blocked={blocked} detailId={detailId} />
  </SitePreferencesProvider>
  const view = render(page())
  return {
    visit(...ids: string[]) { for (const id of ids) view.rerender(page(id, true)) },
    list(blocked = false) { view.rerender(page(undefined, blocked)) },
    unmount: view.unmount,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  window.localStorage.clear()
})

describe('one-time market Star invitation', () => {
  it('waits for three distinct details and a quiet list, leaves focus alone and persists only the impression', () => {
    const view = browse()
    const outside = screen.getByRole('button', { name: 'Outside' })
    outside.focus()
    view.visit('a', 'b', 'a')
    view.list()
    advance()
    expect(invitation()).toBeNull()
    view.visit('c')
    advance()
    view.list(true)
    advance()
    expect(localStorage.length).toBe(0)
    view.list()
    advance(800)
    fireEvent.scroll(window)
    advance(250)
    expect(invitation()).toBeNull()
    advance()
    expect(screen.getByText('喜欢皮肤市场？')).toBeTruthy()
    expect(screen.getByRole('link', { name: '去 GitHub 点个 Star' })).toBeTruthy()
    expect(document.activeElement).toBe(outside)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(localStorage.length).toBe(1)
    expect(localStorage.getItem(key)).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '关闭 Star 邀请' }))
    expect(invitation()).toBeNull()
    view.unmount()
    const again = browse()
    again.visit('a', 'b', 'c')
    again.list()
    advance()
    expect(invitation()).toBeNull()
  })

  it('counts distinct, at least half-visible feed cards across batches and ignores duplicated and blocked observations', () => {
    const observed = new Set<Element>()
    let report!: (targets: Element[], ratio: number) => void
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void, options: IntersectionObserverInit) {
        expect(options.threshold).toBe(0.5)
        report = (targets, ratio) => act(() => callback(targets.map(target => ({ target, isIntersecting: true, intersectionRatio: ratio }))))
      }
      observe(el: Element) { observed.add(el) }
      unobserve(el: Element) { observed.delete(el) }
      disconnect() { observed.clear() }
    })
    const page = (count: number, blocked = false) => <>
      <div className="skin-grid">{cards.slice(0, count).map(card => <article key={card.id} className="feed-card" data-skin-id={card.id} />)}</div>
      <article className="feed-card" data-skin-id="recommended" />
      <MarketStar cards={cards.slice(0, count)} blocked={blocked} />
    </>
    const { rerender } = render(page(24))
    expect(observed.size).toBe(24)
    const first = [...observed]
    report(first, 0.5)
    report(first, 1)
    rerender(page(40))
    expect(observed.size).toBe(16)
    const second = [...observed]
    report(second, 0.49)
    report(second.slice(0, 5), 1)
    advance()
    expect(invitation()).toBeNull()
    rerender(page(40, true))
    expect(observed.size).toBe(0)
    report(second, 1)
    rerender(page(40))
    advance()
    expect(invitation()).toBeNull()
    report([...observed].slice(0, 1), 0.5)
    advance()
    expect(invitation()).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(invitation()).toBeNull()
  })

  it('suspends a pending invitation in a hidden tab or while another dialog is open', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get')
    const view = browse()
    view.visit('a', 'b', 'c')
    view.list()
    advance(400)
    hidden.mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    advance()
    expect(localStorage.length).toBe(0)
    hidden.mockReturnValue(false)
    fireEvent(document, new Event('visibilitychange'))
    advance(400)
    view.list(true)
    advance()
    expect(localStorage.length).toBe(0)
    view.list()
    advance()
    expect(invitation()).toBeTruthy()
    view.visit('d')
    expect(invitation()).toBeNull()
    view.list()
    advance()
    expect(invitation()).toBeNull()
  })

  it('opens only the repository through the English link and dismisses without making a request', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const view = browse('en')
    view.visit('a', 'b', 'c')
    view.list()
    advance()
    const link = screen.getByRole('link', { name: 'Star on GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/kingOfSoySauce/dsh-skin-market')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')?.split(' ')).toEqual(expect.arrayContaining(['noopener', 'noreferrer']))
    expect(fireEvent.click(link)).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
    expect(invitation()).toBeNull()
  })

  it.each(['getItem', 'setItem'] as const)('skips the invitation if storage.%s is unavailable', method => {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error('disabled') })
    const view = browse()
    view.visit('a', 'b', 'c')
    view.list()
    advance()
    expect(invitation()).toBeNull()
  })

  it('skips a silent storage failure', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {})
    const view = browse()
    view.visit('a', 'b', 'c')
    view.list()
    advance()
    expect(invitation()).toBeNull()
  })

  it('stops tracking when another tab records an impression', () => {
    const view = browse()
    view.visit('a', 'b')
    fireEvent(window, new StorageEvent('storage', { key, newValue: 'true' }))
    view.visit('c')
    view.list()
    advance()
    expect(invitation()).toBeNull()
  })

  it('rechecks persistence after the pause when another tab already displayed the invitation', () => {
    const view = browse()
    view.visit('a', 'b', 'c')
    view.list()
    localStorage.setItem(key, 'true')
    const write = vi.spyOn(Storage.prototype, 'setItem')
    advance()
    expect(write).not.toHaveBeenCalled()
    expect(invitation()).toBeNull()
  })
})
