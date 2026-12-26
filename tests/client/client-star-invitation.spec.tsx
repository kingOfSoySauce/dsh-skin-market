// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', async () => (await import('../fixtures/client-market.tsx')).createPrimitivesMock())

import { SkinMarketSection } from '../../src/client/SkinMarketSection.tsx'
import { REGISTRY_REPOSITORY } from '../../src/client/submission.ts'
import type { Operation, RuntimeSkin } from '../../src/client/types.ts'
import { dshRuntime, openSkinCard, registerMarketTestDom, skin, zh } from '../fixtures/client-market.tsx'
import { stubMarketFetch } from '../fixtures/market-host.ts'

registerMarketTestDom()

const invitationKey = 'dsh-skin-market:star-invitation-shown'
const star = { name: zh['market.starOnGithub'] }

function serveActivation(result: Partial<RuntimeSkin> = {}, receipt: Partial<Operation> = {}, active = false) {
  return stubMarketFetch((url, init) => {
    if (url.endsWith('/catalog')) return { skins: [skin] }
    if (url.endsWith('/state')) return { hostKind: 'dsh', runtime: dshRuntime, skins: [{
      skinId: skin.id, installation: 'installed', installedVersion: '1.0.0', updateAvailable: false, primary: active,
      activation: active ? 'active' : 'inactive', ...(active && result),
    }] }
    if (url.endsWith('/activate') && init?.method === 'POST') {
      active = true
      return { operationId: 'activate' }
    }
    if (url.endsWith('/operations/activate')) return { id: 'activate', kind: 'activate', skinId: skin.id, phase: 'done', ...receipt }
    return { updateAvailable: false }
  })
}

describe('optional GitHub invitation after using a skin', () => {
  it('does not ask on initial load with an active skin', async () => {
    serveActivation({}, {}, true)
    render(<SkinMarketSection t={key => key} />)
    await screen.findAllByText('使用中')
    expect(screen.queryByRole('button', star)).toBeNull()
    expect(localStorage.getItem(invitationKey)).toBeNull()
  })

  it.each(['throws', 'silently ignores writes'])('keeps a successful activation quiet when storage %s', async failure => {
    serveActivation()
    const save = Storage.prototype.setItem
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === invitationKey) {
        if (failure === 'throws') throw new Error('Storage disabled')
        return
      }
      save.call(this, key, value)
    })
    try {
      render(<SkinMarketSection t={key => key} />)
      fireEvent.click((await screen.findAllByRole('button', { name: '使用' }))[0])
      await screen.findAllByText('使用中')
      expect(write).toHaveBeenCalledWith(invitationKey, 'true')
      expect(localStorage.getItem(invitationKey)).toBeNull()
      expect(screen.queryByRole('button', star)).toBeNull()
      expect(screen.queryByRole('alert')).toBeNull()
    } finally { write.mockRestore() }
  })

  it('shows one non-modal invitation, persists only a flag and honors dismissal across mounts', async () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)
    for (const first of [true, false]) {
      serveActivation()
      const view = render(<SkinMarketSection t={key => key} />)
      fireEvent.click((await screen.findAllByRole('button', { name: '使用' }))[0])
      await screen.findAllByText('使用中')
      if (first) {
        await screen.findByRole('button', star)
        expect(screen.queryByRole('dialog')).toBeNull()
        expect(localStorage.getItem(invitationKey)).toBe('true')
        fireEvent.click(screen.getByRole('button', { name: zh['market.dismissStarInvitation'] }))
      }
      expect(screen.queryByRole('button', star)).toBeNull()
      expect(open).not.toHaveBeenCalled()
      view.unmount()
    }
  })

  it('waits for the live module, then opens only the market repository on an explicit click', async () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)
    serveActivation({ clientModule: true })
    let phase: 'loading' | 'active' = 'loading'
    let notify!: () => void
    render(<SkinMarketSection t={key => key} clientRuntime={{
      setActive: async () => true, probeActive: () => phase, probeSyncing: () => false,
      observe: listener => { notify = listener; return () => undefined },
    }} />)
    await openSkinCard()
    fireEvent.click(screen.getByRole('button', { name: '使用' }))
    await screen.findAllByText(zh['common.loadingState'])
    expect(screen.queryByRole('button', star)).toBeNull()
    expect(localStorage.getItem(invitationKey)).toBeNull()
    phase = 'active'
    act(() => notify())
    const button = await screen.findByRole('button', star)
    expect(open).not.toHaveBeenCalled()
    fireEvent.click(button)
    expect(open).toHaveBeenCalledExactlyOnceWith(REGISTRY_REPOSITORY, '_blank', 'noopener,noreferrer')
    expect(screen.queryByRole('button', star)).toBeNull()
  })

  it.each([
    ['failed', {}, { phase: 'failed' }],
    ['cancelled', {}, { phase: 'cancelled' }],
    ['pending restart', { activation: 'restart-required' }, {}],
    ['host restart receipt', {}, { restartRequired: true }],
    ['unconfirmed module', { clientModule: true }, {}],
    ['unavailable', { activation: 'unavailable' }, {}],
    ['unconfirmed host', { selectionHostApplied: false }, {}],
    ['different operation target', {}, { skinId: 'other' }],
  ] as const)('never invites for %s', async (_reason, state, operation) => {
    serveActivation(state, operation)
    render(<SkinMarketSection t={key => key} />)
    const use = (await screen.findAllByRole('button', { name: '使用' }))[0]
    await act(async () => { fireEvent.click(use) })
    expect(screen.queryByRole('button', star)).toBeNull()
    expect(localStorage.getItem(invitationKey)).toBeNull()
  })
})
