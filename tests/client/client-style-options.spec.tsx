// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', async () => (await import('../fixtures/client-market.tsx')).createPrimitivesMock())

import { HOME_CATALOG_BATCH_SIZE, SkinMarketSection } from '../../src/client/SkinMarketSection.tsx'
import { VIEW_PREFERENCES_KEY } from '../../src/client/view-preferences.ts'
import { registerMarketTestDom, skin, zh } from '../fixtures/client-market.tsx'
import { stubMarketFetch } from '../fixtures/market-host.ts'

registerMarketTestDom()

function entry(name: string, description: string, category = 'skin') {
  return {
    ...skin, id: name, package: name, category, name: { zh: name, en: name },
    modes: ['light', 'dark'], tags: [], description,
  }
}

const sample = [
  entry('晨雾', '磨砂玻璃主题'),
  entry('夜雨', '像素风主题'),
  entry('小鲸', '玻璃主题桌宠', 'pet'),
]

async function openDiscovery(skins = sample, layout: 'embedded' | 'fill' = 'fill') {
  stubMarketFetch(async url => url.endsWith('/catalog') ? { skins } : { skins: [] })
  const view = render(<SkinMarketSection t={key => key} layout={layout} />)
  await screen.findByRole('group', { name: '风格筛选' })
  return view
}

const styleRow = () => screen.getByRole('group', { name: '风格筛选' })
const style = (name: string) => within(styleRow()).getByRole('button', { name })
const category = (name: string) => within(screen.getByRole('group', { name: '分类' })).getByRole('button', { name })
const visibleNames = () => screen.getAllByRole('button', { name: /界面预览$/ }).map(button => button.getAttribute('aria-label')!.replace(/ 界面预览$/, ''))

describe('client discovery styles', () => {
  it('combines categories and search, allows switching or clearing a style and never saves it', async () => {
    const view = await openDiscovery()
    expect(style('全部风格').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(style('玻璃'))
    expect(visibleNames()).toEqual(['晨雾'])
    fireEvent.click(style('像素'))
    expect(visibleNames()).toEqual(['夜雨'])
    fireEvent.click(style('像素'))
    expect(visibleNames()).toEqual(['晨雾', '夜雨'])
    fireEvent.click(style('玻璃'))
    fireEvent.click(category('桌宠'))
    expect(visibleNames()).toEqual(['晨雾', '小鲸'])
    const preferences = window.localStorage.getItem(VIEW_PREFERENCES_KEY)
    expect(JSON.parse(preferences!)).toEqual({ sortBy: 'heat', categories: ['skin', 'pet', 'splash'] })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '主题' } })
    expect(visibleNames()).toEqual(['晨雾', '小鲸'])
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '夜雨' } })
    expect(visibleNames()).toEqual(['夜雨'])
    expect(style('全部风格').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: zh['common.clearSearch'] }))
    fireEvent.click(style('玻璃'))
    fireEvent.click(style('全部风格'))
    expect(visibleNames()).toEqual(['晨雾', '夜雨', '小鲸'])
    fireEvent.click(style('像素'))
    expect(window.localStorage.getItem(VIEW_PREFERENCES_KEY)).toBe(preferences)
    view.unmount()
    await openDiscovery()
    expect(category('桌宠').getAttribute('aria-pressed')).toBe('true')
    expect(style('全部风格').getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps the same selection in the docked and original toolbar, including after opening details', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    await openDiscovery(sample, 'embedded')
    const toolbar = styleRow().parentElement!
    const header = toolbar.closest('main')!.querySelector('header')!
    let top = 200
    vi.spyOn(toolbar, 'getBoundingClientRect').mockImplementation(() => ({ top, height: 58 } as DOMRect))
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 110 } as DOMRect)
    fireEvent.click(style('玻璃'))
    top = 105
    fireEvent.scroll(window)
    expect(header.contains(styleRow())).toBe(true)
    expect(style('玻璃').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(style('像素'))
    expect(visibleNames()).toEqual(['夜雨'])
    fireEvent.click(screen.getByRole('button', { name: '夜雨 界面预览' }))
    const dialog = within(screen.getByRole('dialog', { name: zh['common.skinDetails'] }))
    expect(dialog.getByRole('heading', { name: '夜雨' })).toBeTruthy()
    fireEvent.click(dialog.getByRole('button', { name: '关闭' }))
    top = 210
    fireEvent.scroll(window)
    expect(toolbar.contains(styleRow())).toBe(true)
    expect(style('像素').getAttribute('aria-pressed')).toBe('true')
    expect(visibleNames()).toEqual(['夜雨'])
  })

  it('scrolls the selected keyword into view within its own row on a narrow screen', async () => {
    await openDiscovery()
    const row = styleRow()
    Object.defineProperties(row, { scrollWidth: { value: 280 }, clientWidth: { value: 100 } })
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 100 } as DOMRect)
    vi.spyOn(style('像素'), 'getBoundingClientRect').mockReturnValue({ left: 124, right: 169 } as DOMRect)
    fireEvent.click(style('像素'))
    expect(row.scrollLeft).toBe(69)
    vi.spyOn(style('全部风格'), 'getBoundingClientRect').mockReturnValue({ left: -69, right: -12 } as DOMRect)
    fireEvent.click(style('全部风格'))
    expect(row.scrollLeft).toBe(0)
  })

  it('loads only matching items and resets pagination and vertical position on a style switch', async () => {
    const count = HOME_CATALOG_BATCH_SIZE + 3
    const skins = Array.from({ length: count }, (_, i) => [entry(`A${i}`, '玻璃'), entry(`B${i}`, '极简')]).flat()
    const { container } = await openDiscovery(skins)
    const feed = container.querySelector<HTMLElement>('[class*="homeContent"]')!
    const grid = container.querySelector<HTMLElement>('[class*="discoveryGrid"]')!
    Object.defineProperties(feed, { scrollHeight: { value: 2000 }, clientHeight: { value: 500 } })
    fireEvent.click(style('玻璃'))
    expect(visibleNames()).toHaveLength(HOME_CATALOG_BATCH_SIZE)
    feed.scrollTop = 1300
    fireEvent.scroll(feed)
    expect(visibleNames()).toEqual(Array.from({ length: count }, (_, i) => `A${i}`))
    vi.spyOn(feed, 'getBoundingClientRect').mockReturnValue({ top: 100 } as DOMRect)
    vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ top: -900 } as DOMRect)
    fireEvent.click(style('极简'))
    expect(visibleNames()).toEqual(Array.from({ length: HOME_CATALOG_BATCH_SIZE }, (_, i) => `B${i}`))
    expect(feed.scrollTop).toBe(300)
  })
})
