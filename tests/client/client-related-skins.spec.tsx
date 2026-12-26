// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', async () => (await import('../fixtures/client-market.tsx')).createPrimitivesMock())

import { SkinMarketSection } from '../../src/client/SkinMarketSection.tsx'
import { dshRuntime, openSkinCard, registerMarketTestDom, skin, zh } from '../fixtures/client-market.tsx'
import { stubMarketFetch } from '../fixtures/market-host.ts'
import { mockRecommendationScroll } from '../fixtures/recommendation-scroll.ts'

registerMarketTestDom()

const skins = Array.from({ length: 30 }, (_, index) => ({
  ...skin,
  id: `test.skin-${index}`,
  name: { zh: `主题 ${index}`, en: `Theme ${index}` },
  author: `author-${index}`,
  package: `theme-${index}`,
  repo: `https://github.com/example/theme-${index}`,
  tags: ['ocean'],
  review: { installation: 'verified', preview: 'verified', compatibility: 'verified' } as const,
}))

async function openFirst(count: number) {
  const installs: string[] = []
  stubMarketFetch(async (url, init) => {
    if (url.endsWith('/catalog')) return { skins: skins.slice(0, count) }
    if (url.endsWith('/state')) return { hostKind: 'dsh', runtime: dshRuntime, skins: [] }
    if (url.endsWith('/install') && init?.method === 'POST') {
      installs.push(JSON.parse(String(init.body)).skinId)
      return { operationId: 'mock-install' }
    }
    if (url.endsWith('/operations/mock-install')) {
      return { id: 'mock-install', phase: 'done', kind: 'install', skinId: installs[0], startedAt: new Date().toISOString() }
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  render(<SkinMarketSection t={key => key} />)
  await openSkinCard(/^主题 0 界面预览$/)
  await screen.findByRole('heading', { name: '主题 0' })
  return installs
}

describe('client recommendations', () => {
  it('loads unique batches on scroll, resets after selection and installs the newly opened skin only', async () => {
    const scroll = mockRecommendationScroll()
    const installs = await openFirst(skins.length)
    const related = () => within(screen.getByRole('region', { name: zh['common.moreRecommendations'] }))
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
    const detail = within(screen.getByRole('main', { name: zh['common.detailContent'] }))
    expect(detail.getByRole('heading', { name: chosen.name.zh })).toBeTruthy()
    expect(cards()).toHaveLength(6)
    expect(scroll.watching(end())).toBe(true)
    expect(related().queryByRole('button', { name: `${chosen.name.zh} 界面预览` })).toBeNull()
    expect(installs).toEqual([])
    fireEvent.click(detail.getByRole('button', { name: zh['common.onlyInstall'] }))
    await waitFor(() => expect(installs).toEqual([chosen.id]))
  })

  it('shows all available recommendations without a button when IntersectionObserver is unavailable', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    await openFirst(10)
    const related = within(screen.getByRole('region', { name: zh['common.moreRecommendations'] }))
    expect(related.getAllByRole('article')).toHaveLength(9)
    expect(related.getByText('9 / 9')).toBeTruthy()
    expect(related.queryByRole('button', { name: /再看/ })).toBeNull()
  })

  it('does not render an empty section when no other skin is available', async () => {
    await openFirst(1)
    expect(screen.queryByRole('region', { name: zh['common.moreRecommendations'] })).toBeNull()
  })
})
