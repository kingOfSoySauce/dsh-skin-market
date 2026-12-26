// Client market tests: installed cards, discovery scrolling, search/sort, screenshots and media
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', async () => (await import('../fixtures/client-market.tsx')).createPrimitivesMock())

import { HOME_CATALOG_BATCH_SIZE, SkinMarketSection } from '../../src/client/SkinMarketSection.tsx'
import type { Operation } from '../../src/client/types.ts'
import { stubMarketFetch } from '../fixtures/market-host.ts'
import { dshRuntime, openSkinCard, skin, registerMarketTestDom, zh } from '../fixtures/client-market.tsx'

registerMarketTestDom()

describe('client market discovery', () => {
  it('keeps installed skins in discovery and exposes Use and Update on both cards', async () => {
    stubMarketFetch(async (url: string) => ({
      ok: true,
      json: async () => url.endsWith('/catalog') ? { skins: [skin] } : { skins: [{
        skinId: skin.id,
        installation: 'installed',
        activation: 'inactive',
        installedVersion: '1.0.0',
        updateAvailable: true,
        installedAt: '2026-08-16T00:00:00Z',
      }] },
    }))
    render(<SkinMarketSection t={key => key} />)

    expect(await screen.findByRole('button', { name: '测试皮肤 已安装卡片' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '测试皮肤 界面预览' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: '使用' })).toHaveLength(2)
    expect(screen.getByRole('button', { name: '常驻' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: '更新' })).toHaveLength(2)
    const installedArticle = screen.getByRole('button', { name: '测试皮肤 已安装卡片' }).closest('article')!
    expect(within(installedArticle).queryByText('已安装')).toBeNull()
    expect(within(installedArticle).getByText('可更新')).toBeTruthy()
    const discoveryArticle = screen.getByRole('button', { name: '测试皮肤 界面预览' }).closest('article')!
    expect(within(discoveryArticle).getByText('已安装')).toBeTruthy()
    await openSkinCard()
    const use = screen.getByRole('button', { name: '使用' })
    const pin = screen.getByRole('button', { name: '设为常驻' })
    expect(use.getAttribute('variant')).toBe('primary')
    expect(pin.getAttribute('variant')).toBe('outline')
    expect(use.compareDocumentPosition(pin) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('activates a newly installed Web skin before honoring an install restart requirement', async () => {
    let installed = false
    let activated = false
    const installOperation: Operation = { id: 'install-new-skin', kind: 'install', skinId: skin.id, phase: 'done', restartRequired: true, startedAt: new Date().toISOString() }
    const activateOperation: Operation = { id: 'activate-new-skin', kind: 'activate', skinId: skin.id, phase: 'done', startedAt: new Date().toISOString() }
    const fetchMock = stubMarketFetch(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/catalog')) return { skins: [skin] }
      if (url.endsWith('/state')) return { hostKind: 'dsh', runtime: dshRuntime, skins: [{
        skinId: skin.id, installation: installed ? 'installed' : 'missing', activation: activated ? 'active' : 'inactive',
        installedVersion: installed ? skin.install.version : undefined, updateAvailable: false,
      }] }
      if (url.endsWith('/install') && init?.method === 'POST') { installed = true; return { operationId: installOperation.id } }
      if (url.endsWith('/activate') && init?.method === 'POST') { activated = true; return { operationId: activateOperation.id } }
      if (url.endsWith(`/operations/${installOperation.id}`)) return installOperation
      if (url.endsWith(`/operations/${activateOperation.id}`)) return activateOperation
      throw new Error(`Unexpected request: ${url} ${init?.method ?? 'GET'}`)
    })
    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()

    fireEvent.click(screen.getByRole('button', { name: zh['common.installAndUse'] }))
    await waitFor(() => expect(fetchMock.mock.calls.filter(([url, init]) => url.endsWith('/activate') && init?.method === 'POST')).toHaveLength(1))
    expect(activated).toBe(true)
  })
  it('exposes Stop on active installed cards', async () => {
    stubMarketFetch(async (url: string) => ({
      ok: true,
      json: async () => url.endsWith('/catalog') ? { skins: [skin] } : { skins: [{
        skinId: skin.id,
        installation: 'installed',
        activation: 'active',
        installedVersion: '1.0.0',
        updateAvailable: false,
      }] },
    }))
    render(<SkinMarketSection t={key => key} />)

    expect(await screen.findAllByRole('button', { name: '停用' })).toHaveLength(2)
  })
  it('explains the conflict risk before pinning an active skin', async () => {
    stubMarketFetch(async (url: string) => ({
      ok: true,
      json: async () => url.endsWith('/catalog') ? { skins: [skin] } : { skins: [{
        skinId: skin.id,
        installation: 'installed',
        activation: 'active',
        primary: true,
        pinned: false,
        installedVersion: '1.0.0',
        updateAvailable: false,
      }] },
    }))
    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()

    const pin = await screen.findByRole('button', { name: '设为常驻' })
    expect(pin.getAttribute('title')).toContain('宠物、音效')
    fireEvent.click(pin)
    const dialog = screen.getByRole('dialog', { name: zh['common.switchConfirmation'] })
    expect(dialog.textContent).toContain(zh['common.pinRisk'])
    expect(dialog.querySelector('ul, ol, code, a, details')).toBeNull()
    expect(screen.getByRole('button', { name: '确认设为常驻' })).toBeTruthy()
  })
  it('shows an active cancel action for a pinned skin', async () => {
    stubMarketFetch(async (url: string) => ({
      ok: true,
      json: async () => url.endsWith('/catalog') ? { skins: [skin] } : { skins: [{
        skinId: skin.id,
        installation: 'installed',
        activation: 'active',
        primary: false,
        pinned: true,
        installedVersion: '1.0.0',
        updateAvailable: true,
      }] },
    }))
    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()

    const stop = await screen.findByRole('button', { name: '停用' })
    const unpin = screen.getByRole('button', { name: zh['common.unpin'] })
    const update = screen.getByRole('button', { name: '更新' })
    expect(screen.getAllByText('常驻').length).toBeGreaterThanOrEqual(3)
    expect(unpin.getAttribute('aria-pressed')).toBe('true')
    expect(stop.getAttribute('variant')).toBe('outline')
    expect(unpin.getAttribute('variant')).toBe('outline')
    expect(update.getAttribute('variant')).toBe('outline')
    expect(stop.compareDocumentPosition(unpin) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(unpin.compareDocumentPosition(update) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('shows the cached catalog before background revalidation finishes', async () => {
    const catalogCache = { read: vi.fn(async () => [skin]), write: vi.fn(async () => undefined) }
    stubMarketFetch(async () => await new Promise(() => undefined))

    render(<SkinMarketSection t={key => key} catalogCache={catalogCache} />)

    expect(await screen.findByRole('button', { name: /测试皮肤 界面预览/ })).toBeTruthy()
    expect(screen.getByRole('status', { name: zh['common.loadingInstalledSkins'] })).toBeTruthy()
    await openSkinCard()
    expect(screen.queryByText('正在加载皮肤列表…')).toBeNull()
    expect(screen.getByText('正在加载皮肤详情…')).toBeTruthy()
  })
  it('writes a successfully refreshed catalog to the browser cache', async () => {
    const catalogCache = { read: vi.fn(async () => null), write: vi.fn(async () => undefined) }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin] } : { skins: [] }))

    render(<SkinMarketSection t={key => key} catalogCache={catalogCache} />)

    await screen.findByRole('button', { name: /测试皮肤 界面预览/ })
    await waitFor(() => expect(catalogCache.write).toHaveBeenCalledWith([skin]))
  })
  it('renders complete discovery rows in 24-item batches as the settings feed scrolls', async () => {
    const skins = Array.from({ length: HOME_CATALOG_BATCH_SIZE * 2 + 5 }, (_, index) => ({
      ...skin,
      id: `test.skin-${index}`,
      package: `skin-${index}`,
      name: { zh: `测试皮肤 ${index}`, en: `Test Skin ${index}` },
      githubStars: HOME_CATALOG_BATCH_SIZE * 2 + 5 - index,
    }))
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins } : { skins: [] }))
    const view = render(<SkinMarketSection t={key => key} />)

    await screen.findByRole('button', { name: /测试皮肤 0 界面预览/ })
    expect(view.container.querySelector('[data-dsh-skin-market]')?.getAttribute('data-layout')).toBe('fill')
    expect(screen.getAllByRole('button', { name: /测试皮肤 \d+ 界面预览/ })).toHaveLength(HOME_CATALOG_BATCH_SIZE)
    const feed = document.querySelector<HTMLElement>('[class*="homeContent"]')
    if (feed === null) throw new Error('home content scroll area not found')
    Object.defineProperties(feed, { scrollHeight: { configurable: true, value: 2000 }, clientHeight: { configurable: true, value: 500 } })
    feed.scrollTop = 1300
    fireEvent.scroll(feed)
    await waitFor(() => expect(screen.getAllByRole('button', { name: /测试皮肤 \d+ 界面预览/ })).toHaveLength(HOME_CATALOG_BATCH_SIZE * 2))
    feed.scrollTop = 1500
    fireEvent.scroll(feed)
    await waitFor(() => expect(screen.getAllByRole('button', { name: /测试皮肤 \d+ 界面预览/ })).toHaveLength(skins.length))
  })
  it('brings the discovery list back to its first row after sort and search changes', async () => {
    const skins = Array.from({ length: HOME_CATALOG_BATCH_SIZE + 6 }, (_, index) => ({
      ...skin, id: `test.skin-${index}`, package: `skin-${index}`,
      name: { zh: `测试皮肤 ${index}`, en: `Test Skin ${index}` }, githubStars: 50 - index,
    }))
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    await screen.findByRole('button', { name: /测试皮肤 0 界面预览/ })
    const feed = document.querySelector<HTMLElement>('[class*="homeContent"]')!
    const grid = document.querySelector<HTMLElement>('[class*="discoveryGrid"]')!
    const contentTop = 120
    vi.spyOn(feed, 'getBoundingClientRect').mockReturnValue({ top: contentTop } as DOMRect)
    const listRect = vi.spyOn(grid, 'getBoundingClientRect')

    listRect.mockReturnValue({ top: contentTop - 400 } as DOMRect)
    feed.scrollTop = 900
    fireEvent.click(within(screen.getByRole('group', { name: zh['common.sortBy'] })).getByRole('button', { name: 'Stars' }))
    expect(feed.scrollTop).toBe(500)

    listRect.mockReturnValue({ top: contentTop - 120 } as DOMRect)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '测试' } })
    expect(feed.scrollTop).toBe(380)

    // A control used while the list is already at its top does not push it down.
    listRect.mockReturnValue({ top: contentTop + 200 } as DOMRect)
    feed.scrollTop = 0
    fireEvent.click(screen.getByRole('button', { name: '最新' }))
    expect(feed.scrollTop).toBe(0)
  })
  it('brings the embedded discovery list back to its first row in the host scroll root', async () => {
    const skins = Array.from({ length: 3 }, (_, index) => ({
      ...skin, id: `test.skin-${index}`, package: `skin-${index}`,
      name: { zh: `测试皮肤 ${index}`, en: `Test Skin ${index}` }, githubStars: 30 - index,
    }))
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins } : { skins: [] }))
    const view = render(<div style={{ overflowY: 'auto' }}><SkinMarketSection t={key => key} layout="embedded" /></div>)
    await screen.findByRole('button', { name: /测试皮肤 0 界面预览/ })
    const host = view.container.firstElementChild as HTMLElement
    const header = host.querySelector('header')!
    const grid = host.querySelector<HTMLElement>('[class*="discoveryGrid"]')!
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({ top: 80 } as DOMRect)
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ bottom: 180 } as DOMRect)
    vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ top: 60 } as DOMRect)
    host.scrollTop = 600
    fireEvent.click(within(screen.getByRole('group', { name: zh['common.sortBy'] })).getByRole('button', { name: 'Stars' }))
    expect(host.scrollTop).toBe(480)
  })
  it('leaves the embedded host page alone when the catalog browser changes its sort', async () => {
    const skins = Array.from({ length: 3 }, (_, index) => ({
      ...skin, id: `test.skin-${index}`, package: `skin-${index}`,
      name: { zh: `测试皮肤 ${index}`, en: `Test Skin ${index}` }, githubStars: 30 - index,
    }))
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins } : { skins: [] }))
    const view = render(<div style={{ overflowY: 'auto' }}><SkinMarketSection t={key => key} layout="embedded" /></div>)
    await screen.findByRole('button', { name: /测试皮肤 0 界面预览/ })
    const host = view.container.firstElementChild as HTMLElement
    const home = host.querySelector('main')!
    const header = host.querySelector('header')!
    const grid = host.querySelector<HTMLElement>('[class*="discoveryGrid"]')!
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({ top: 80 } as DOMRect)
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ bottom: 180 } as DOMRect)
    vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ top: 40 } as DOMRect)

    // A home sort change reveals the first row in the host page...
    host.scrollTop = 500
    fireEvent.click(within(screen.getByRole('group', { name: zh['common.sortBy'] })).getByRole('button', { name: '最新' }))
    expect(host.scrollTop).toBe(360)

    // ...while the catalog browser's own sort leaves the page behind it alone.
    host.scrollTop = 500
    fireEvent.click(within(home).getByRole('button', { name: /测试皮肤 0 界面预览/ }))
    const dialog = await screen.findByRole('dialog', { name: zh['common.skinDetails'] })
    fireEvent.click(within(within(dialog).getByRole('group', { name: zh['common.sortBy'] })).getByRole('button', { name: 'Stars' }))
    expect(host.scrollTop).toBe(500)
  })
  it.each(['element', 'window'] as const)('preloads embedded catalog batches against the %s scroll root and ignores stale observations', async hostKind => {
    const skins = Array.from({ length: HOME_CATALOG_BATCH_SIZE * 2 + 5 }, (_, index) => ({
      ...skin, id: `test.skin-${index}`, package: `skin-${index}`,
      name: { zh: `测试皮肤 ${index}`, en: `Test Skin ${index}` }, githubStars: 50 - index,
    }))
    const observers: TestObserver[] = []
    class TestObserver {
      target?: Element
      observe = vi.fn((target: Element) => { this.target = target })
      disconnect = vi.fn()
      constructor(private callback: IntersectionObserverCallback, readonly options: IntersectionObserverInit) { observers.push(this) }
      emit(isIntersecting: boolean) {
        this.callback([{ isIntersecting, target: this.target } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
      }
    }
    vi.stubGlobal('IntersectionObserver', TestObserver)
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins } : { skins: [] }))
    const view = render(<div style={{ overflowY: hostKind === 'element' ? 'auto' : 'visible' }}><SkinMarketSection t={key => key} layout="embedded" /></div>)
    await screen.findByRole('button', { name: /测试皮肤 0 界面预览/ })
    const count = () => screen.getAllByRole('button', { name: /测试皮肤 \d+ 界面预览/ }).length
    const loadObserver = () => observers.filter(observer => String(observer.target?.className).includes('homeLoadMore')).at(-1)!
    expect(count()).toBe(HOME_CATALOG_BATCH_SIZE)
    const first = loadObserver()
    expect(first.options.root).toBe(hostKind === 'element' ? view.container.firstElementChild : null)
    expect(first.options.rootMargin).toBe('560px 0px')
    act(() => first.emit(false))
    expect(count()).toBe(HOME_CATALOG_BATCH_SIZE)
    act(() => { first.emit(true); first.emit(true) })
    await waitFor(() => expect(count()).toBe(HOME_CATALOG_BATCH_SIZE * 2))
    expect(first.disconnect).toHaveBeenCalledOnce()
    act(() => first.emit(true))
    expect(count()).toBe(HOME_CATALOG_BATCH_SIZE * 2)
    const second = loadObserver()
    fireEvent.click(screen.getByRole('button', { name: /测试皮肤 0 界面预览/ }))
    expect(second.disconnect).toHaveBeenCalledOnce()
    expect(view.container.querySelector('main')?.hidden).toBe(false)
    act(() => second.emit(true))
    const home = view.container.querySelector('main')!
    expect(home.querySelectorAll('[class*="discoveryGrid"] article')).toHaveLength(HOME_CATALOG_BATCH_SIZE * 2)
    fireEvent.click(within(screen.getByRole('dialog', { name: zh['common.skinDetails'] })).getByRole('button', { name: '关闭' }))
    const resumed = loadObserver()
    expect(resumed).not.toBe(second)
    act(() => resumed.emit(true))
    await waitFor(() => expect(count()).toBe(skins.length))
    expect(resumed.disconnect).toHaveBeenCalledOnce()
    view.unmount()
  })
  it.each(['element', 'window'] as const)('compacts the embedded header from the %s host scroll position and restores it on return', async hostKind => {
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin] } : { skins: [] }))
    const view = render(<div style={{ overflowY: hostKind === 'element' ? 'auto' : 'visible' }}><SkinMarketSection t={key => key} layout="embedded" /></div>)
    await screen.findByRole('button', { name: /测试皮肤 界面预览/ })
    const host = view.container.firstElementChild as HTMLElement
    const home = host.querySelector('main')!
    const header = home.querySelector('header')!
    const feed = home.querySelector('div[class*="homeContent"]')!
    const viewportTop = hostKind === 'element' ? 82 : 0
    let scrollTop = 0
    vi.spyOn(host, 'getBoundingClientRect').mockImplementation(() => ({ top: 80 } as DOMRect))
    Object.defineProperty(host, 'clientTop', { configurable: true, value: 2 })
    vi.spyOn(home, 'getBoundingClientRect').mockImplementation(() => ({ top: viewportTop + 330 - scrollTop } as DOMRect))
    const scroll = (value: number) => {
      scrollTop = value
      fireEvent.scroll(hostKind === 'element' ? host : window)
    }
    scroll(402)
    expect(header.dataset.compact).toBeUndefined()
    scroll(403)
    expect(header.dataset.compact).toBe('true')
    scroll(380)
    expect(header.dataset.compact).toBe('true')
    scrollTop = 0
    fireEvent.scroll(feed)
    expect(header.dataset.compact).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: /测试皮肤 界面预览/ }))
    scroll(0)
    expect(header.dataset.compact).toBe('true')
    fireEvent.click(within(screen.getByRole('dialog', { name: zh['common.skinDetails'] })).getByRole('button', { name: '关闭' }))
    expect(header.dataset.compact).toBeUndefined()
    scroll(403)
    expect(header.dataset.compact).toBe('true')
    scroll(346)
    expect(header.dataset.compact).toBeUndefined()
  })
  it('places a live operation below the docked discovery toolbar', async () => {
    const startedAt = new Date().toISOString()
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog')
      ? { skins: [skin] }
      : { skins: [], operations: [{ id: 'installing', skinId: skin.id, kind: 'install', phase: 'downloading', startedAt }] }))
    render(<SkinMarketSection t={key => key} />)
    await screen.findByText('正在下载“测试皮肤”')

    const header = document.querySelector('header')!
    const title = document.querySelector('[class*="discoverTitle"]') as HTMLElement
    const feed = document.querySelector('[class*="homeContent"]')!
    vi.spyOn(title, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 28 } as DOMRect)
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 100 } as DOMRect)
    vi.spyOn(feed, 'getBoundingClientRect').mockReturnValue({ top: 0 } as DOMRect)
    fireEvent.scroll(feed)

    const docked = await within(header).findByRole('heading', { name: zh['common.discoverMore'] })
    const banner = within(header).getByRole('status')
    expect(docked.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('shows all embedded results when viewport observation is unavailable', async () => {
    const skins = Array.from({ length: HOME_CATALOG_BATCH_SIZE + 5 }, (_, index) => ({
      ...skin, id: `test.skin-${index}`, package: `skin-${index}`,
      name: { zh: `测试皮肤 ${index}`, en: `Test Skin ${index}` },
    }))
    vi.stubGlobal('IntersectionObserver', undefined)
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins } : { skins: [] }))
    render(<SkinMarketSection t={key => key} layout="embedded" />)
    await waitFor(() => expect(screen.getAllByRole('button', { name: /测试皮肤 \d+ 界面预览/ })).toHaveLength(skins.length))
  })
  it('keeps list and detail visible while refreshing after an operation', async () => {
    let catalogCalls = 0
    let stateCalls = 0
    stubMarketFetch(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/catalog')) {
        catalogCalls += 1
        if (catalogCalls > 1) return await new Promise(() => undefined)
        return { skins: [skin] }
      }
      if (url.endsWith('/state')) {
        stateCalls += 1
        if (stateCalls > 1) return await new Promise(() => undefined)
        return { skins: [{ skinId: skin.id, installation: 'installed', activation: 'active', installedVersion: '1.0.0', updateAvailable: false }] }
      }
      if (url.endsWith('/deactivate') && init?.method === 'POST') return { operationId: 'deactivate-1' }
      if (url.endsWith('/operations/deactivate-1')) return { id: 'deactivate-1', phase: 'done' }
      throw new Error(`Unexpected request: ${url}`)
    })

    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()
    fireEvent.click(await screen.findByRole('button', { name: '停用' }))
    await waitFor(() => expect(catalogCalls).toBe(2))

    expect(screen.getByRole('heading', { name: '测试皮肤' })).toBeTruthy()
    expect(screen.queryByText('正在加载皮肤列表…')).toBeNull()
    expect(screen.queryByText('正在加载皮肤详情…')).toBeNull()
  })

  it('filters the catalog from the native search input', async () => {
    const descriptionMatch = { ...skin, id: 'description.match', name: { zh: '描述皮肤', en: 'Description Skin' }, description: '终末地风格的深色主题' }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin, descriptionMatch] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    await screen.findByRole('button', { name: /测试皮肤 界面预览/ })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '终末地' } })
    expect(screen.getByRole('button', { name: /描述皮肤 界面预览/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /测试皮肤 界面预览/ })).toBeNull()
    const clear = screen.getByRole('button', { name: zh['common.clearSearch'] })
    fireEvent.click(clear)
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('button', { name: /测试皮肤 界面预览/ })).toBeTruthy()
  })
  it('finds pets and translated descriptions without overwriting saved discovery categories', async () => {
    const pet = { ...skin, id: 'whale.maid', category: 'pet', name: { zh: '鲸鱼女仆桌宠', en: 'Whale maid' }, description: '玻璃' }
    const theme = { ...skin, localizedCopy: { description: { zh: '深色玻璃', en: 'Ink glass' } } }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [theme, pet] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    await screen.findByRole('button', { name: '测试皮肤 界面预览' })
    const query = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } })
    const petCard = () => screen.queryByRole('button', { name: '鲸鱼女仆桌宠 界面预览' })
    const viewKey = 'dsh-skin-market:view-preferences:v1'
    const saved = window.localStorage.getItem(viewKey)
    query('桌宠')
    expect(screen.getByText('正在显示「桌宠」分类的 1 项')).toBeTruthy()
    expect(petCard()).toBeTruthy()
    expect(screen.getByRole('button', { name: '桌宠' }).getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '只看已选分类' }))
    expect(petCard()).toBeNull()
    expect(screen.getByText('已选分类中没有匹配项')).toBeTruthy()
    query('鲸鱼女仆桌宠')
    expect(petCard()).toBeTruthy()
    query('玻璃')
    expect(screen.getByRole('button', { name: '测试皮肤 界面预览' })).toBeTruthy()
    expect(screen.getByText('其他分类还有 1 项匹配')).toBeTruthy()
    expect(petCard()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '查看全部' }))
    expect(petCard()).toBeTruthy()
    query('Ink glass')
    expect(screen.getByRole('button', { name: '测试皮肤 界面预览' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: zh['common.clearSearch'] }))
    expect(screen.queryByRole('button', { name: '只看已选分类' })).toBeNull()
    expect(petCard()).toBeNull()
    expect(window.localStorage.getItem(viewKey)).toBe(saved)
  })
  it('brings the catalog list back to its top after search, range and sort changes', async () => {
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()
    const list = document.querySelector<HTMLElement>('[class*="skinList"]')!

    list.scrollTop = 240
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '测试' } })
    expect(list.scrollTop).toBe(0)

    list.scrollTop = 180
    fireEvent.click(within(screen.getByRole('group', { name: zh['common.listRange'] })).getByRole('button', { name: zh['common.installed'] }))
    expect(list.scrollTop).toBe(0)

    list.scrollTop = 120
    fireEvent.click(within(screen.getByRole('group', { name: zh['common.sortBy'] })).getByRole('button', { name: '最新' }))
    expect(list.scrollTop).toBe(0)
  })
  it('shows heat, Stars and latest sorting modes and highlights the active one', async () => {
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    await screen.findByRole('heading', { name: zh['common.discoverMore'] })
    const sortOptions = screen.getByRole('group', { name: zh['common.sortBy'] })
    const heat = within(sortOptions).getByRole('button', { name: '热度' })
    const stars = within(sortOptions).getByRole('button', { name: 'Stars' })
    const latest = within(sortOptions).getByRole('button', { name: '最新' })
    expect(heat.getAttribute('aria-pressed')).toBe('true')
    expect(stars.getAttribute('aria-pressed')).toBe('false')
    expect(latest.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(stars)
    expect(heat.getAttribute('aria-pressed')).toBe('false')
    expect(stars.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(latest)
    expect(stars.getAttribute('aria-pressed')).toBe('false')
    expect(latest.getAttribute('aria-pressed')).toBe('true')
  })
  it('toggles discovery categories beside the heading and starts with skin and splash selected', async () => {
    const pet = { ...skin, id: 'test.pet', name: { zh: '桌面宠物', en: 'Desk Pet' }, category: 'pet' }
    const player = { ...skin, id: 'test.player', name: { zh: '音乐播放器', en: 'Music Player' }, category: 'player' }
    const legacy = { ...skin, id: 'test.legacy', name: { zh: '旧分类皮肤', en: 'Legacy Skin' }, category: 'theme' }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin, pet, player, legacy] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    const heading = await screen.findByRole('heading', { name: zh['common.discoverMore'] })
    const filters = screen.getByRole('group', { name: '分类' })
    expect(heading.parentElement).toBe(filters.parentElement)
    expect(screen.queryByText('使用中、常驻优先，其余按最近操作排序')).toBeNull()
    expect(within(filters).getByRole('button', { name: '皮肤' }).getAttribute('aria-pressed')).toBe('true')
    expect(within(filters).getByRole('button', { name: zh['common.splash'] }).getAttribute('aria-pressed')).toBe('true')
    expect(within(filters).getByRole('button', { name: '桌宠' }).getAttribute('aria-pressed')).toBe('false')
    expect(within(filters).getByRole('button', { name: '播放器' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByRole('button', { name: /桌面宠物 界面预览/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /音乐播放器 界面预览/ })).toBeNull()
    expect(screen.getByRole('button', { name: /旧分类皮肤 界面预览/ })).toBeTruthy()

    fireEvent.click(within(filters).getByRole('button', { name: '桌宠' }))
    expect(screen.getByRole('button', { name: /桌面宠物 界面预览/ })).toBeTruthy()
    fireEvent.click(within(filters).getByRole('button', { name: '皮肤' }))
    expect(within(filters).getByRole('button', { name: '皮肤' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByRole('button', { name: /测试皮肤 界面预览/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /旧分类皮肤 界面预览/ })).toBeNull()
    expect(screen.getByRole('button', { name: /桌面宠物 界面预览/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /音乐播放器 界面预览/ })).toBeNull()

    fireEvent.click(within(filters).getByRole('button', { name: '播放器' }))
    expect(screen.getByRole('button', { name: /音乐播放器 界面预览/ })).toBeTruthy()
    fireEvent.click(within(filters).getByRole('button', { name: '播放器' }))
    expect(screen.queryByRole('button', { name: /音乐播放器 界面预览/ })).toBeNull()
    fireEvent.click(within(filters).getByRole('button', { name: '皮肤' }))
    expect(screen.getByRole('button', { name: /测试皮肤 界面预览/ })).toBeTruthy()
  })
  it('docks the discovery bar into the header and keeps the original space', async () => {
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} layout="embedded" />)
    const title = (await screen.findByRole('heading', { name: zh['common.discoverMore'] })).parentElement!.parentElement!
    const header = title.closest('main')!.querySelector('header')!
    const section = title.parentElement!
    vi.spyOn(title, 'getBoundingClientRect').mockImplementation(() => ({ top: 240, height: 28, bottom: 268, left: 0, right: 100, width: 100, x: 0, y: 240, toJSON() { return {} } }) as DOMRect)
    vi.spyOn(header, 'getBoundingClientRect').mockImplementation(() => ({ top: 0, height: 120, bottom: 120, left: 0, right: 100, width: 100, x: 0, y: 0, toJSON() { return {} } }) as DOMRect)
    fireEvent.scroll(window)
    expect(header.querySelector('[data-header-discover]')).toBeNull()
    expect(title.getAttribute('data-docked')).toBeNull()

    vi.spyOn(title, 'getBoundingClientRect').mockImplementation(() => ({ top: 120, height: 28, bottom: 148, left: 0, right: 100, width: 100, x: 0, y: 120, toJSON() { return {} } }) as DOMRect)
    fireEvent.scroll(window)
    expect(title.getAttribute('data-docked')).toBe('true')
    expect(section.contains(title)).toBe(true)
    expect(header.querySelector('[data-header-discover]')).toBeTruthy()
    expect(screen.getAllByRole('heading', { name: zh['common.discoverMore'] })).toHaveLength(1)
  })
  it('shows Stars in list rows and marks the selected skin', async () => {
    const secondSkin = { ...skin, id: 'test.second', name: { zh: '第二皮肤', en: 'Second Skin' }, githubStars: 7 }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin, secondSkin] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)

    await openSkinCard()
    const first = screen.getByRole('button', { name: /测试皮肤 界面预览/ })
    const second = screen.getByRole('button', { name: /第二皮肤 界面预览/ })
    expect(first.getAttribute('aria-current')).toBe('true')
    expect(second.getAttribute('aria-current')).toBeNull()
    expect(first.textContent).toContain('42')
    expect(second.textContent).toContain('7')

    fireEvent.click(second)
    expect(first.getAttribute('aria-current')).toBeNull()
    expect(second.getAttribute('aria-current')).toBe('true')
  })
  it('shows an installing status on the matching list row immediately', async () => {
    stubMarketFetch(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/catalog')) return { skins: [skin] }
      if (url.endsWith('/state')) return { skins: [], runtime: dshRuntime }
      if (init?.method === 'POST') return await new Promise(() => undefined)
      throw new Error(`Unexpected request: ${url}`)
    })
    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()

    const automatic = await screen.findByRole('button', { name: zh['common.installAndUse'] })
    const installOnly = screen.getByRole('button', { name: '仅安装' })
    const otherMethods = screen.getByRole('button', { name: zh['common.otherInstallMethods'] })
    expect(automatic.getAttribute('variant')).toBe('primary')
    expect(installOnly.getAttribute('variant')).toBe('outline')
    expect(otherMethods.getAttribute('variant')).toBe('outline')
    fireEvent.click(automatic)
    expect(await screen.findByRole('button', { name: /测试皮肤 界面预览.*安装中/ })).toBeTruthy()
  })

  it('replaces a failed verified screenshot instead of retaining stale image pixels', async () => {
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [skin] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()

    const preview = await screen.findByAltText('测试皮肤 大图预览')
    fireEvent.error(preview)

    expect(screen.getByRole('img', { name: '测试皮肤 暂无界面截图' })).toBeTruthy()
  })
  it('labels market-only captures when the repository has no usable screenshot', async () => {
    const supplemented = {
      ...skin,
      screenshots: [],
      review: { compatibility: 'verified' as const, preview: 'repository-card' as const, installation: 'verified' as const },
      marketScreenshots: ['https://example.com/market-home.png'],
    }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [supplemented] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)

    await openSkinCard()
    expect(screen.getByText(zh['common.marketScreenshotNotice'])).toBeTruthy()
  })
  it('uses the upstream screenshot when it is usable, without rendering market captures', async () => {
    const market = 'https://example.com/market-home.png'
    const upstreamCover = 'https://example.com/upstream-cover.png'
    const supplemented = {
      ...skin,
      listScreenshot: upstreamCover,
      marketScreenshots: [market],
      screenshots: [upstreamCover],
      review: { compatibility: 'verified' as const, preview: 'verified' as const, installation: 'verified' as const },
    }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [supplemented] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)

    await openSkinCard()
    expect(document.querySelector(`img[src="${upstreamCover}"]`)).toBeTruthy()
    expect(screen.getByAltText('测试皮肤 大图预览').getAttribute('src')).toBe(upstreamCover)
    expect(screen.queryByText(zh['common.marketScreenshotNotice'])).toBeNull()
  })
  it('uses catalog WebP media by default and keeps the original-image fallback available', async () => {
    const preview = 'https://cdn.example.com/preview.webp'
    const full = 'https://cdn.example.com/full.webp'
    const layered = {
      ...skin,
      media: { list: { preview, full }, screenshots: [{ preview, full }] },
    }
    const fetchMock = stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [layered] } : { skins: [] }))

    window.history.replaceState({}, '', '/')
    render(<SkinMarketSection t={key => key} />)
    const cardPreview = await screen.findByRole('img', { name: '测试皮肤 界面预览' })
    await waitFor(() => expect(cardPreview.getAttribute('src')).toBe(preview))
    fireEvent.click(await screen.findByRole('button', { name: /测试皮肤 界面预览/ }))
    const fullImage = await waitFor(() => document.querySelector(`img[src="${full}"]`))
    expect(fullImage).toBeTruthy()
    expect(fullImage?.parentElement?.querySelector(`img[src="${preview}"]`)).toBeNull()

    cleanup()
    window.history.replaceState({}, '', '/?dsh-media=0')
    render(<SkinMarketSection t={key => key} />)
    await screen.findByRole('button', { name: /测试皮肤 界面预览/ })
    expect(document.querySelector(`img[src="${preview}"]`)).toBeNull()
    window.history.replaceState({}, '', '/')
  })
  it('uses the original card screenshot immediately when its source is absent from the manifest', async () => {
    const source = 'https://example.com/aurora-missing.png'
    const layered = {
      ...skin,
      screenshots: [source],
      media: { list: { preview: 'https://cdn.example.com/aurora.webp', full: 'https://cdn.example.com/aurora-full.webp' }, screenshots: [{ preview: 'https://cdn.example.com/aurora.webp', full: 'https://cdn.example.com/aurora-full.webp' }] },
    }
    stubMarketFetch(async (url: string) => {
      if (url.endsWith('/catalog')) return { skins: [layered] }
      if (url.endsWith('/manifest.json')) return {}
      return { skins: [], installedClientPlugins: [], runningAgentCount: 0 }
    })
    render(<SkinMarketSection t={key => key} />)

    const image = await screen.findByRole('img', { name: '测试皮肤 界面预览' })
    await waitFor(() => expect(image.getAttribute('src')).toBe(source))
  })
  it('moves a failed card to the next catalog screenshot after WebP and original fallback fail', async () => {
    const first = 'https://example.com/aurora-first.png'
    const second = 'https://example.com/aurora-second.png'
    const firstPreview = 'https://cdn.example.com/aurora-first.webp'
    const secondPreview = 'https://cdn.example.com/aurora-second.webp'
    const layered = {
      ...skin,
      screenshots: [first, second],
      media: {
        list: { preview: firstPreview, full: 'https://cdn.example.com/aurora-first-full.webp' },
        screenshots: [
          { preview: firstPreview, full: 'https://cdn.example.com/aurora-first-full.webp' },
          { preview: secondPreview, full: 'https://cdn.example.com/aurora-second-full.webp' },
        ],
      },
    }
    stubMarketFetch(async (url: string) => {
      if (url.endsWith('/catalog')) return { skins: [layered] }
      if (url.endsWith('/manifest.json')) return { [first]: 'first', [second]: 'second' }
      return { skins: [], installedClientPlugins: [], runningAgentCount: 0 }
    })
    render(<SkinMarketSection t={key => key} />)

    const image = await screen.findByRole('img', { name: '测试皮肤 界面预览' })
    await waitFor(() => expect(image.getAttribute('src')).toBe(firstPreview))
    fireEvent.error(image)
    expect(image.getAttribute('src')).toBe(first)
    fireEvent.error(image)
    expect(image.getAttribute('src')).toBe(secondPreview)
  })
  it('does not expose repository health checks in skin details', async () => {
    const healthSkin = { ...skin, health: {
      status: 'improvements' as const,
      checks: { readmeScreenshots: 'pass' as const, compatibility: 'improve' as const, installation: 'pass' as const },
      suggestions: ['建议声明支持的 DSH Web 版本范围。'],
    } }
    stubMarketFetch(async (url: string) => (url.endsWith('/catalog') ? { skins: [healthSkin] } : { skins: [] }))
    render(<SkinMarketSection t={key => key} />)
    await openSkinCard()

    await screen.findByRole('heading', { name: zh['common.aboutSkin'] })
    expect(screen.queryByRole('heading', { name: '仓库健康' })).toBeNull()
    expect(screen.queryByText('README 截图')).toBeNull()
    expect(screen.queryByText('建议声明支持的 DSH Web 版本范围。')).toBeNull()
  })
})
