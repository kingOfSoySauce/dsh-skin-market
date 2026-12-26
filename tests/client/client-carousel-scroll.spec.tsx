// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', async () => (await import('../fixtures/client-market.tsx')).createPrimitivesMock())

import { SkinMarketSection } from '../../src/client/SkinMarketSection.tsx'
import { registerMarketTestDom, skin, zh } from '../fixtures/client-market.tsx'
import { stubMarketFetch } from '../fixtures/market-host.ts'

registerMarketTestDom()
afterEach(() => { vi.useRealTimers() })

async function openGallery(reduceMotion = false) {
  const screenshots = ['home', 'chat', 'settings'].map(view => `https://example.com/${view}.png`)
  stubMarketFetch(async url => url.endsWith('/catalog') ? { skins: [{ ...skin, screenshots }] } : { skins: [] })
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduceMotion && query.includes('prefers-reduced-motion') }))
  render(<SkinMarketSection t={key => key} />)
  const card = await screen.findByRole('button', { name: '测试皮肤 界面预览' })
  vi.useFakeTimers()
  fireEvent.click(card)
  const detail = screen.getByRole('main', { name: zh['common.detailContent'] })
  const strip = within(detail).getByLabelText(zh['common.screenshotSelection'])
  const buttons = within(strip).getAllByRole('button')
  // The recommendations are in view, with the entire gallery above the viewport.
  detail.scrollTop = 2183
  const revealAncestor = vi.fn(() => { detail.scrollTop = 0 })
  const scrollBy = vi.fn(({ left }: ScrollToOptions) => { strip.scrollLeft += left ?? 0 })
  Object.defineProperties(strip, { scrollWidth: { value: 352 }, clientWidth: { value: 240 }, scrollBy: { value: scrollBy } })
  strip.getBoundingClientRect = () => ({ left: 100, right: 340, top: -1400 } as DOMRect)
  buttons.forEach((button, i) => {
    button.scrollIntoView = revealAncestor
    button.getBoundingClientRect = () => {
      const left = 100 + i * 120 - strip.scrollLeft
      return { left, right: left + 112, top: -1400 } as DOMRect
    }
  })
  return { detail, strip, buttons, scrollBy, revealAncestor }
}

const tick = () => act(() => { vi.advanceTimersByTime(5600) })

describe('client screenshot carousel scrolling', () => {
  it('only pans the thumbnail strip when autoplay crosses its edge, even when wrapping to the first shot', async () => {
    const { detail, buttons, scrollBy, revealAncestor } = await openGallery()
    tick()
    expect(buttons[1].dataset.selected).toBe('true')
    expect(scrollBy).not.toHaveBeenCalled()
    expect(detail.scrollTop).toBe(2183)
    tick()
    expect(buttons[2].dataset.selected).toBe('true')
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 112, behavior: 'smooth' })
    tick()
    expect(buttons[0].dataset.selected).toBe('true')
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -112, behavior: 'smooth' })
    expect(revealAncestor).not.toHaveBeenCalled()
    expect(detail.scrollTop).toBe(2183)
  })

  it('keeps manual navigation functional without animation when reduced motion is requested', async () => {
    const { detail, strip, buttons, revealAncestor } = await openGallery(true)
    tick()
    expect(buttons[0].dataset.selected).toBe('true')
    fireEvent.click(within(detail).getByRole('button', { name: zh['common.previous'] }))
    expect(buttons[2].dataset.selected).toBe('true')
    expect(strip.scrollLeft).toBe(112)
    fireEvent.click(within(detail).getByRole('button', { name: zh['common.next'] }))
    expect(strip.scrollLeft).toBe(0)
    fireEvent.click(buttons[1])
    expect(buttons[1].dataset.selected).toBe('true')
    expect(revealAncestor).not.toHaveBeenCalled()
    expect(detail.scrollTop).toBe(2183)
  })
})
