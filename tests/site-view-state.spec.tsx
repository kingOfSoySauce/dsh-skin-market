// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../site/main.tsx'
import { SitePreferencesProvider } from '../site/preferences.tsx'
import { MARKET_PUBLIC_URL } from '../site/share.ts'
import type { CatalogSkin } from '../src/client/types.ts'

type Skin = CatalogSkin & { featuredRank: number; starsSnapshot: number; updatedAt: string }

const commit = 'd'.repeat(40)

function makeSkin(index: number, category?: string): Skin {
  return {
    id: `test.skin-${index}`,
    name: { zh: `测试皮肤 ${index}`, en: `Test Skin ${index}` },
    author: 'example',
    description: `测试皮肤 ${index}`,
    repo: `https://github.com/example/skin-${index}`,
    package: `@example/skin-${index}`,
    rowId: `skin-${index}`,
    ...(category === undefined ? {} : { category }),
    tags: [],
    modes: ['dark'],
    install: { target: `github:example/skins#${commit}`, version: '1.0.0', commit },
    compatibility: { dsh: '*', platform: ['web'] },
    license: { code: 'MIT', commercialUse: true },
    screenshots: [],
    review: { compatibility: 'verified', preview: 'verified', installation: 'manual-only' },
    featuredRank: index,
    starsSnapshot: 1000 - index,
    updatedAt: `2026-10-${String((index % 28) + 1).padStart(2, '0')}`,
  } as Skin
}

const skins: Skin[] = Array.from({ length: 23 }, (_, index) => makeSkin(index))

function resetUrl(path = '/'): void {
  window.history.replaceState(null, '', path)
}

function searchParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name)
}

function sortGroup() {
  return within(screen.getByRole('group', { name: '排序方式' }))
}

function categoryGroup() {
  return within(screen.getByRole('group', { name: '分类' }))
}

function searchInput(): HTMLInputElement {
  return screen.getByRole('textbox', { name: '搜索皮肤、作者或标签' }) as HTMLInputElement
}

beforeEach(() => {
  resetUrl()
  window.localStorage.clear()
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    media: '',
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => true,
  }))
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.localStorage.clear()
  resetUrl()
})

describe('standalone skin links', () => {
  const items = [makeSkin(1), makeSkin(2), makeSkin(3, 'pet')]
  const details = () => screen.getByRole('dialog', { name: '皮肤详情' })
  const heading = (index: number) => within(details()).getByRole('heading', { name: `测试皮肤 ${index}` })
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const writeText = vi.fn(async (_text: string) => {})
  beforeEach(() => {
    writeText.mockClear()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  })
  afterEach(() => {
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
  })

  it('opens by exact id independently of the list, reloads, and closes a direct visit in place', () => {
    resetUrl('/?q=private&sort=latest&cat=skin&skin=test.skin-3&dsh-media=1#feed')
    render(<App skins={items} />)
    expect(heading(3)).toBe(document.activeElement)
    cleanup()
    render(<App skins={items} />)
    expect(heading(3)).toBeTruthy()
    const go = vi.spyOn(window.history, 'go')
    fireEvent.click(within(details()).getByRole('button', { name: '关闭详情' }))
    expect(go).not.toHaveBeenCalled()
    expect(searchParam('skin')).toBeNull()
    expect(searchInput().value).toBe('private')
    expect(searchParam('cat')).toBe('skin')
    expect(searchParam('sort')).toBe('latest')
    expect(searchParam('dsh-media')).toBe('1')
    expect(window.location.hash).toBe('#feed')
  })

  it('shares only the public skin URL and gives visible feedback', async () => {
    resetUrl('/?q=private&skin=test.skin-2&dsh-media=1#feed')
    render(<App skins={items} />)
    fireEvent.click(within(details()).getByRole('button', { name: '复制链接' }))
    expect(await within(details()).findByRole('button', { name: '链接已复制' })).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith(`${MARKET_PUBLIC_URL}s/test.skin-2/`)
    expect(searchParam('q')).toBe('private')
  })

  it('provides a selectable English fallback when clipboard access is denied', async () => {
    resetUrl('/?skin=test.skin-2')
    writeText.mockRejectedValueOnce(new DOMException('denied', 'NotAllowedError'))
    render(<SitePreferencesProvider initialLanguage="en"><App skins={items} /></SitePreferencesProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    const field = await screen.findByRole('textbox', { name: 'Share link' }) as HTMLInputElement
    expect(field.value).toBe(`${MARKET_PUBLIC_URL}s/test.skin-2/`)
    expect(field.readOnly).toBe(true)
    expect(screen.queryByText('Link copied')).toBeNull()
  })

  it.each(['skin=removed', 'skin=', 'skin=test.skin-1&skin=test.skin-2'])('rejects unknown or ambiguous ids without selecting a different skin (%s)', search => {
    resetUrl('/?sort=latest&' + search)
    const load = vi.fn()
    render(<App skins={items} liveStarLoader={{ load }} />)
    expect(screen.getByText(/目录中找不到这款皮肤/)).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: '皮肤详情' })).toBeNull()
    expect(load).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '关闭提示' }))
    expect(screen.queryByText(/目录中找不到这款皮肤/)).toBeNull()
    expect(searchParam('skin')).toBeNull()
    expect(searchParam('sort')).toBe('latest')
  })

  it('restores detail, recommendation and filtered list through history without losing pending search input', async () => {
    resetUrl('/?sort=latest&cat=skin#feed')
    render(<App skins={items} />)
    fireEvent.change(searchInput(), { target: { value: '测试皮肤 1' } })
    const first = screen.getByRole('button', { name: '测试皮肤 1 界面预览' })
    first.focus()
    fireEvent.click(first)
    expect(searchParam('skin')).toBe('test.skin-1')
    expect(searchParam('q')).toBe('测试皮肤 1')
    fireEvent.click(within(details()).getByRole('button', { name: '测试皮肤 2 界面预览' }))
    expect(heading(2)).toBe(document.activeElement)
    expect(searchParam('skin')).toBe('test.skin-2')
    window.history.back()
    await waitFor(() => expect(heading(1)).toBeTruthy())
    expect(searchParam('skin')).toBe('test.skin-1')
    window.history.forward()
    await waitFor(() => expect(heading(2)).toBeTruthy())
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(searchParam('skin')).toBeNull())
    expect(screen.queryByRole('dialog', { name: '皮肤详情' })).toBeNull()
    expect(document.activeElement).toBe(first)
    expect(searchInput().value).toBe('测试皮肤 1')
    expect(searchParam('sort')).toBe('latest')
    expect(searchParam('cat')).toBe('skin')
    expect(window.location.hash).toBe('#feed')
  })

  it('keeps the original link and detail after opening an install from recommendations', () => {
    resetUrl('/?skin=test.skin-1')
    render(<App skins={items} />)
    const card = within(details()).getByRole('button', { name: '测试皮肤 2 界面预览' }).closest('article')!
    const install = within(card).getByRole('button', { name: '安装' })
    install.focus()
    fireEvent.click(install)
    const modal = screen.getByRole('dialog', { name: '安装 测试皮肤 2' })
    expect(modal.contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: '安装 测试皮肤 2' })).toBeNull()
    expect(document.activeElement).toBe(install)
    expect(heading(1)).toBeTruthy()
    expect(searchParam('skin')).toBe('test.skin-1')
  })

  it('dismisses the nested dialog and restores the list on browser Back, then reopens on Forward', async () => {
    render(<App skins={items} />)
    fireEvent.click(screen.getByRole('button', { name: '测试皮肤 1 界面预览' }))
    fireEvent.click(within(details()).getByRole('button', { name: '全屏查看 测试皮肤 1 截图 1' }))
    expect(screen.getByRole('dialog', { name: '测试皮肤 1 全屏查看截图' })).toBeTruthy()
    window.history.back()
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '皮肤详情' })).toBeNull())
    expect(screen.queryByRole('dialog', { name: '测试皮肤 1 全屏查看截图' })).toBeNull()
    expect(searchParam('skin')).toBeNull()
    window.history.forward()
    await waitFor(() => expect(heading(1)).toBeTruthy())
    expect(screen.queryByRole('dialog', { name: '测试皮肤 1 全屏查看截图' })).toBeNull()
  })

  it('still opens and closes when the browser throttles history writes', () => {
    vi.spyOn(window.history, 'pushState').mockImplementation(() => { throw new DOMException('throttled', 'SecurityError') })
    render(<App skins={items} />)
    fireEvent.click(screen.getByRole('button', { name: '测试皮肤 1 界面预览' }))
    expect(heading(1)).toBeTruthy()
    fireEvent.click(within(details()).getByRole('button', { name: '返回发现' }))
    expect(screen.queryByRole('dialog', { name: '皮肤详情' })).toBeNull()
  })
})

describe('site view state in the URL', () => {
  it('filters by style inside the current category and search, keeps it on reload and lets the user clear it', async () => {
    const items = [
      { ...makeSkin(1), description: '薄荷色玻璃主题' },
      { ...makeSkin(2), description: '像素风主题' },
      { ...makeSkin(3, 'pet'), description: '透明玻璃桌宠' },
    ]
    const styles = () => within(screen.getByRole('group', { name: '风格筛选' }))
    const renderedNames = () => [...document.querySelectorAll('.skin-grid .feed-card-title strong')].map(node => node.textContent)
    const first = render(<App skins={items} />)
    fireEvent.click(styles().getByRole('button', { name: '玻璃' }))
    expect(renderedNames()).toEqual(['测试皮肤 1'])
    expect(searchParam('style')).toBe('glass')
    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    expect(renderedNames()).toEqual(['测试皮肤 1', '测试皮肤 3'])
    fireEvent.click(sortGroup().getByRole('button', { name: '最新' }))
    expect(renderedNames()).toEqual(['测试皮肤 3', '测试皮肤 1'])
    first.unmount()
    render(<App skins={items} />)
    expect(styles().getByRole('button', { name: '玻璃' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(styles().getByRole('button', { name: '像素' }))
    expect(renderedNames()).toEqual(['测试皮肤 2'])
    fireEvent.click(styles().getByRole('button', { name: '全部风格' }))
    expect(searchParam('style')).toBeNull()
    expect(renderedNames()).toHaveLength(3)
    fireEvent.click(styles().getByRole('button', { name: '玻璃' }))
    fireEvent.change(searchInput(), { target: { value: '主题' } })
    expect(renderedNames()).toEqual(['测试皮肤 1'])
    fireEvent.change(searchInput(), { target: { value: '像素风' } })
    expect(renderedNames()).toEqual(['测试皮肤 2'])
    await waitFor(() => expect(searchParam('style')).toBeNull())
    expect(searchParam('sort')).toBe('latest')
    expect(searchParam('cat')).toContain('pet')
  })

  it('reveals a direct pet search, preserves filter choices and respects an explicit collapse', async () => {
    resetUrl('/?cat=skin&q=' + encodeURIComponent('桌宠'))
    const pet = { ...makeSkin(2, 'pet'), name: { zh: '鲸鱼女仆桌宠', en: 'Whale maid' } }
    const theme = { ...makeSkin(1), description: '桌宠配套主题' }
    render(<App skins={[theme, pet]} />)
    const petCard = () => screen.queryByRole('button', { name: '鲸鱼女仆桌宠 界面预览' })
    expect(petCard()).toBeTruthy()
    expect(screen.queryByRole('button', { name: '测试皮肤 1 界面预览' })).toBeNull()
    expect(screen.getByText('正在显示「桌宠」分类的 1 项')).toBeTruthy()
    expect(searchParam('cat')).toBe('skin')
    fireEvent.click(screen.getByRole('button', { name: '只看已选分类' }))
    expect(petCard()).toBeNull()
    expect(screen.getByText('已选分类中没有匹配项')).toBeTruthy()
    fireEvent.change(searchInput(), { target: { value: '鲸鱼女仆桌宠' } })
    expect(petCard()).toBeTruthy()
    await waitFor(() => expect(searchParam('q')).toBe('鲸鱼女仆桌宠'))
    expect(searchParam('cat')).toBe('skin')
    fireEvent.click(screen.getByRole('button', { name: '清空搜索' }))
    expect(petCard()).toBeNull()
    expect(categoryGroup().getByRole('button', { name: '桌宠' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('lets users include other matches temporarily and honors their next category toggle', () => {
    const theme = { ...makeSkin(1), localizedCopy: { description: { zh: '深色玻璃卡片', en: 'Dark glass' } } }
    const pet = { ...makeSkin(2, 'pet'), description: '玻璃' }
    render(<App skins={[theme, pet]} />)
    for (const value of ['深色', 'dark glass', '玻璃']) {
      fireEvent.change(searchInput(), { target: { value } })
      expect(screen.getByRole('button', { name: '测试皮肤 1 界面预览' })).toBeTruthy()
    }
    const petCard = () => screen.queryByRole('button', { name: '测试皮肤 2 界面预览' })
    expect(petCard()).toBeNull()
    expect(screen.getByText('其他分类还有 1 项匹配')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '查看全部' }))
    expect(petCard()).toBeTruthy()
    expect(searchParam('cat')).toBeNull()
    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    expect(screen.queryByRole('button', { name: '只看已选分类' })).toBeNull()
    expect(petCard()).toBeTruthy()
    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    expect(petCard()).toBeNull()
    expect(searchParam('cat')).toBeNull()
  })

  it('mirrors the sort choice into the URL and removes it again for the default', () => {
    render(<App skins={skins} />)

    fireEvent.click(sortGroup().getByRole('button', { name: 'Stars' }))
    expect(searchParam('sort')).toBe('stars')
    expect(window.location.search).toBe('?sort=stars')

    fireEvent.click(sortGroup().getByRole('button', { name: '最新' }))
    expect(searchParam('sort')).toBe('latest')

    fireEvent.click(sortGroup().getByRole('button', { name: '热度' }))
    expect(searchParam('sort')).toBeNull()
    expect(window.location.search).toBe('')
  })

  it('mirrors category toggles and drops cat once the default set is back', () => {
    render(<App skins={skins} />)

    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    expect(searchParam('cat')).toBe('skin,pet,splash')

    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    expect(searchParam('cat')).toBeNull()
    expect(window.location.search).toBe('')
  })

  it('mirrors the search query and clears it when the box is emptied', async () => {
    render(<App skins={skins} />)

    fireEvent.change(searchInput(), { target: { value: '测试皮肤 1' } })
    // Query writes are debounced so typing does not spend a history operation per key.
    await waitFor(() => expect(searchParam('q')).toBe('测试皮肤 1'))

    fireEvent.change(searchInput(), { target: { value: '' } })
    await waitFor(() => expect(searchParam('q')).toBeNull())
    expect(window.location.search).toBe('')
  })

  it('restores sort, categories and query from the URL after a remount', async () => {
    render(<App skins={skins} />)
    fireEvent.click(sortGroup().getByRole('button', { name: '最新' }))
    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    fireEvent.change(searchInput(), { target: { value: '测试' } })
    await waitFor(() => expect(searchParam('q')).toBe('测试'))
    const shared = new URLSearchParams(window.location.search)
    expect(shared.get('sort')).toBe('latest')
    expect(shared.get('cat')).toBe('skin,pet,splash')
    expect(shared.get('q')).toBe('测试')

    cleanup()
    render(<App skins={skins} />)

    expect(sortGroup().getByRole('button', { name: '最新' }).getAttribute('aria-pressed')).toBe('true')
    expect(sortGroup().getByRole('button', { name: '热度' }).getAttribute('aria-pressed')).toBe('false')
    expect(categoryGroup().getByRole('button', { name: '皮肤' }).getAttribute('aria-pressed')).toBe('true')
    expect(categoryGroup().getByRole('button', { name: '桌宠' }).getAttribute('aria-pressed')).toBe('true')
    expect(categoryGroup().getByRole('button', { name: '启动动画' }).getAttribute('aria-pressed')).toBe('true')
    expect(searchInput().value).toBe('测试')
  })

  it('starts from a shared URL with query, sort and categories', () => {
    resetUrl(`/?q=${encodeURIComponent('测试皮肤 1')}&sort=latest&cat=pet`)
    render(<App skins={skins} />)

    expect(searchInput().value).toBe('测试皮肤 1')
    expect(sortGroup().getByRole('button', { name: '最新' }).getAttribute('aria-pressed')).toBe('true')
    expect(categoryGroup().getByRole('button', { name: '桌宠' }).getAttribute('aria-pressed')).toBe('true')
    expect(categoryGroup().getByRole('button', { name: '皮肤' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('restores an explicitly empty category set from cat=none', () => {
    resetUrl('/?cat=none')
    render(<App skins={skins} />)

    expect(categoryGroup().getByRole('button', { name: '皮肤' }).getAttribute('aria-pressed')).toBe('false')
    expect(categoryGroup().getByRole('button', { name: '启动动画' }).getAttribute('aria-pressed')).toBe('false')
    expect(document.querySelector('.no-results')).toBeTruthy()

    // Changing another part of the view must keep the empty-set marker.
    fireEvent.click(sortGroup().getByRole('button', { name: '最新' }))
    expect(searchParam('sort')).toBe('latest')
    expect(searchParam('cat')).toBe('none')
  })

  it('keeps unknown parameters such as dsh-media while changing the view', async () => {
    resetUrl('/?dsh-media=1')
    render(<App skins={skins} />)

    fireEvent.click(sortGroup().getByRole('button', { name: 'Stars' }))
    expect(searchParam('dsh-media')).toBe('1')
    expect(searchParam('sort')).toBe('stars')

    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    fireEvent.change(searchInput(), { target: { value: '测试' } })
    await waitFor(() => expect(searchParam('q')).toBe('测试'))
    expect(searchParam('dsh-media')).toBe('1')
    expect(searchParam('cat')).toBe('skin,pet,splash')
  })

  it('keeps the URL hash when replacing the search', () => {
    resetUrl('/#feed')
    render(<App skins={skins} />)

    fireEvent.click(sortGroup().getByRole('button', { name: 'Stars' }))
    expect(window.location.hash).toBe('#feed')
    expect(searchParam('sort')).toBe('stars')
  })

  it('does not add browser history entries', async () => {
    render(<App skins={skins} />)
    const historyLength = window.history.length

    fireEvent.click(sortGroup().getByRole('button', { name: 'Stars' }))
    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    fireEvent.change(searchInput(), { target: { value: '测试' } })
    await waitFor(() => expect(searchParam('q')).toBe('测试'))

    expect(window.history.length).toBe(historyLength)
  })

  it('never writes the view state to localStorage', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const storedLength = window.localStorage.length

    render(<App skins={skins} />)
    fireEvent.click(sortGroup().getByRole('button', { name: '最新' }))
    fireEvent.click(categoryGroup().getByRole('button', { name: '桌宠' }))
    fireEvent.change(searchInput(), { target: { value: '测试' } })

    expect(setItem).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(storedLength)
  })

  it('keeps rendering when the browser refuses a history update', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {
      throw new DOMException('throttled', 'SecurityError')
    })
    render(<App skins={skins} />)

    fireEvent.click(sortGroup().getByRole('button', { name: 'Stars' }))
    expect(sortGroup().getByRole('button', { name: 'Stars' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.change(searchInput(), { target: { value: '测试' } })
    await waitFor(() => expect(replaceState).toHaveBeenCalled())
    expect(screen.getByRole('textbox', { name: '搜索皮肤、作者或标签' })).toBeTruthy()
    replaceState.mockRestore()
  })

  it('does not rewrite an already canonical URL on mount', () => {
    resetUrl('/?sort=stars&dsh-media=1')
    const replaceState = vi.spyOn(window.history, 'replaceState')

    render(<App skins={skins} />)
    expect(replaceState).not.toHaveBeenCalled()
    expect(sortGroup().getByRole('button', { name: 'Stars' }).getAttribute('aria-pressed')).toBe('true')
    expect(searchParam('dsh-media')).toBe('1')
  })

  it('normalizes malformed URL values back to the defaults on mount', () => {
    resetUrl('/?sort=bogus&cat=bogus')
    render(<App skins={skins} />)

    expect(sortGroup().getByRole('button', { name: '热度' }).getAttribute('aria-pressed')).toBe('true')
    expect(categoryGroup().getByRole('button', { name: '皮肤' }).getAttribute('aria-pressed')).toBe('true')
    expect(categoryGroup().getByRole('button', { name: '启动动画' }).getAttribute('aria-pressed')).toBe('true')
    expect(window.location.search).toBe('')
  })
})
