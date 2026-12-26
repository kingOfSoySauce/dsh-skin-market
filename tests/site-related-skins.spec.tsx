// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../site/main.tsx'
import { SitePreferencesProvider } from '../site/preferences.tsx'
import { skin } from './fixtures/client-market.tsx'
import { mockRecommendationScroll } from './fixtures/recommendation-scroll.ts'

const skins = Array.from({ length: 30 }, (_, index) => ({
  ...skin,
  id: `test.skin-${index}`,
  name: { zh: `主题 ${index}`, en: `Theme ${index}` },
  author: `author-${index}`,
  package: `theme-${index}`,
  repo: `https://github.com/example/theme-${index}`,
  install: { ...skin.install, target: `github:example/theme-${index}#${skin.install.commit}` },
  tags: ['ocean'],
  review: { installation: 'verified', preview: 'verified', compatibility: 'verified' } as const,
  starsSnapshot: index,
  featuredRank: index,
}))

beforeEach(() => {
  window.history.replaceState(null, '', '/?skin=test.skin-0')
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
})

describe('standalone recommendations', () => {
  it('loads six more when the last recommendation appears and resets on opening another skin', () => {
    const scroll = mockRecommendationScroll()
    render(<App skins={skins} />)
    const related = () => within(screen.getByRole('region', { name: '更多推荐' }))
    const cards = () => related().getAllByRole('button', { name: /界面预览$/ })
    const end = () => related().getAllByRole('article').at(-1)!
    scroll.intersect(end(), false)
    let previous: (string | null)[] = []
    for (const count of [6, 12, 18, 24]) {
      const names = cards().map(button => button.getAttribute('aria-label'))
      expect(related().getByText(`${count} / 24`)).toBeTruthy()
      expect(related().queryByRole('button', { name: /再看/ })).toBeNull()
      expect(names).toHaveLength(count)
      expect(new Set(names).size).toBe(count)
      expect(names.slice(0, previous.length)).toEqual(previous)
      expect(names).not.toContain('主题 0 界面预览')
      previous = names
      const lastCard = end()
      if (count < 24) scroll.intersect(lastCard)
      expect(scroll.watching(lastCard)).toBe(false)
    }
    const last = cards().at(-1)!
    const chosen = skins.find(item => `${item.name.zh} 界面预览` === last.getAttribute('aria-label'))!
    fireEvent.click(last)
    const header = screen.getByRole('heading', { name: chosen.name.zh }).closest('header')!
    expect(new URLSearchParams(window.location.search).get('skin')).toBe(chosen.id)
    expect(cards()).toHaveLength(6)
    expect(scroll.watching(end())).toBe(true)
    expect(related().queryByRole('button', { name: `${chosen.name.zh} 界面预览` })).toBeNull()
    fireEvent.click(within(header).getByRole('button', { name: '安装' }))
    const install = screen.getByRole('dialog', { name: `安装 ${chosen.name.zh}` })
    const input = within(install).getByRole('textbox', { name: '安装这个皮肤的桌面版插件包名' }) as HTMLInputElement
    expect(input.value).toBe(chosen.install.target)
  })

  it('automatically loads a short final batch and stops observing it in English', () => {
    const scroll = mockRecommendationScroll()
    render(<SitePreferencesProvider initialLanguage="en"><App skins={skins.slice(0, 8)} /></SitePreferencesProvider>)
    const related = within(screen.getByRole('region', { name: 'More recommendations' }))
    expect(related.getByText('6 / 7')).toBeTruthy()
    expect(related.queryByRole('button', { name: /Show .* more/ })).toBeNull()
    scroll.intersect(related.getAllByRole('article').at(-1)!)
    expect(related.getByText('7 / 7')).toBeTruthy()
    expect(related.getAllByRole('article')).toHaveLength(7)
    expect(scroll.watching(related.getAllByRole('article').at(-1)!)).toBe(false)
    expect(related.queryByRole('button', { name: /Show .* more/ })).toBeNull()
  })

  it('shows every recommendation up to the cap when IntersectionObserver is unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<App skins={skins} />)
    const related = within(screen.getByRole('region', { name: '更多推荐' }))
    expect(related.getAllByRole('article')).toHaveLength(24)
    expect(related.getByText('24 / 24')).toBeTruthy()
    expect(related.queryByRole('button', { name: /再看/ })).toBeNull()
  })

  it('omits the recommendation section when there are no candidates', () => {
    render(<App skins={skins.slice(0, 1)} />)
    expect(screen.getByRole('heading', { name: '主题 0' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: '更多推荐' })).toBeNull()
  })
})
