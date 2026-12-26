import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGuideCounter, type GuideEvent } from '../site/guide-analytics.ts'

const site = 'https://kingofsoysauce.github.io/dsh-skin-market/'
const endpoint = 'https://counter.example.workers.dev/count'
const send = vi.fn(async (_url: string, _init: RequestInit) => {})
const bodies = () => send.mock.calls.map(([, init]) => init.body)

function browser(url = site) {
  const preferences = new Map<string, string>()
  const local = {
    location: new URL(url),
    setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout,
    navigator: { doNotTrack: '0', msDoNotTrack: '0', globalPrivacyControl: false },
    doNotTrack: '0',
    localStorage: {
      getItem: (key: string) => preferences.get(key) ?? null,
      setItem: (key: string, value: string) => { preferences.set(key, value) },
      removeItem: (key: string) => { preferences.delete(key) },
    },
  }
  vi.stubGlobal('window', local)
  return { ...local, preferences }
}

beforeEach(() => {
  vi.useFakeTimers()
  send.mockClear()
  vi.stubGlobal('fetch', send)
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('guide and skin counters', () => {
  it('starts enabled without storing a device ID, an enabled state, or any other value', () => {
    const { preferences, localStorage } = browser()
    const write = vi.spyOn(localStorage, 'setItem')
    const remove = vi.spyOn(localStorage, 'removeItem')
    const counter = createGuideCounter(endpoint)
    expect(counter.available).toBe(true)
    expect(counter.blocked).toBe(false)
    expect(counter.enabled()).toBe(true)
    expect(send).not.toHaveBeenCalled()
    counter.count('ink', 'open')
    expect(bodies()).toEqual(['ink:open'])
    expect(preferences.size).toBe(0)
    expect(write).not.toHaveBeenCalled()
    expect(remove).not.toHaveBeenCalled()
  })

  it('sends only the source, action and public ID without cookies, referrer, URL or page data', () => {
    const { preferences } = browser(site + '?guide=ink&q=unrelated&skin=example#panel')
    const counter = createGuideCounter(endpoint)
    counter.count('ink', 'view')
    counter.count('ink', 'open')
    counter.skin('home', 'detail', 'Author.Skin_2-beta')
    expect(send.mock.calls).toEqual(['ink:view', 'ink:open', 's:home:view-detail:Author.Skin_2-beta'].map(body => [endpoint, {
      method: 'POST', headers: { 'Content-Type': 'text/plain' }, body,
      credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors', keepalive: true, redirect: 'error',
    }]))
    expect(preferences.size).toBe(0)
  })

  it('allows only the eight guides and two guide events, once each per page', () => {
    browser()
    const counter = createGuideCounter(endpoint)
    for (const id of ['', 'code:open', 'retro ', 'Ink', '__proto__', 'skin', 'unknown']) counter.count(id, 'open')
    for (const event of ['detail', 'install', 'skin', 'other']) counter.count('stars', event as GuideEvent)
    expect(send).not.toHaveBeenCalled()
    const guides = ['stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial']
    for (const id of guides) {
      counter.count(id, 'view')
      counter.count(id, 'view')
      counter.count(id, 'open')
      counter.count(id, 'open')
    }
    expect(bodies()).toEqual(guides.flatMap(id => [`${id}:view`, `${id}:open`]))
  })

  it('accepts only bounded ASCII skin IDs, counted once per source and action', () => {
    browser()
    const counter = createGuideCounter(endpoint)
    for (const id of ['', 'a'.repeat(97), 'a/b', 'bad:pair', 'url?query', 'two words', '  a', 'a\n', '皮肤', undefined]) {
      counter.skin('home', 'detail', id as string)
    }
    expect(send).not.toHaveBeenCalled()
    for (const id of ['x', 'a'.repeat(96), 'a_Z-3.4']) {
      counter.skin('home', 'detail', id)
      counter.skin('home', 'detail', id)
    }
    expect(bodies()).toEqual(['s:home:view-detail:x', 's:home:view-detail:' + 'a'.repeat(96), 's:home:view-detail:a_Z-3.4'])
    createGuideCounter(endpoint).skin('home', 'detail', 'x')
    expect(bodies().at(-1)).toBe('s:home:view-detail:x')
  })

  it('preserves an earlier explicit opt-out until the user enables counting again', () => {
    const { preferences } = browser()
    preferences.set('dsh-skin-market:guide-analytics-disabled', 'true')
    const counter = createGuideCounter(endpoint)
    expect(counter.enabled()).toBe(false)
    counter.count('stars', 'view')
    counter.count('stars', 'open')
    counter.skin('home', 'detail', 'example')
    counter.setEnabled(true)
    expect(send).not.toHaveBeenCalled()
    expect(preferences.size).toBe(0)
    counter.skin('home', 'detail', 'example')
    expect(bodies()).toEqual(['s:home:view-detail:example'])
  })

  it('batches distinct sorted views separately per source with at most 16 IDs in each request', () => {
    browser()
    const counter = createGuideCounter(endpoint)
    const ids = Array.from({ length: 33 }, (_, i) => 'skin-' + String(i).padStart(2, '0'))
    for (const id of [...ids].reverse()) {
      counter.skin('search', 'view', id)
      counter.skin('search', 'view', id)
    }
    counter.skin('home', 'view', ids[0])
    expect(send).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(bodies()).toEqual([
      's:search:view:' + ids.slice(0, 16).join(','),
      's:search:view:' + ids.slice(16, 32).join(','),
      's:search:view:skin-32',
      's:home:view:skin-00',
    ])
    counter.skin('search', 'view', ids[1])
    counter.skin('search', 'detail', ids[1])
    counter.skin('search', 'install', ids[1])
    vi.advanceTimersByTime(500)
    expect(bodies().slice(4)).toEqual(['s:search:detail:skin-01', 's:search:install:skin-01'])
  })

  it('combines early clicks with exposure exactly once, including when a batch is pending', () => {
    browser()
    const counter = createGuideCounter(endpoint)
    counter.skin('related', 'view', 'first')
    counter.skin('related', 'view', 'second')
    counter.skin('related', 'install', 'first')
    counter.skin('related', 'detail', 'first')
    counter.skin('related', 'install', 'first')
    counter.skin('related', 'view', 'first')
    counter.skin('ink', 'detail', 'first')
    counter.skin('ink', 'install', 'first')
    vi.advanceTimersByTime(500)
    expect(bodies()).toEqual([
      's:related:view-install:first', 's:related:detail:first',
      's:ink:view-detail:first', 's:ink:install:first', 's:related:view:second',
    ])
  })

  it('rejects unknown sources, forged action names, list injection and non-install direct events', () => {
    browser()
    const counter = createGuideCounter(endpoint)
    for (const source of ['Home', 'unknown', 'q=foo', 'glass:install', 'direct']) {
      counter.skin(source, 'view', 'x')
      counter.skin(source, 'detail', 'x')
    }
    counter.skin('code', 'view', 'x,y')
    counter.skin('home', 'view-detail' as 'detail', 'x')
    counter.skin('direct', 'install', 'x')
    counter.skin('direct', 'install', 'x')
    vi.advanceTimersByTime(500)
    expect(bodies()).toEqual(['s:direct:install:x'])
  })

  it('drops pending views immediately when disabled and never flushes a batch under GPC', () => {
    const { navigator } = browser()
    const counter = createGuideCounter(endpoint)
    counter.skin('bubble', 'view', 'x')
    counter.setEnabled(false)
    counter.skin('stars', 'detail', 'y')
    counter.setEnabled(true)
    vi.advanceTimersByTime(500)
    counter.skin('glass', 'view', 'z')
    navigator.globalPrivacyControl = true
    vi.advanceTimersByTime(500)
    expect(send).not.toHaveBeenCalled()
    navigator.globalPrivacyControl = false
    counter.skin('glass', 'view', 'fresh')
    vi.advanceTimersByTime(500)
    expect(bodies()).toEqual(['s:glass:view:fresh'])
  })

  it('honors revocation across tabs, without replaying or recounting actions on re-enable', () => {
    const { preferences } = browser()
    const counter = createGuideCounter(endpoint)
    counter.skin('home', 'detail', 'seen')
    const other = createGuideCounter(endpoint)
    expect(other.enabled()).toBe(true)
    other.setEnabled(false)
    expect(counter.enabled()).toBe(false)
    expect([...preferences]).toEqual([['dsh-skin-market:guide-analytics-disabled', 'true']])
    counter.count('retro', 'view')
    counter.count('stars', 'open')
    counter.skin('home', 'detail', 'not-counted')
    counter.setEnabled(true)
    expect(preferences.size).toBe(0)
    counter.skin('home', 'detail', 'seen')
    counter.count('retro', 'open')
    expect(bodies()).toEqual(['s:home:view-detail:seen', 'retro:open'])
  })

  it('stays off outside the exact official page or without a valid worker URL', () => {
    for (const url of ['http://localhost:5173/dsh-skin-market/', site.replace('https:', 'http:'), site + 's/item/', site + 'index.html', site.replace('github.io', 'github.io.example'), site.replace('dsh-skin-market/', '')]) {
      const { preferences } = browser(url)
      const counter = createGuideCounter(endpoint)
      expect(counter.available).toBe(false)
      counter.setEnabled(true)
      counter.count('ink', 'open')
      counter.skin('home', 'detail', 'example')
      expect(preferences.size).toBe(0)
    }
    browser()
    for (const url of ['', '/count', 'https://nonworkers.dev/count', 'https://worker.workers.dev/other', 'http://worker.workers.dev/count', endpoint + '?extra']) {
      const counter = createGuideCounter(url)
      expect(counter.available).toBe(false)
      counter.setEnabled(true)
      counter.skin('home', 'detail', 'example')
    }
    expect(send).not.toHaveBeenCalled()
  })

  it.each(['doNotTrack', 'msDoNotTrack', 'globalPrivacyControl'] as const)('honors %s over both default and manual enabling', key => {
    const { navigator } = browser()
    const counter = createGuideCounter(endpoint)
    expect(counter.enabled()).toBe(true)
    if (key === 'globalPrivacyControl') navigator.globalPrivacyControl = true
    else navigator[key] = '1'
    expect(counter.available).toBe(true)
    expect(counter.blocked).toBe(true)
    expect(counter.enabled()).toBe(false)
    counter.setEnabled(false)
    counter.setEnabled(true)
    expect(counter.enabled()).toBe(false)
    counter.count('glass', 'view')
    counter.skin('home', 'detail', 'example')
    expect(send).not.toHaveBeenCalled()
  })

  it('also honors the legacy browser-wide DNT flag', () => {
    browser()
    vi.stubGlobal('window', { ...window, doNotTrack: 'yes' })
    const counter = createGuideCounter(endpoint)
    expect(counter.blocked).toBe(true)
    counter.setEnabled(true)
    expect(counter.enabled()).toBe(false)
  })

  it.each(['getItem', 'setItem', 'removeItem'] as const)('fails closed on a storage.%s exception', method => {
    const { localStorage } = browser()
    const counter = createGuideCounter(endpoint)
    if (method === 'removeItem') counter.setEnabled(false)
    localStorage[method] = () => { throw new Error('denied') }
    if (method !== 'getItem') counter.setEnabled(method === 'removeItem')
    expect(counter.enabled()).toBe(false)
    counter.skin('home', 'detail', 'example')
    expect(send).not.toHaveBeenCalled()
  })

  it('stops locally when storage silently ignores a revocation', () => {
    const { localStorage } = browser()
    const counter = createGuideCounter(endpoint)
    localStorage.setItem = () => {}
    counter.setEnabled(false)
    expect(counter.enabled()).toBe(false)
    counter.count('stars', 'open')
    expect(send).not.toHaveBeenCalled()
  })

  it('silently ignores thrown and rejected requests without retry loops', async () => {
    browser()
    const counter = createGuideCounter(endpoint)
    send.mockImplementationOnce(() => { throw new Error('blocked') }).mockRejectedValueOnce(new Error('offline'))
    counter.count('glass', 'open')
    counter.skin('home', 'detail', 'example')
    await Promise.resolve()
    counter.count('glass', 'open')
    counter.skin('home', 'detail', 'example')
    expect(bodies()).toEqual(['glass:open', 's:home:view-detail:example'])
  })
})
