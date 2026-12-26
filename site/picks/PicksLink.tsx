import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import { ArrowRight, ArrowUpRight, CaretLeft, CaretRight, SquaresFour, X } from '@phosphor-icons/react'
import type { CatalogSkin } from '../../src/client/types.ts'
import { localizedSkinDescription } from '../../src/localized-copy.ts'
import { homeGuides, moreSkins, resolveGuides, type ResolvedGuide } from './guides.ts'
import { localizedSkinName } from '../messages.ts'
import { useSitePreferences } from '../preferences.tsx'
import { useCarouselTimer } from '../useCarouselTimer.ts'
import type { GuideCounter } from '../guide-analytics.ts'
import { GuidePrivacy, useGuideViews } from './guide-statistics.tsx'
import './picks-link.css'
import './new-themes.css'

interface PicksProps<T extends CatalogSkin> {
  skins: T[]
  onOpen: (id: string, guide: string) => void
  preview: (skin: T, shot?: string, onUnavailable?: () => void) => ReactNode
  detailOpen?: boolean
}

function GuideDirectory<T extends CatalogSkin>({ all, active, preview, select, dismiss }: {
  all: ResolvedGuide<T>[]
  active: string
  preview: PicksProps<T>['preview']
  select: (id: string) => void
  dismiss: () => void
}) {
  const lang = useSitePreferences().language === 'zh' ? 0 : 1
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    panel.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus()
    return () => panel.close()
  }, [])
  return <dialog className="guide-directory" ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => { if (event.target === event.currentTarget) dismiss() }}>
    <div className="guide-directory-content">
      <header>
        <h2 id={titleId}>{lang ? 'All guides' : '全部专题'}</h2>
        <button type="button" aria-label={lang ? 'Close' : '关闭'} onClick={dismiss}><X size={18} /></button>
      </header>
      <div className="guide-covers">
        {all.map(guide => <button type="button" key={guide.id} className="guide-cover guide-theme" data-guide={guide.id}
          aria-current={guide.id === active || undefined} aria-haspopup="dialog" onClick={() => select(guide.id)}>
          <strong>{guide.label[lang]}</strong>
          <CaretRight size={16} aria-hidden="true" />
          <span className="guide-cover-title">{guide.title[lang]}</span>
          <span className="guide-cover-thumbs" aria-hidden="true">{guide.entries.map(({ skin, shot }) =>
            <span className="guide-photo" key={skin.id} data-skin-id={skin.id}>{preview(skin, shot)}</span>)}</span>
        </button>)}
      </div>
    </div>
  </dialog>
}

function GuideList<T extends CatalogSkin>({ guide, skins, preview, onOpen, detailOpen, dismiss, back }: PicksProps<T> & {
  guide: ResolvedGuide<T>
  dismiss: () => void
  back?: () => void
}) {
  const { language } = useSitePreferences()
  const en = language === 'en'
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const selection = useRef<{ button: HTMLButtonElement; offset: number } | null>(null)

  // A native modal would cover the site's detail panel. Keep the list mounted
  // but out of the top layer until the user returns from the skin.
  useLayoutEffect(() => {
    const panel = dialog.current
    if (!panel || detailOpen) return
    panel.showModal()
    const previous = selection.current
    if (previous && list.current) {
      list.current.scrollTop = previous.offset
      previous.button.focus({ preventScroll: true })
    }
    return () => panel.close()
  }, [detailOpen])

  return <dialog className="guide-more guide-theme" data-guide={guide.id} ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => { if (event.target === event.currentTarget) dismiss() }}>
    <div className="guide-more-content">
      <header>
        {back && <button type="button" className="guide-back" aria-label={en ? 'Back to all guides' : '返回全部专题'} onClick={back}><CaretLeft size={18} /></button>}
        <h2 id={titleId}>{guide.label[en ? 1 : 0]}</h2>
        <span>{en ? `${skins.length} ${skins.length === 1 ? 'skin' : 'skins'}` : `${skins.length} 款`}</span>
        <button type="button" aria-label={en ? 'Close' : '关闭'} onClick={dismiss}><X size={18} /></button>
      </header>
      {back && <p className="guide-advice">{guide.advice[en ? 1 : 0]}</p>}
      <ul ref={list}>
        {skins.map(skin => {
          const name = localizedSkinName(skin, language)
          const pick = guide.entries.find(entry => entry.skin.id === skin.id)
          const description = pick?.caption[en ? 1 : 0] ?? localizedSkinDescription(skin.description, skin.localizedCopy, language)
          return <li key={skin.id}>
            <button type="button" data-skin-id={skin.id} onClick={event => {
              selection.current = { button: event.currentTarget, offset: list.current?.scrollTop ?? 0 }
              onOpen(skin.id, guide.id)
            }}>
              <span className="guide-more-photo">{preview(skin, pick?.shot)}</span>
              <span className="guide-more-copy">
                <strong title={name}>{name}</strong>
                <small>@{skin.author}</small>
                {description && <span title={description}>{description}</span>}
              </span>
              <CaretRight size={16} aria-hidden="true" />
            </button>
          </li>
        })}
      </ul>
    </div>
  </dialog>
}

const COVER_KEY = 'dsh-skin-market:guide-cover'

function requestedGuide() {
  return typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('guide')
}

function initialGuide(available: { id: string }[]) {
  const requested = requestedGuide()
  if (available.some(guide => guide.id === requested)) return requested
  if (!available.length) return null
  let previous: string | null = null
  try { previous = window.localStorage.getItem(COVER_KEY) } catch { /* Storage is optional. */ }
  const index = available.findIndex(guide => guide.id === previous)
  return available[(index + 1) % available.length]!.id
}

export function PicksLink<T extends CatalogSkin>({ skins, onOpen, preview, detailOpen, hidden, onListChange, counter }: PicksProps<T> & {
  counter?: GuideCounter
  hidden?: boolean
  onListChange?: (open: boolean) => void
}) {
  const { language } = useSitePreferences()
  const lang = language === 'zh' ? 0 : 1
  const [panel, setPanel] = useState<'directory' | 'collection' | 'more' | null>(null)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const privacyId = useId()
  const directoryButton = useRef<HTMLButtonElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [direction, setDirection] = useState(0)
  const gesture = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const [unavailable, setUnavailable] = useState(() => new Set<string>())
  const coverPreview = (skin: T, shot?: string) => preview(skin, shot, () => {
    setUnavailable(ids => ids.has(skin.id) ? ids : new Set([...ids, skin.id]))
  })
  const all = useMemo(() => resolveGuides(skins, unavailable), [skins, unavailable])
  const [visit] = useState(Date.now)
  const [guest, setGuest] = useState(requestedGuide)
  const available = useMemo(() => homeGuides(all, visit, guest), [all, visit, guest])
  const [active, setActive] = useState(() => initialGuide(available))
  const requested = useRef(requestedGuide())
  const coverSaved = useRef(false)
  useEffect(() => {
    // Back from a skin detail must keep the slide that opened it, even when
    // autoplay has moved on from the guide named in the original link.
    const restore = () => {
      const id = requestedGuide()
      if (id !== requested.current) {
        setPanel(null)
        setGuest(id)
        setActive(id)
      }
      requested.current = id
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const index = Math.max(0, available.findIndex(guide => guide.id === active))
  const current = available[index]
  const related = useMemo(() => current ? moreSkins(skins, current, unavailable) : [], [skins, current, unavailable])
  const directory = panel === 'directory'
  const collection = panel === 'collection'
  const expanded = !!current && !hidden && (directory || collection || (panel === 'more' && related.length > 0))
  const section = useRef<HTMLElement>(null)
  const [inView, setInView] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [touching, setTouching] = useState(false)
  const visible = !hidden && !!current
  const openTopic = (id: string) => {
    counter?.count(id, 'view')
    counter?.count(id, 'open')
  }
  useGuideViews(section, counter,
    !visible || detailOpen || privacyOpen ? null : directory ? 'directory' : expanded ? null : 'card',
    current?.id, all)
  useEffect(() => {
    // Opening a modal can move the pointer to its backdrop without a
    // mouseleave on the guide. Discard the old hover when it takes over.
    if (!visible || expanded || detailOpen) {
      setHovered(false)
      setFocused(false)
      setTouching(false)
      return
    }
    if (!section.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting))
    observer.observe(section.current)
    return () => observer.disconnect()
  }, [visible, expanded, detailOpen])
  useEffect(() => {
    if (coverSaved.current || !current || hidden || detailOpen) return
    coverSaved.current = true
    try { window.localStorage.setItem(COVER_KEY, current.id) } catch { /* Keep rotating in this tab. */ }
  }, [current, hidden, detailOpen])
  const autoplay = visible && available.length > 1 && inView && !expanded && !privacyOpen && !detailOpen && !hovered && !focused && !touching
  useCarouselTimer(autoplay, current?.id ?? '', () => {
    setDirection(1)
    setActive(available[(index + 1) % available.length]!.id)
  })
  useLayoutEffect(() => {
    if (!expanded || !onListChange) return
    onListChange(true)
    return () => onListChange(false)
  }, [expanded, onListChange])
  useEffect(() => {
    if (hidden || !current || (!directory && active && current.id !== active)) setPanel(null)
  }, [current, active, hidden, directory])
  const wrap = (target: number) => (target + available.length) % available.length
  const selectGuide = (id: string) => {
    setActive(id)
    const url = new URL(window.location.href)
    url.searchParams.set('guide', id)
    try {
      window.history.replaceState(window.history.state, '', url)
      requested.current = id
    } catch { /* The tabs work without URL writes. */ }
  }

  const change = (target: number) => {
    if (available.length < 2) return
    setDirection(Math.sign(target - index))
    selectGuide(available[wrap(target)]!.id)
  }

  if (!current || hidden) return null
  const renderSide = (step: -1 | 1) => {
    const neighbor = available[wrap(index + step)]!
    const next = step === 1
    const label = lang ? (next ? 'Next guide: ' : 'Previous guide: ') : (next ? '下一专题：' : '上一专题：')
    const Icon = next ? CaretRight : CaretLeft
    return <button type="button" className={`guide-side ${next ? 'guide-next' : 'guide-prev'}`}
      aria-label={label + neighbor.label[lang]} title={neighbor.label[lang]} onClick={() => change(index + step)}>
      <span className="guide-sheet guide-theme" data-guide={neighbor.id} aria-hidden="true" />
      <Icon size={19} weight="bold" aria-hidden="true" />
    </button>
  }
  const finishSwipe = (event: TouchEvent) => {
    const start = gesture.current
    gesture.current = null
    const end = event.changedTouches[0]
    if (!start || !end || event.touches.length || available.length < 2) return
    const dx = end.clientX - start.x
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(end.clientY - start.y) * 1.4) return
    swiped.current = true
    change(index + (dx < 0 ? 1 : -1))
  }
  const dismiss = () => {
    const trigger = panel === 'more' ? toggle : directoryButton
    setPanel(null)
    trigger.current?.focus({ preventScroll: true })
  }

  return <section className="picks" ref={section} aria-label={lang ? 'Skin guides' : '选款指南'}
    onMouseEnter={() => { if (!expanded && !detailOpen && !window.matchMedia?.('(hover: none)').matches) setHovered(true) }}
    onMouseLeave={() => setHovered(false)}
    onMouseDownCapture={() => setFocused(false)}
    onFocusCapture={event => setFocused(event.target.matches(':focus-visible'))}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
    onKeyDownCapture={() => setFocused(true)}
    onTouchStart={() => setTouching(true)}
    onTouchEnd={event => setTouching(event.touches.length > 0)}
    onTouchCancel={() => setTouching(false)}>
    <div className="picks-top">
      <span>{lang ? 'Skin guides' : '选款指南'}</span>
      <div role="group" aria-label={lang ? 'Choose a guide' : '选择专题'} onKeyDown={event => {
        if (event.altKey || event.metaKey || event.ctrlKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
        event.preventDefault()
        const buttons = [...event.currentTarget.querySelectorAll('button')]
        const target = buttons.indexOf(event.target as HTMLButtonElement) + (event.key === 'ArrowLeft' ? -1 : 1)
        change(target)
        buttons[wrap(target)]?.focus()
      }}>
        {available.map((guide, i) => <button type="button" className="sort-option" key={guide.id} aria-pressed={current.id === guide.id}
          onClick={() => change(i)}>{guide.label[lang]}</button>)}
      </div>
      {counter?.available && <button type="button" className="sort-option guide-info" aria-expanded={privacyOpen}
        aria-controls={privacyId} onClick={() => setPrivacyOpen(open => !open)}>
        {lang ? 'Privacy' : '统计与隐私'}
      </button>}
      {all.length > 1 && <button type="button" className="sort-option guide-all" ref={directoryButton} aria-haspopup="dialog"
        aria-expanded={directory || collection} onClick={() => { setPrivacyOpen(false); setPanel('directory') }}>
        <SquaresFour size={15} aria-hidden="true" />{lang ? 'All guides' : '全部专题'}
      </button>}
    </div>
    {counter?.available && <div hidden={!privacyOpen} id={privacyId}><GuidePrivacy counter={counter} /></div>}
    <span aria-live={autoplay ? 'off' : 'polite'} className="visually-hidden">{current.label[lang]} · {current.title[lang]}</span>
    <div className="guide-deck" data-direction={direction} data-stacked={available.length > 1}
      onPointerDown={() => { swiped.current = false }}
      onTouchStart={event => {
        const first = event.touches[0]
        gesture.current = first && event.touches.length === 1 ? { x: first.clientX, y: first.clientY } : null
      }}
      onTouchCancel={() => { gesture.current = null }} onTouchEnd={finishSwipe}
      onClickCapture={event => {
        // A swipe starting on a preview must not also open that skin.
        if (swiped.current && event.detail) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}>
      {available.length > 1 && renderSide(-1)}
      <div className="guide guide-theme" key={current.id} data-guide={current.id}>
        <div className="guide-copy">
          <h2>{current.title[lang]}</h2>
          <p>{current.advice[lang]}</p>
          {related.length > 0 && <button className="guide-toggle" type="button" ref={toggle}
            aria-haspopup="dialog" aria-expanded={panel === 'more' && !detailOpen} onClick={() => {
              openTopic(current.id)
              setPanel('more')
            }}>
            {lang ? 'View more' : '查看更多'} <ArrowRight size={15} aria-hidden="true" />
          </button>}
        </div>
        {current.entries.map(({ skin, caption, shot }) => <button type="button" key={skin.id} onClick={() => onOpen(skin.id, current.id)}>
          <span className="guide-photo" data-skin-id={skin.id}>{coverPreview(skin, shot)}</span>
          <strong>{localizedSkinName(skin, language)} <ArrowUpRight size={14} aria-hidden="true" /></strong>
          <small>{caption[lang]}</small>
        </button>)}
      </div>
      {available.length > 1 && renderSide(1)}
    </div>
    {expanded && directory && !detailOpen && <GuideDirectory all={all} active={current.id} preview={coverPreview}
      select={id => {
        openTopic(id)
        setGuest(id)
        selectGuide(id)
        setPanel('collection')
      }} dismiss={dismiss} />}
    {expanded && !directory && <GuideList key={current.id} guide={current}
      skins={collection ? [...current.entries.map(entry => entry.skin), ...related] : related}
      preview={preview} onOpen={onOpen} detailOpen={detailOpen} dismiss={dismiss}
      back={collection ? () => setPanel('directory') : undefined} />}
  </section>
}
