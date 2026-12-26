import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import { ArrowRight, ArrowUpRight, CaretLeft, CaretRight, X } from '@phosphor-icons/react'
import { getCatalogScreenshotUrls, hasCatalogPreview } from '../../src/catalog-order.ts'
import type { CatalogSkin } from '../../src/client/types.ts'
import { localizedSkinDescription } from '../../src/localized-copy.ts'
import { matchesGuide, type GuideId } from '../../src/style-filters.ts'
import { localizedSkinName } from '../messages.ts'
import { useSitePreferences } from '../preferences.tsx'
import { useCarouselTimer } from '../useCarouselTimer.ts'
import './picks-link.css'

interface Guide {
  id: GuideId
  label: [string, string]
  title: [string, string]
  advice: [string, string]
  choices: [id: string, zh: string, en: string, shot?: RegExp][]
}

export const guides: Guide[] = [
  {
    id: 'glass',
    label: ['玻璃与壁纸', 'Glass'],
    title: ['想让背景动起来？', 'How much motion?'],
    advice: ['喜欢海浪，先看 Open Sea。想让文字更清楚，试试能调磨砂强度或分区透明度的两款。', 'Start with Open Sea for moving waves. For a quieter backdrop, try adjusting blur or panel opacity.'],
    choices: [
      ['d-dev0101.open-sea-skin', '调波浪、日照和昼夜变化', 'Waves and daylight controls', /open-sea-harness-cover\.png$/],
      ['wyh66666666.dsh-transparent-ui-plugin', '给自己的壁纸加一层磨砂', 'Add frost to a custom wallpaper', /\/2\.png$/],
      ['mantonlove.dsh-prism-plugin', '六个区域分别调透明度', 'Set opacity for six areas'],
    ],
  },
  {
    id: 'code',
    label: ['读代码', 'Coding'],
    title: ['代码多，还是日志多？', 'Code or logs?'],
    advice: ['读代码先比较注释和关键字的颜色。工具输出太长时，可以把思考过程和调用记录折起来。', 'Check how keywords stand out from comments. For long logs, look for collapsible reasoning and tool calls.'],
    choices: [
      ['formalistblue.dsh-everforest', '深浅两套，三档对比强度', 'Light and dark, three contrast levels'],
      ['featherhunter.dsh-opencode-palette', '按色系选色，字体单独调', 'Pick colors and fonts separately'],
      ['jiangnanquan.dsh-ux', '紧凑排版，折叠工具调用', 'Compact layout with foldable calls'],
    ],
  },
  {
    id: 'retro',
    label: ['千禧桌面', 'Retro'],
    title: ['回到拨号上网的年代', 'Dial-up days'],
    advice: ['从任务栏到聊天窗口，想换哪一层？最后一款会插入虚构广告和弹窗，适合尝鲜。', 'Choose between a desktop, an old chat window or a portal. The last one adds fictional ads and pop-ups.'],
    choices: [
      ['samizuhm.dsh-client-ui-theme-xp', '蓝色任务栏和多窗口桌面', 'Blue taskbar and desktop windows'],
      ['laplaceyoung.dsh-qq2006', '把对话装进老版聊天窗口', 'A classic messenger window'],
      ['nagi-ovo.dsh-ads', '可关闭的仿门户广告', 'Dismissible mock portal ads'],
    ],
  },
  {
    id: 'industrial',
    label: ['工业风', 'Industrial'],
    title: ['工业风也有轻重之分', 'A touch of industry'],
    advice: ['只想换个切角边框，选莱茵生命。喜欢强烈色块或整套终端布局，再看另外两款。', 'Try Rhine for subtle cut corners. For a bigger change, compare bold color blocks with a full terminal layout.'],
    choices: [
      ['respawn.id.dsh.rhine.splash', '开屏和边框可独立开关', 'Separate splash and border toggles', /home-light\.png$/],
      ['yasneg616.marathon-like-deepseek-harness-skin', '硬边色块配每日用量图', 'Bold blocks and a daily usage chart'],
      ['ash-qw.dsh-theme-prts', '整套设施终端，可减少动效', 'Terminal layout with reduced motion'],
    ],
  },
]

function moreSkins<T extends CatalogSkin>(skins: T[], guide: Guide, featured: T[]): T[] {
  const ids = new Set(featured.map(item => item.id))
  const packages = new Set(featured.map(item => item.package))
  const authors = new Set(featured.map(item => item.author.toLowerCase()))
  const ranked = skins.flatMap(skin => {
    if (!matchesGuide(skin, guide.id) || !hasCatalogPreview(skin)) return []
    const images = getCatalogScreenshotUrls(skin)
    if (!images.some(image => /^https?:\/\//i.test(image))) return []
    const quality = Number(skin.review?.compatibility === 'verified')
      + Number(skin.review?.installation === 'verified') + Number(skin.health?.scan?.result === 'pass')
      + Number(images.length > 1)
    return [{ skin, quality }]
  }).sort((a, b) => b.quality - a.quality)

  // Give each creator one place before showing more work by the same author.
  const first: T[] = [], rest: T[] = []
  for (const { skin } of ranked) {
    if (ids.has(skin.id) || packages.has(skin.package)) continue
    ids.add(skin.id)
    packages.add(skin.package)
    const author = skin.author.toLowerCase()
    if (authors.has(author)) rest.push(skin)
    else first.push(skin)
    authors.add(author)
  }
  return first.concat(rest)
}

interface PicksProps<T extends CatalogSkin> {
  skins: T[]
  onOpen: (id: string) => void
  preview: (skin: T, shot?: RegExp) => ReactNode
  detailOpen?: boolean
}

function GuideList<T extends CatalogSkin>({ guide, skins, preview, onOpen, detailOpen, dismiss }: PicksProps<T> & {
  guide: Guide
  dismiss: () => void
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
        <h2 id={titleId}>{guide.label[en ? 1 : 0]}</h2>
        <span>{en ? `${skins.length} ${skins.length === 1 ? 'skin' : 'skins'}` : `${skins.length} 款`}</span>
        <button type="button" aria-label={en ? 'Close' : '关闭'} onClick={dismiss}><X size={18} /></button>
      </header>
      <ul ref={list}>
        {skins.map(skin => {
          const name = localizedSkinName(skin, language)
          const description = localizedSkinDescription(skin.description, skin.localizedCopy, language)
          return <li key={skin.id}>
            <button type="button" data-skin-id={skin.id} onClick={event => {
              selection.current = { button: event.currentTarget, offset: list.current?.scrollTop ?? 0 }
              onOpen(skin.id)
            }}>
              <span className="guide-more-photo">{preview(skin)}</span>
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

function initialGuide(available: Guide[]) {
  const requested = requestedGuide()
  if (available.some(guide => guide.id === requested)) return requested
  if (!available.length) return null
  let previous: string | null = null
  try { previous = window.localStorage.getItem(COVER_KEY) } catch { /* Storage is optional. */ }
  const index = available.findIndex(guide => guide.id === previous)
  return available[(index + 1) % available.length]!.id
}

export function PicksLink<T extends CatalogSkin>({ skins, onOpen, preview, detailOpen, hidden, onListChange }: PicksProps<T> & {
  hidden?: boolean
  onListChange?: (open: boolean) => void
}) {
  const { language } = useSitePreferences()
  const lang = language === 'zh' ? 0 : 1
  const [openGuide, setOpenGuide] = useState<GuideId | null>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [direction, setDirection] = useState(0)
  const gesture = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const available = useMemo(() => guides.flatMap(guide => {
    const entries = guide.choices.flatMap(([id, zh, en, shot]) => {
      const skin = skins.find(s => s.id === id)
      return skin && skin.health?.scan?.result !== 'fail' ? [{ skin, caption: lang ? en : zh, shot }] : []
    })
    // Hide a whole guide if a delisting would invalidate its comparison.
    return entries.length === guide.choices.length ? [{ ...guide, entries }] : []
  }), [skins, lang])
  const [active, setActive] = useState(() => initialGuide(available))
  const requested = useRef(requestedGuide())
  const coverSaved = useRef(false)
  useEffect(() => {
    // Back from a skin detail must keep the slide that opened it, even when
    // autoplay has moved on from the guide named in the original link.
    const restore = () => {
      const id = requestedGuide()
      if (id !== requested.current) setActive(id)
      requested.current = id
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const index = Math.max(0, available.findIndex(guide => guide.id === active))
  const current = available[index]
  const related = useMemo(() => current ? moreSkins(skins, current, current.entries.map(item => item.skin)) : [], [skins, current])
  const expanded = !hidden && related.length > 0 && openGuide === current?.id
  const section = useRef<HTMLElement>(null)
  const [inView, setInView] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [touching, setTouching] = useState(false)
  const visible = !hidden && !!current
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
  const autoplay = visible && available.length > 1 && inView && !expanded && !detailOpen && !hovered && !focused && !touching
  useCarouselTimer(autoplay, current?.id ?? '', () => {
    setDirection(1)
    setActive(available[(index + 1) % available.length]!.id)
  })
  useLayoutEffect(() => {
    if (!expanded || !onListChange) return
    onListChange(true)
    return () => onListChange(false)
  }, [expanded, onListChange])
  useEffect(() => { setOpenGuide(null) }, [current?.id, hidden])
  const wrap = (target: number) => (target + available.length) % available.length
  const change = (target: number) => {
    if (available.length < 2) return
    const id = available[wrap(target)]!.id
    setDirection(Math.sign(target - index))
    setActive(id)
    const url = new URL(window.location.href)
    url.searchParams.set('guide', id)
    try {
      window.history.replaceState(window.history.state, '', url)
      requested.current = id
    } catch { /* The tabs work without URL writes. */ }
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
    setOpenGuide(null)
    toggle.current?.focus({ preventScroll: true })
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
    </div>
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
            aria-haspopup="dialog" aria-expanded={expanded && !detailOpen} onClick={() => setOpenGuide(current.id)}>
            {lang ? 'View more' : '查看更多'} <ArrowRight size={15} aria-hidden="true" />
          </button>}
        </div>
        {current.entries.map(({ skin, caption, shot }) => <button type="button" key={skin.id} onClick={() => onOpen(skin.id)}>
          <span className="guide-photo">{preview(skin, shot)}</span>
          <strong>{localizedSkinName(skin, language)} <ArrowUpRight size={14} aria-hidden="true" /></strong>
          <small>{caption}</small>
        </button>)}
      </div>
      {available.length > 1 && renderSide(1)}
    </div>
    {expanded && <GuideList guide={current} skins={related} preview={preview} onOpen={onOpen}
      detailOpen={detailOpen} dismiss={dismiss} />}
  </section>
}
