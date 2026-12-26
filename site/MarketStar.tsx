import { useEffect, useRef, useState } from 'react'
import { X } from '@phosphor-icons/react'
import { StarIcon } from '@primer/octicons-react'
import { useSitePreferences } from './preferences.tsx'
import { MARKET_REPOSITORY } from './prompts.ts'
import './market-star.css'

const SHOWN = 'dsh-skin-market:star-invitation-shown'

function canInvite() {
  try { return window.localStorage.getItem(SHOWN) === null }
  catch { return false }
}

interface MarketStarProps {
  detailId?: string
  blocked: boolean
  cards: readonly { id: string }[]
}

export function MarketStar({ detailId, blocked, cards }: MarketStarProps) {
  const { language } = useSitePreferences()
  const [phase, setPhase] = useState<'tracking' | 'ready' | 'shown' | 'done'>(() => canInvite() ? 'tracking' : 'done')
  const [foreground, setForeground] = useState(() => typeof document !== 'undefined' && !document.hidden)
  const details = useRef(new Set<string>())
  const seen = useRef(new Set<string>())
  const onList = foreground && !blocked && !detailId
  const done = phase === 'done'

  useEffect(() => {
    if (done) return
    const visibility = () => setForeground(!document.hidden)
    const storage = (event: StorageEvent) => {
      if (event.key === SHOWN && event.newValue !== null) setPhase('done')
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('storage', storage)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('storage', storage)
    }
  }, [done])

  useEffect(() => {
    if (phase !== 'tracking' || !foreground || !detailId) return
    details.current.add(detailId)
    if (details.current.size >= 3) setPhase('ready')
  }, [detailId, foreground, phase])

  useEffect(() => {
    if (phase !== 'tracking' || !onList || !cards.length || typeof IntersectionObserver === 'undefined') return
    const ids = new Set(cards.map(card => card.id))
    let active = true
    const observer = new IntersectionObserver(entries => {
      if (!active || document.hidden) return
      for (const entry of entries) {
        const id = entry.target.getAttribute('data-skin-id')
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5 && id && ids.has(id)) {
          seen.current.add(id)
          observer.unobserve(entry.target)
        }
      }
      if (seen.current.size >= 30) setPhase('ready')
    }, { threshold: 0.5 })
    for (const card of document.querySelectorAll<HTMLElement>('.skin-grid .feed-card[data-skin-id]')) {
      const id = card.dataset.skinId
      if (id && ids.has(id) && !seen.current.has(id)) observer.observe(card)
    }
    return () => { active = false; observer.disconnect() }
  }, [cards, onList, phase])

  useEffect(() => {
    if (phase !== 'ready' || !onList) return
    let timer: number
    const pause = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (document.hidden) return
        // Recheck after the pause in case another tab has already shown it.
        if (!canInvite()) return setPhase('done')
        try {
          window.localStorage.setItem(SHOWN, 'true')
          setPhase(window.localStorage.getItem(SHOWN) === 'true' ? 'shown' : 'done')
        } catch { setPhase('done') }
      }, 900)
    }
    pause()
    window.addEventListener('scroll', pause, { passive: true })
    return () => { window.clearTimeout(timer); window.removeEventListener('scroll', pause) }
  }, [onList, phase])

  useEffect(() => {
    if (phase !== 'shown') return
    if (!onList) return setPhase('done')
    const dismiss = (event: KeyboardEvent) => { if (event.key === 'Escape') setPhase('done') }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [onList, phase])

  if (phase !== 'shown' || !onList) return null
  const en = language === 'en'
  return <aside className="market-star" aria-live="polite">
    <span>{en ? 'Enjoying Skin Market?' : '喜欢皮肤市场？'}</span>
    <a className="button outline" href={MARKET_REPOSITORY} target="_blank" rel="noopener noreferrer" onClick={() => setPhase('done')}>
      <StarIcon size={15} aria-hidden="true" />{en ? 'Star on GitHub' : '去 GitHub 点个 Star'}
    </a>
    <button type="button" aria-label={en ? 'Dismiss Star invitation' : '关闭 Star 邀请'} onClick={() => setPhase('done')}>
      <X size={16} aria-hidden="true" />
    </button>
  </aside>
}
