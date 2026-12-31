// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { skinPage } from '../config/site-pages.ts'
import type { SkinEntry } from '../src/types.ts'
import { MARKET_PUBLIC_URL, skinSharePath } from '../site/share.ts'
import { PicksLink } from '../site/picks/PicksLink.tsx'
import { classics as guides } from '../site/picks/classics.ts'
import { newGuides } from '../site/picks/new-guides.ts'
import { homeGuides, resolveGuides, moreSkins, type Guide } from '../site/picks/guides.ts'
import { SitePreferencesProvider } from '../site/preferences.tsx'
import type { CatalogSkin } from '../src/client/types.ts'
import { skin } from './fixtures/client-market.tsx'

const entry = {
  ...skin, category: 'skin', modes: ['dark'], featuredRank: 0, starsSnapshot: 0,
  description: 'Original text', screenshots: [],
  marketScreenshots: [MARKET_PUBLIC_URL + 'skin-screenshots/a__b/home.png'],
} satisfies SkinEntry

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
  window.localStorage.clear()
})

describe('homepage skin guides', () => {
  // jsdom exposes <dialog> without the native modal methods.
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

  // The interaction fixtures below contain only the four original covers.
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-27T12:00:00+08:00'))
  })

  const pick = ([id, , , shot]: Guide['choices'][number]): CatalogSkin => ({
    ...skin, id, package: id, name: { zh: id, en: id },
    screenshots: [`https://example.com/${shot ?? 'preview.png'}`],
  })
  const entries = guides.flatMap(guide => guide.choices.map(pick))
  const complete = [...newGuides, ...guides].flatMap(guide => [...guide.choices, ...guide.reserves].map(pick))
  const extra = (n: number, changes: Partial<CatalogSkin> = {}): CatalogSkin => ({
    ...skin, id: 'glass-' + n, name: { zh: '主题 ' + n, en: 'Theme ' + n }, author: 'author' + n,
    description: '玻璃效果', package: 'extra-' + n, repo: 'https://github.com/team/extra-' + n,
    screenshots: [`https://example.com/${n}.png`], ...changes,
  })

  it('counts a visible cover after one second and cancels pending impressions behind a dialog', () => {
    vi.useFakeTimers()
    const count = vi.fn()
    const counter = { available: true, blocked: false, enabled: () => true, setEnabled: vi.fn(), attach: vi.fn(), skin: vi.fn(), count }
    let intersect: (ratio: number) => void
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private callback: IntersectionObserverCallback) {}
      observe(target: Element) {
        if (target.matches('.guide')) {
          intersect = ratio => this.callback([{ target, isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
        }
      }
      disconnect() {}
    })
    window.history.replaceState(null, '', '/?guide=stars')
    const view = (detailOpen: boolean) => <PicksLink skins={complete} detailOpen={detailOpen} counter={counter}
      onOpen={vi.fn()} preview={() => null} />
    const { rerender } = render(view(false))
    act(() => {
      intersect(0.49)
      vi.advanceTimersByTime(1200)
      intersect(0.5)
      vi.advanceTimersByTime(999)
    })
    rerender(view(true))
    act(() => vi.advanceTimersByTime(1500))
    expect(count).not.toHaveBeenCalled()
    rerender(view(false))
    act(() => { intersect(1); vi.advanceTimersByTime(1000) })
    expect(count).toHaveBeenCalledExactlyOnceWith('stars', 'view')
    fireEvent.click(screen.getByRole('button', { name: '查看更多' }))
    expect(count).toHaveBeenLastCalledWith('stars', 'open')
  })

  it('keeps three picks, replacing missing, failed or changed covers without reusing their copy', () => {
    const glass = guides[0]!
    const [first, second, third] = glass.choices.map(pick)
    const [spare, last] = glass.reserves.map(pick)
    const resolve = (stock: CatalogSkin[]) => resolveGuides(stock, new Set())[0]
    for (const changed of [
      [], [{ ...first, screenshots: ['https://example.com/other.png'] }], [{ ...first, category: 'pet' }],
      [{ ...first, health: { scan: { result: 'fail' } } as CatalogSkin['health'] }],
    ]) {
      const available = resolve([...changed, second, third, spare, last])!
      expect(available.entries.map(e => e.skin.id)).toEqual([second.id, third.id, spare.id])
      expect(available.advice).toEqual(glass.fallbackAdvice)
      expect(available.entries[2].caption[0]).toBe(glass.reserves[0][1])
    }
    expect(resolve([third, spare, last])!.entries.map(e => e.skin.id)).toEqual([third.id, spare.id, last.id])
    expect(resolve([third, spare, { ...last, package: spare.package }])).toBeUndefined()
    expect(resolve([third, spare, { ...last, screenshots: [] }])).toBeUndefined()
  })

  it('introduces one scheduled guide at Shanghai midnight every fortnight and holds the last lineup', () => {
    const all = resolveGuides(complete, new Set())
    expect(all).toHaveLength(8)
    const lineup = (date: string) => homeGuides(all, Date.parse(date), null).map(g => g.id)
    const initial = ['glass', 'code', 'retro', 'industrial']
    const rotated = ['comic', 'code', 'retro', 'bubble']
    const second = ['code', 'retro', 'bubble', 'stars']
    const final = ['retro', 'bubble', 'stars', 'ink']
    expect(lineup('2026-12-26T00:00:00+08:00')).toEqual(initial)
    expect(lineup('2026-12-30T15:59:59.999Z')).toEqual(initial)
    expect(lineup('2026-12-30T16:00:00Z')).toEqual(rotated)
    expect(lineup('2027-01-08T15:59:59.999Z')).toEqual(rotated)
    expect(lineup('2027-01-08T16:00:00Z')).toEqual(second)
    expect(lineup('2027-01-22T15:59:59.999Z')).toEqual(second)
    expect(lineup('2027-01-22T16:00:00Z')).toEqual(final)
    expect(lineup('2030-01-01T00:00:00+08:00')).toEqual(final)
  })

  it('never borrows a future or directory-only guide when covers are unavailable', () => {
    const missing = (id: string) => {
      const guide = [...guides, ...newGuides].find(item => item.id === id)!
      return resolveGuides(complete, new Set(guide.choices.map(([skinId]) => skinId)))
    }
    const start = Date.parse('2026-12-26T12:00:00+08:00')
    const january = Date.parse('2027-01-09T12:00:00+08:00')
    expect(homeGuides(missing('glass'), start, null).map(g => g.id)).toEqual(['code', 'retro', 'industrial'])
    expect(homeGuides(missing('stars'), january, null).map(g => g.id)).toEqual(['comic', 'code', 'retro', 'bubble'])
    expect(homeGuides(missing('retro'), january, null).map(g => g.id)).toEqual(['comic', 'code', 'bubble', 'stars'])
  })

  it('allows old and off-schedule links without changing the regular lineup', () => {
    const all = resolveGuides(complete, new Set())
    const at = Date.parse('2027-01-23T00:00:00+08:00')
    const linked = (id: string | null) => homeGuides(all, at, id).map(g => g.id)
    for (const id of ['glass', 'code', 'comic', 'industrial']) {
      expect(linked(id)).toEqual(['retro', 'bubble', 'stars', id])
    }
    expect(linked('unknown')).toEqual(['retro', 'bubble', 'stars', 'ink'])
    expect(linked('stars')).toEqual(linked(null))
  })

  it('keeps the directory accessible when only an unscheduled guide has usable covers', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T01:00:00+08:00'))
    const comic = newGuides.find(g => g.id === 'comic')!
    const skins = comic.choices.map(pick)
    const all = resolveGuides(skins, new Set())
    expect(homeGuides(all, Date.now(), null)).toEqual([])
    const { container } = render(<PicksLink skins={skins} onOpen={vi.fn()} preview={() => null} />)
    expect(container.querySelector('.guide[data-guide]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '全部专题' }))
    const directory = within(screen.getByRole('dialog', { name: '全部专题' }))
    fireEvent.click(directory.getByRole('button', { name: /漫画贴纸/ }))
    expect(new URLSearchParams(window.location.search).get('guide')).toBe('comic')
    const list = within(screen.getByRole('dialog', { name: '漫画贴纸' }))
    expect(list.getAllByRole('listitem')).toHaveLength(3)
    fireEvent.click(list.getByRole('button', { name: '关闭' }))
    expect(container.querySelector('.guide[data-guide]')?.getAttribute('data-guide')).toBe('comic')
  })

  it.each(newGuides)('keeps the curated $id collection on topic and removes promoted reserves', guide => {
    const unavailable = new Set(guide.choices.slice(0, 2).map(([id]) => id))
    const resolved = resolveGuides(complete, unavailable).find(g => g.id === guide.id)!
    expect(resolved.entries.map(e => e.skin.id)).toEqual([guide.choices[2][0], ...guide.reserves.map(([id]) => id)])
    const related = guide.related!.map((id, index) => extra(index, { id }))
    const pool = [...complete, ...related, extra(99, { description: guide.label[0] })]
    expect(moreSkins(pool, resolved, unavailable)).toEqual(related)
  })

  it('replaces a failed preview during a visit without dropping the active guide', () => {
    window.history.replaceState(null, '', '/?guide=stars')
    const [first] = newGuides[0].choices
    render(<PicksLink skins={complete} onOpen={vi.fn()} preview={(item, _, fail) =>
      <img alt={item.id} onError={fail} />} />)
    fireEvent.error(screen.getByAltText(first[0]))
    expect(screen.queryByAltText(first[0])).toBeNull()
    expect(screen.getByAltText(newGuides[0].reserves[0][0])).toBeTruthy()
    expect(screen.getByRole('button', { name: '星空', pressed: true })).toBeTruthy()
  })

  it('browses all guides, pauses autoplay and returns to the collection and the directory', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T01:00:00+08:00'))
    window.history.replaceState(null, '', '/?sort=latest&style=glass#picks')
    const onOpen = vi.fn(), onListChange = vi.fn()
    const view = (detailOpen = false) => <PicksLink skins={complete} onOpen={onOpen} onListChange={onListChange}
      preview={() => null} detailOpen={detailOpen} />
    const { rerender } = render(view())
    const trigger = screen.getByRole('button', { name: '全部专题' })
    const tabs = within(screen.getByRole('group', { name: '选择专题' }))
    expect(tabs.getAllByRole('button')).toHaveLength(4)
    fireEvent.click(trigger)
    const directory = within(screen.getByRole('dialog', { name: '全部专题' }))
    expect(directory.getAllByRole('button', { name: /.+/ })).toHaveLength(9)
    act(() => vi.advanceTimersByTime(14000))
    expect(tabs.getByRole('button', { pressed: true }).textContent).toBe('玻璃与壁纸')
    fireEvent.click(directory.getByRole('button', { name: /聊天气泡/ }))
    expect(window.location.search).toBe('?sort=latest&style=glass&guide=bubble')
    expect(window.location.hash).toBe('#picks')
    const collection = () => within(screen.getByRole('dialog', { name: '聊天气泡' }))
    expect(collection().getAllByRole('listitem')).toHaveLength(5)
    fireEvent.click(collection().getByRole('button', { name: /copyninja123/ }))
    expect(onOpen).toHaveBeenCalledWith('copyninja123.dsh-bubble-skins', 'bubble')
    rerender(view(true))
    expect(screen.queryByRole('dialog')).toBeNull()
    rerender(view())
    fireEvent.click(collection().getByRole('button', { name: '返回全部专题' }))
    expect(document.activeElement?.textContent).toContain('聊天气泡')
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(tabs.getByRole('button', { pressed: true }).textContent).toBe('聊天气泡')
    expect(tabs.getAllByRole('button')).toHaveLength(4)
    expect(onListChange.mock.calls).toEqual([[true], [false]])
  })

  describe('automatic guide rotation', () => {
    const period = 5600
    const advance = (ms = period) => act(() => { vi.advanceTimersByTime(ms) })
    const current = () => document.querySelector<HTMLElement>('.guide[data-guide]')?.dataset.guide
    const view = (items: CatalogSkin[] = entries, detailOpen = false) =>
      <PicksLink skins={items} onOpen={vi.fn()} preview={() => null} detailOpen={detailOpen} />
    const motion = (reduced: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({
      matches: reduced && query.includes('prefers-reduced-motion'),
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    }))

    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-12-27T12:00:00+08:00'))
      motion(false)
    })

    it('rotates every full period without changing the URL and only saves manual choices to it', () => {
      window.history.replaceState(null, '', '/?sort=latest#picks')
      render(view())
      advance(period - 1)
      expect(current()).toBe('glass')
      advance(1)
      expect(current()).toBe('code')
      expect(window.location.search).toBe('?sort=latest')
      fireEvent.click(screen.getByRole('button', { name: '工业风' }))
      expect(current()).toBe('industrial')
      advance()
      expect(current()).toBe('glass')
      expect(window.location.search).toBe('?sort=latest&guide=industrial')
      expect(window.location.hash).toBe('#picks')
    })

    it.each(['hover', 'focus', 'touch', 'detail', 'hidden'])('pauses for %s and restarts a full period afterwards', reason => {
      const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
      const { rerender } = render(view())
      const picks = screen.getByRole('region', { name: '选款指南' })
      const tab = screen.getByRole('button', { name: '玻璃与壁纸' })
      const card = picks.querySelector<HTMLElement>('.guide')!
      const point = { clientX: 120, clientY: 90 }
      const pause = (on: boolean) => {
        switch (reason) {
          case 'hover': return on ? fireEvent.mouseEnter(picks) : fireEvent.mouseLeave(picks)
          case 'focus': return act(() => { if (on) tab.focus(); else tab.blur() })
          case 'touch': return on ? fireEvent.touchStart(card, { touches: [point] })
            : fireEvent.touchEnd(card, { touches: [], changedTouches: [point] })
          case 'detail': return rerender(view(entries, on))
          case 'hidden':
            hidden.mockReturnValue(on)
            fireEvent(document, new Event('visibilitychange'))
        }
      }
      advance(1200)
      pause(true)
      advance()
      expect(current()).toBe('glass')
      pause(false)
      advance(period - 1)
      expect(current()).toBe('glass')
      advance(1)
      expect(current()).toBe('code')
    })

    it('leaves the current guide in place while the full list is open', () => {
      render(view([...entries, extra(1)]))
      fireEvent.mouseEnter(screen.getByRole('region', { name: '选款指南' }))
      fireEvent.click(screen.getByRole('button', { name: '查看更多' }))
      advance(period * 2)
      expect(current()).toBe('glass')
      expect(screen.getByRole('dialog', { name: '玻璃与壁纸' })).toBeTruthy()
      // The native dialog may absorb the pointer exit from the underlying card.
      fireEvent.click(screen.getByRole('button', { name: '关闭' }))
      fireEvent.blur(screen.getByRole('button', { name: '查看更多' }))
      advance()
      expect(current()).toBe('code')
    })

    it('keeps the auto-advanced slide on detail Back and when clearing a search', () => {
      window.history.replaceState(null, '', '/?guide=retro')
      const { rerender } = render(view())
      advance()
      expect(current()).toBe('industrial')
      rerender(view(entries, true))
      fireEvent.popState(window)
      rerender(view())
      expect(current()).toBe('industrial')
      rerender(<PicksLink hidden skins={entries} onOpen={vi.fn()} preview={() => null} />)
      advance()
      expect(current()).toBeUndefined()
      rerender(view())
      expect(current()).toBe('industrial')
      advance()
      expect(current()).toBe('glass')
    })

    it('respects reduced motion and keeps manual navigation available', () => {
      motion(true)
      render(view())
      advance()
      expect(current()).toBe('glass')
      fireEvent.click(screen.getByRole('button', { name: '下一专题：读代码' }))
      advance()
      expect(current()).toBe('code')
    })

    it('stays on the only complete guide', () => {
      const only = guides.find(guide => guide.id === 'retro')!
      render(view(entries.filter(item => only.choices.some(([id]) => id === item.id))))
      advance(period * 2)
      expect(current()).toBe('retro')
      expect(window.location.search).toBe('')
    })

    it('varies the starting guide across visits, skips unavailable guides and honors an explicit link', () => {
      const missing = guides.find(guide => guide.id === 'code')!.choices[0]![0]
      const stock = entries.filter(item => item.id !== missing)
      for (const id of ['glass', 'retro', 'industrial', 'glass']) {
        const visit = render(view(stock))
        expect(current()).toBe(id)
        expect(window.location.search).toBe('')
        visit.unmount()
      }
      window.history.replaceState(null, '', '/?guide=industrial')
      render(view(stock))
      expect(current()).toBe('industrial')
    })

    it('still opens a guide and rotates when storage is blocked', () => {
      const deny = () => { throw new DOMException('Storage blocked', 'SecurityError') }
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(deny)
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(deny)
      render(view())
      expect(current()).toBe('glass')
      advance()
      expect(current()).toBe('code')
    })
  })

  it.each(guides)('opens the $id guide directly from its README link', guide => {
    window.history.replaceState(null, '', '/?guide=' + guide.id)
    render(<PicksLink skins={entries} onOpen={vi.fn()} preview={() => null} />)
    expect(screen.getByRole('button', { name: guide.label[0] }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('heading', { name: guide.title[0] })).toBeTruthy()
    expect(screen.queryByRole('link', { name: '六款对话实图对比' })).toBeNull()
  })

  it('opens the right skin and persists a guide without dropping filters', () => {
    window.history.replaceState(null, '', '/?sort=latest&guide=retro#picks')
    const open = vi.fn()
    render(<PicksLink skins={entries} onOpen={open} preview={() => null} />)
    expect(screen.getByRole('button', { name: '千禧桌面' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '读代码' }))
    expect(window.location.search).toBe('?sort=latest&guide=code')
    expect(window.location.hash).toBe('#picks')
    fireEvent.click(screen.getByRole('button', { name: /formalistblue/ }))
    expect(open).toHaveBeenCalledWith('formalistblue.dsh-everforest', 'code')
  })

  it('cycles through the deck in both directions and opens skins from the foreground guide', () => {
    window.history.replaceState(null, '', '/?sort=latest&style=glass&cat=skin&guide=glass#picks')
    const open = vi.fn()
    const stock = [...entries, extra(1), extra(2, { id: 'industrial-extra', description: '工业风' })]
    const { container } = render(<PicksLink skins={stock} onOpen={open} preview={() => null} />)
    const deck = within(container.querySelector<HTMLElement>('.guide-deck')!)
    const tabs = within(screen.getByRole('group', { name: '选择专题' }))
    const foreground = (id: string) => {
      const guide = guides.find(item => item.id === id)!
      const card = deck.getByRole('heading', { name: guide.title[0] }).closest<HTMLElement>('.guide')!
      expect(card.dataset.guide).toBe(id)
      expect(tabs.getByRole('button', { name: guide.label[0], pressed: true })).toBeTruthy()
      expect(window.location.search).toBe(`?sort=latest&style=glass&cat=skin&guide=${id}`)
      expect(window.location.hash).toBe('#picks')
      for (const [skinId, caption] of guide.choices) {
        expect(within(card).getByText(skinId)).toBeTruthy()
        expect(within(card).getByText(caption)).toBeTruthy()
      }
      return within(card)
    }
    foreground('glass')
    const previous = deck.getByRole('button', { name: '上一专题：工业风' })
    expect(previous.classList.contains('guide-prev')).toBe(true)
    expect(deck.getByRole('button', { name: '下一专题：读代码' }).classList.contains('guide-next')).toBe(true)
    fireEvent.click(previous)
    const industrial = foreground('industrial')
    expect(open).not.toHaveBeenCalled()
    const first = guides.find(guide => guide.id === 'industrial')!.choices[0]![0]
    fireEvent.click(industrial.getByText(first))
    expect(open).toHaveBeenCalledExactlyOnceWith(first, 'industrial')
    fireEvent.click(industrial.getByRole('button', { name: '查看更多' }))
    const panel = within(screen.getByRole('dialog', { name: '工业风' }))
    expect(panel.getByRole('button', { name: /主题 2/ }).dataset.skinId).toBe('industrial-extra')
    expect(panel.queryByText('主题 1')).toBeNull()
    fireEvent.click(panel.getByRole('button', { name: '关闭' }))
    fireEvent.click(deck.getByRole('button', { name: '下一专题：玻璃与壁纸' }))
    foreground('glass')
    fireEvent.click(deck.getByRole('button', { name: '下一专题：读代码' }))
    foreground('code')
  })

  it('moves focus and selection with arrow keys, including across the ends of the guide buttons', () => {
    window.history.replaceState(null, '', '/?sort=stars&guide=retro#picks')
    render(<PicksLink skins={entries} onOpen={vi.fn()} preview={() => null} />)
    const tabs = within(screen.getByRole('group', { name: '选择专题' }))
    const glass = tabs.getByRole('button', { name: '玻璃与壁纸' })
    glass.focus()
    fireEvent.click(glass)
    fireEvent.keyDown(glass, { key: 'ArrowLeft', altKey: true })
    expect(document.activeElement).toBe(glass)
    expect(tabs.getByRole('button', { pressed: true })).toBe(glass)
    for (const [key, id] of [['ArrowLeft', 'industrial'], ['ArrowRight', 'glass'], ['ArrowRight', 'code'], ['ArrowLeft', 'glass']]) {
      fireEvent.keyDown(document.activeElement!, { key })
      const guide = guides.find(item => item.id === id)!
      const selected = tabs.getByRole('button', { pressed: true })
      expect(document.activeElement).toBe(selected)
      expect(selected.textContent).toBe(guide.label[0])
      expect(screen.getByRole('heading', { name: guide.title[0] })).toBeTruthy()
      expect(window.location.search).toBe(`?sort=stars&guide=${id}`)
      expect(window.location.hash).toBe('#picks')
    }
  })

  it('skips guides with missing or failed entries and removes the deck controls for a single guide', () => {
    const missing = guides.find(guide => guide.id === 'code')!.choices[0]![0]
    const failed = guides.find(guide => guide.id === 'retro')!.choices[0]![0]
    const stock = entries.filter(item => item.id !== missing).map(item => item.id !== failed ? item : {
      ...item, health: { scan: { result: 'fail' } } as CatalogSkin['health'],
    })
    const view = (skins: CatalogSkin[]) => <PicksLink skins={skins} onOpen={vi.fn()} preview={() => null} />
    const { rerender, container } = render(view(stock))
    const tabs = within(screen.getByRole('group', { name: '选择专题' }))
    expect(tabs.getAllByRole('button').map(button => button.textContent)).toEqual(['玻璃与壁纸', '工业风'])
    fireEvent.click(screen.getByRole('button', { name: '下一专题：工业风' }))
    expect(tabs.getByRole('button', { pressed: true }).textContent).toBe('工业风')
    fireEvent.click(screen.getByRole('button', { name: '上一专题：玻璃与壁纸' }))
    const glass = tabs.getByRole('button', { name: '玻璃与壁纸' })
    glass.focus()
    fireEvent.keyDown(glass, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(tabs.getByRole('button', { name: '工业风', pressed: true }))
    const only = guides.find(guide => guide.id === 'glass')!
    rerender(view(stock.filter(item => only.choices.some(([id]) => id === item.id))))
    expect(screen.getByRole('heading', { name: only.title[0] })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^(上一|下一)专题/ })).toBeNull()
    expect(container.querySelector('.guide-prev, .guide-next')).toBeNull()
  })

  it('only changes guide for a deliberate horizontal swipe, without opening a preview', () => {
    const onOpen = vi.fn()
    const { container } = render(<PicksLink skins={entries} onOpen={onOpen} preview={() => null} />)
    const deck = container.querySelector<HTMLElement>('.guide-deck')!
    const preview = () => deck.querySelector<HTMLElement>('.guide > button')!
    const current = () => deck.querySelector<HTMLElement>('.guide')!.dataset.guide
    const start = { clientX: 150, clientY: 100 }
    const drag = (dx: number, dy: number, touches = [start]) => {
      fireEvent.pointerDown(preview())
      fireEvent.touchStart(preview(), { touches })
      fireEvent.touchEnd(preview(), { touches: [], changedTouches: [{ clientX: 150 + dx, clientY: 100 + dy }] })
    }
    drag(-20, 0)
    drag(-55, 80)
    drag(-90, 0, [start, start])
    expect(current()).toBe('glass')
    drag(-90, 5)
    expect(current()).toBe('code')
    fireEvent.click(preview(), { detail: 1 })
    expect(onOpen).not.toHaveBeenCalled()
    drag(80, 2)
    expect(current()).toBe('glass')
    fireEvent.pointerDown(preview())
    fireEvent.click(preview(), { detail: 1 })
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(guides[0]!.choices[0]![0], 'glass')
  })

  it('labels the adjacent guides in English and updates both labels on a direct selection', () => {
    render(<SitePreferencesProvider initialLanguage="en"><PicksLink skins={entries} onOpen={vi.fn()} preview={() => null} /></SitePreferencesProvider>)
    expect(screen.getByRole('button', { name: 'Previous guide: Industrial' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Next guide: Coding' })).toBeTruthy()
    fireEvent.click(within(screen.getByRole('group', { name: 'Choose a guide' })).getByRole('button', { name: 'Retro' }))
    expect(screen.getByRole('button', { name: 'Previous guide: Coding' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Next guide: Industrial' })).toBeTruthy()
  })

  it('retires an incomplete group rather than linking to unavailable picks', () => {
    render(<PicksLink skins={entries.slice(1)} onOpen={vi.fn()} preview={() => null} />)
    expect(screen.queryByRole('button', { name: '玻璃与壁纸' })).toBeNull()
    expect(screen.getByRole('button', { name: '读代码' }).getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('a[href*="/picks/six-skins/"]')).toBeNull()
  })

  it('offers only matching skins with previews, excluding failed scans and repeated ids or packages', () => {
    const excluded = [
      extra(1, { description: '读书' }), extra(2, { screenshots: [] }), extra(3, { category: 'pet' }),
      extra(4, { screenshots: ['https://opengraph.githubassets.com/hash/repo'] }),
      extra(5, { health: { scan: { result: 'fail' } } as CatalogSkin['health'] }),
      extra(6, { package: entries[0]!.package }), extra(7, { id: entries[1]!.id }),
    ]
    const view = (stock: CatalogSkin[]) => <PicksLink skins={[...entries, ...excluded, ...stock]} onOpen={vi.fn()} preview={() => null} />
    const { rerender } = render(view([]))
    expect(screen.queryByRole('button', { name: '查看更多' })).toBeNull()
    rerender(view([
      extra(8, { author: 'A' }), extra(9, { author: 'a' }), extra(10), extra(10),
      extra(11, { screenshots: ['https://example.com/a.png', 'https://example.com/b.png'] }),
      extra(12, { package: 'extra-10' }),
    ]))
    fireEvent.click(screen.getByRole('button', { name: '查看更多' }))
    const panel = within(screen.getByRole('dialog', { name: '玻璃与壁纸' }))
    expect(panel.getAllByRole('button', { name: /主题/ }).map(button => button.dataset.skinId))
      .toEqual(['glass-11', 'glass-8', 'glass-10', 'glass-9'])
    expect(panel.getByText('4 款')).toBeTruthy()
    expect(panel.queryByRole('button', { name: '下一组' })).toBeNull()
  })

  it('opens a themed list from the guide card and returns to the same item after a detail', () => {
    const open = vi.fn()
    const onListChange = vi.fn()
    const skins = [...entries, ...Array.from({ length: 13 }, (_, i) => extra(i))]
    const view = (detailOpen = false) => <PicksLink skins={skins} onOpen={open} detailOpen={detailOpen} onListChange={onListChange}
      preview={item => <img src={item.screenshots[0]} alt="" />} />
    const { rerender } = render(view())
    const toggle = screen.getByRole('button', { name: '查看更多' })
    expect(toggle.closest('.guide')?.getAttribute('data-guide')).toBe('glass')
    expect(toggle.getAttribute('aria-haspopup')).toBe('dialog')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    const dialog = screen.getByRole('dialog', { name: '玻璃与壁纸' })
    expect(dialog.dataset.guide).toBe('glass')
    const panel = within(dialog)
    const list = panel.getByRole('list')
    expect(panel.getAllByRole('listitem')).toHaveLength(13)
    expect(panel.getByText('13 款')).toBeTruthy()
    list.scrollTop = 520
    const selected = panel.getByRole('button', { name: /主题 8/ })
    fireEvent.click(selected)
    expect(open).toHaveBeenCalledWith('glass-8', 'glass')
    rerender(view(true))
    expect(screen.queryByRole('dialog')).toBeNull()
    list.scrollTop = 0
    fireEvent.popState(window)
    rerender(view())
    expect(list.scrollTop).toBe(520)
    expect(document.activeElement).toBe(selected)
    expect(onListChange.mock.calls).toEqual([[true]])
    fireEvent.click(panel.getByRole('button', { name: '关闭' }))
    expect(onListChange.mock.calls).toEqual([[true], [false]])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(screen.getByRole('list').scrollTop).toBe(0)
  })

  it('dismisses on native cancellation and backdrop clicks, but not clicks within the panel', () => {
    render(<PicksLink skins={[...entries, extra(1)]} onOpen={vi.fn()} preview={() => null} />)
    const toggle = screen.getByRole('button', { name: '查看更多' })
    fireEvent.click(toggle)
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('heading'))
    expect(screen.getByRole('dialog')).toBe(dialog)
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('dialog'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('switches themes and localizes the list and preview text', () => {
    const stock = [...entries, extra(1), extra(2, {
      description: '代码高亮', localizedCopy: { description: { zh: '代码高亮', en: 'Syntax highlighting' } },
    })]
    render(<SitePreferencesProvider initialLanguage="en"><PicksLink skins={stock} onOpen={vi.fn()} preview={() => null} /></SitePreferencesProvider>)
    const more = () => screen.getByRole('button', { name: 'View more' })
    fireEvent.click(more())
    expect(screen.getByRole('dialog', { name: 'Glass' }).dataset.guide).toBe('glass')
    expect(screen.getByText('1 skin')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.click(screen.getByRole('button', { name: 'Coding' }))
    expect(more().getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more())
    expect(screen.getByRole('dialog', { name: 'Coding' }).dataset.guide).toBe('code')
    expect(screen.getByText('Syntax highlighting')).toBeTruthy()
    expect(screen.queryByText('Theme 1')).toBeNull()
    window.history.replaceState(null, '', '/?guide=glass')
    fireEvent.popState(window)
    expect(more().getAttribute('aria-expanded')).toBe('false')
  })
})

describe('static skin share pages', () => {
  it('links only to the selected id and safely encodes community copy', () => {
    const name = 'A "B" </title><script>bad()</script>'
    const page = skinPage(entry, { name: { zh: name }, description: { zh: 'Light & dark' } })!
    expect(page.path).toBe(skinSharePath(entry.id))
    const doc = new DOMParser().parseFromString(page.html, 'text/html')
    expect(doc.title).toContain(name)
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0]!.textContent).toContain(`../../?skin=${entry.id}`)
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toContain(name)
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(`@${entry.author} · Light & dark`)
    expect(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(entry.marketScreenshots[0])
    expect(doc.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(MARKET_PUBLIC_URL + page.path)
  })

  it.each(['../', 's/a', 'bad?param', '%2e%2e', '<script>', 'a'.repeat(130)])('never emits a directory for %s', id => {
    expect(skinPage({ ...entry, id })).toBeUndefined()
    expect(new URLSearchParams(skinSharePath(id)).get('skin')).toBe(id)
  })

  it('uses the site image if there is no suitable screenshot and respects omitted descriptions', () => {
    const page = skinPage({ ...entry, marketScreenshots: ['javascript:bad()'] }, { descriptionPolicy: 'omit' })!
    expect(page.html).toContain(MARKET_PUBLIC_URL + 'social-avatar.png')
    expect(page.html).not.toContain('javascript:')
    expect(page.html).not.toContain('Original text')
  })
})
