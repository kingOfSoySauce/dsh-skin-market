import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeft, Check, Copy, DownloadSimpleIcon, GithubLogo, MagnifyingGlass, Moon, Sun, Translate, X } from '@phosphor-icons/react'
import { StarFillIcon, StarIcon } from '@primer/octicons-react'
import { CatalogLoadError, fetchLiveCatalog, fetchLiveCatalogWithFallback, REMOTE_CATALOG_URL, REMOTE_STAR_CURVES_URL } from './catalog.ts'
import { curveDayLabel, curveEntry, parseStarCurves, sparklineGeometry } from '../src/star-curves.ts'
import { comparePublicCatalogOrder, shouldRenderPublicPreview } from './catalog-order.ts'
import type { CatalogSort } from '../src/catalog-order.ts'
import { getCatalogListScreenshot, getCatalogScreenshotUrls, usesMarketScreenshots } from '../src/catalog-order.ts'
import { generatedMediaFor, generatedMediaManifestUrl, generatedMediaUrl, hasGeneratedMediaBase, parseGeneratedMediaManifest, previewSourceCandidates, setGeneratedMediaSources } from '../src/media-preview.ts'
import { useLazyMedia } from '../src/media-visibility.ts'
import { RelatedSkins } from '../src/client/RelatedSkins.tsx'
import type { CatalogSkin } from '../src/client/types.ts'
import { MARKET_CLI_COMMAND, MARKET_DESKTOP_INPUT, MARKET_PUBLIC_URL, MARKET_REPOSITORY, marketPrompt, skinDesktopInput, skinPrompt, skinWebCommandGroups } from './prompts.ts'
import type { InstallCommandGroup } from '../src/client/submission.ts'
import { githubRepoLabel } from '../src/display-title.ts'
import { localizedSkinDescription } from '../src/localized-copy.ts'
import { createRecommender } from '../src/recommendations.ts'
import { searchDiscovery, type SearchScope } from '../src/catalog-search.ts'
import { SitePreferencesProvider, useSitePreferences, type SiteTheme } from './preferences.tsx'
import { localizedSkinName, type MessageKey, type SiteLanguage, type SiteTranslator } from './messages.ts'
import { liveStars, withLiveReading, type LiveStarLoader, type LiveStarReading } from './live-stars.ts'
import { closeSiteSkin, DEFAULT_SITE_VIEW, pushSiteSkin, readSiteSkin, readSiteView, writeSiteView, SITE_VIEW_CATEGORIES, type SiteViewCategory, type SiteViewState } from './view-state.ts'
import { shareUrl, skinSharePath } from './share.ts'
import { CopyLink } from './CopyLink.tsx'
import { MarketStar } from './MarketStar.tsx'
import { StyleOptions, useStyleFilter, type StyleOptionsProps } from '../src/client/StyleOptions.tsx'
import { createGuideCounter } from './guide-analytics.ts'
import { GuidePrivacy, useGuideViews } from './picks/guide-statistics.tsx'
import { PicksLink } from './picks/PicksLink.tsx'
import { useCarouselTimer } from './useCarouselTimer.ts'
import './site.css'
import '../src/client/media-hover.module.css'

interface Skin extends CatalogSkin {
  featuredRank: number
  starsSnapshot: number
  updatedAt: string
}

function starTime(value: number, language: SiteLanguage): string {
  return new Date(value).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function starsTitle(skin: Skin, live: LiveStarReading | undefined, t: SiteTranslator, language: SiteLanguage): string | undefined {
  if (live !== undefined) return t('skin.starsLive', { date: starTime(live.observedAt, language) })
  const snapshotAt = Date.parse(skin.starsUpdatedAt)
  return Number.isFinite(snapshotAt) ? t('skin.starsSnapshot', { date: starTime(snapshotAt, language) }) : undefined
}

const FEED_COMPACT_EXIT_OFFSET = 16
// Typing should not spend a history operation per keystroke: WebKit throttles
// replaceState and a throttled call must not be able to break rendering.
const VIEW_URL_QUERY_SYNC_MS = 180
const CATALOG_SORTS: readonly CatalogSort[] = ['heat', 'stars', 'latest']
const CATALOG_SORT_MESSAGE_KEYS: Record<CatalogSort, MessageKey> = { heat: 'sort.heat', stars: 'sort.stars', latest: 'sort.latest' }
const MARKET_CATEGORY_MESSAGE_KEYS: Record<SiteViewCategory, MessageKey> = { skin: 'category.skin', pet: 'category.pet', player: 'category.player', splash: 'category.splash' }
const LANGUAGE_OPTIONS: readonly { value: SiteLanguage; label: MessageKey }[] = [
  { value: 'zh', label: 'preferences.language.zh' },
  { value: 'en', label: 'preferences.language.en' },
]
const THEME_OPTIONS: readonly { value: SiteTheme; label: MessageKey; description?: MessageKey }[] = [
  { value: 'auto', label: 'preferences.theme.auto', description: 'preferences.theme.description.auto' },
  { value: 'light', label: 'preferences.theme.light' },
  { value: 'dark', label: 'preferences.theme.dark' },
]


function StarSpark({ values, from, live, title, language }: { values: number[] | undefined; from: number | undefined; live?: LiveStarReading; title?: string; language: string }) {
  const VIEW_W = 1000
  const VIEW_H = 100
  const LABEL = 10
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const series = useMemo(
    () => values === undefined || from === undefined ? undefined : withLiveReading(values, from, live),
    [values, from, live],
  )
  const geometry = useMemo(
    () => series === undefined ? undefined : sparklineGeometry(series, VIEW_W - LABEL, VIEW_H),
    [series],
  )
  const [hovered, setHovered] = useState<number | null>(null)
  if (geometry === undefined || series === undefined) return null
  const current = series[series.length - 1]
  const active = hovered === null ? undefined : geometry.points[hovered]
  const activeValue = active === undefined ? undefined : Math.round(active.value)
  // The fill stops at the last sample, straight down to the baseline.
  const area = `${geometry.d} L${geometry.end.x} ${VIEW_H} L${geometry.points[0].x} ${VIEW_H} Z`
  return <figure className="skin-spark">
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`stars 从 ${series[0]} 涨到 ${current}`}
      onMouseMove={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        const x = ((event.clientX - rect.left) / rect.width) * VIEW_W
        let best = 0
        for (let index = 1; index < geometry.points.length; index += 1) {
          if (Math.abs(geometry.points[index].x - x) < Math.abs(geometry.points[best].x - x)) best = index
        }
        setHovered(best)
      }}
      onMouseLeave={() => setHovered(null)}
    >
      <defs>
        <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="skin-spark-fill-top" />
          <stop offset="78%" className="skin-spark-fill-mid" />
          <stop offset="100%" className="skin-spark-fill-end" />
        </linearGradient>
      </defs>
      <path className="skin-spark-area" d={area} fill={`url(#${uid}-fill)`} />
      <path className="skin-spark-line" d={geometry.d} vectorEffect="non-scaling-stroke" />
    </svg>
    <span
      className="skin-spark-end"
      style={{ left: `${(geometry.end.x / VIEW_W) * 100}%`, top: `${(geometry.end.y / VIEW_H) * 100}%` }}
      title={title}
    >{current}<StarFillIcon size={12} aria-hidden="true" /></span>
    {active !== undefined && from !== undefined && activeValue !== undefined && <span
      className="skin-spark-tip"
      style={{ left: `${(active.x / VIEW_W) * 100}%`, top: `${(active.y / VIEW_H) * 100}%` }}
    >{curveDayLabel(from, geometry.dayOf(active.ratio), language)} · {activeValue}</span>}
  </figure>
}

function BrandMark() {
  return <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="DSH 皮肤市场" />
}

function terminalMessageKey(key: string): MessageKey | undefined {
  if (key === 'posix') return 'install.terminal.posix'
  if (key === 'powershell') return 'install.terminal.powershell'
  if (key === 'cmd') return 'install.terminal.cmd'
  return undefined
}

function ControlPopover({ width, children }: { width: number; children: ReactNode }) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const [alignment, setAlignment] = useState<'center' | 'start' | 'end'>('center')

  useLayoutEffect(() => {
    const updateAlignment = () => {
      const wrapper = wrapperRef.current
      if (wrapper === null) return
      const rect = wrapper.getBoundingClientRect()
      const centeredLeft = rect.left + (rect.width - width) / 2
      const next = centeredLeft < 8 ? 'start' : centeredLeft + width > window.innerWidth - 8 ? 'end' : 'center'
      setAlignment(current => current === next ? current : next)
    }
    updateAlignment()
    window.addEventListener('resize', updateAlignment)
    return () => window.removeEventListener('resize', updateAlignment)
  }, [width])

  return <div className="control-popover-wrap" ref={wrapperRef} data-popover-align={alignment}>{children}</div>
}

function SitePreferencesControls() {
  const { language, theme, resolvedTheme, t, setLanguage, setTheme } = useSitePreferences()
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'
  const themeIcon = resolvedTheme === 'dark' ? <Sun size={16} weight="regular" aria-hidden="true" /> : <Moon size={16} weight="regular" aria-hidden="true" />
  const selectedTheme = THEME_OPTIONS.find(option => option.value === theme) ?? THEME_OPTIONS[0]!
  return <div className="site-preferences" role="group" aria-label={t('preferences.group')}>
    <ControlPopover width={148}>
      <button
        type="button"
        className="preference-icon-button"
        aria-label={t('preferences.language.label')}
        aria-haspopup="dialog"
        onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
      >
        <Translate size={16} weight="regular" aria-hidden="true" />
      </button>
      <div className="control-popover language-popover" role="dialog" aria-label={t('preferences.language.menu')}>
        <span className="preference-popover-title">{t('preferences.language.menu')}</span>
        <div className="preference-segmented preference-segmented-two" role="group" aria-label={t('preferences.language.menu')}>
          {LANGUAGE_OPTIONS.map(option => <button key={option.value} type="button" aria-pressed={language === option.value} data-selected={language === option.value} onClick={() => setLanguage(option.value)}><span>{t(option.label)}</span></button>)}
        </div>
      </div>
    </ControlPopover>
    <ControlPopover width={220}>
      <button
        type="button"
        className="preference-icon-button"
        data-theme-preference={theme}
        aria-label={t('preferences.theme.label')}
        aria-haspopup="dialog"
        onClick={() => setTheme(nextTheme)}
      >
        {themeIcon}
      </button>
      <div className="control-popover theme-popover" role="dialog" aria-label={t('preferences.theme.menu')}>
        <span className="preference-popover-title">{t('preferences.theme.menu')}</span>
        <div className="preference-segmented preference-segmented-three" role="group" aria-label={t('preferences.theme.menu')}>
          {THEME_OPTIONS.map(option => <button key={option.value} type="button" aria-pressed={theme === option.value} data-selected={theme === option.value} onClick={() => setTheme(option.value)}>{option.value === 'light' ? <Sun size={13} weight="regular" aria-hidden="true" /> : option.value === 'dark' ? <Moon size={13} weight="regular" aria-hidden="true" /> : null}<span>{t(option.label)}</span></button>)}
        </div>
        {selectedTheme.description !== undefined && <p className="preference-description">{t(selectedTheme.description)}</p>}
      </div>
    </ControlPopover>
  </div>
}

function CatalogSortOptions({ value, onChange }: { value: CatalogSort; onChange: (value: CatalogSort) => void }) {
  const { t } = useSitePreferences()
  return <div className="sort-options" role="group" aria-label={t('sort.label')}>
    {CATALOG_SORTS.map(sort => <button key={sort} type="button" className="sort-option" aria-pressed={value === sort} onClick={() => onChange(sort)}>{t(CATALOG_SORT_MESSAGE_KEYS[sort])}</button>)}
  </div>
}

function DiscoverToolbar({ docked = false, placeholderRef, enabledCategories, onToggleCategory, sort, onSort, styleOptions }: {
  docked?: boolean
  placeholderRef?: Ref<HTMLDivElement>
  enabledCategories: ReadonlySet<SiteViewCategory>
  onToggleCategory: (category: SiteViewCategory) => void
  sort: CatalogSort
  onSort: (sort: CatalogSort) => void
  styleOptions: StyleOptionsProps
}) {
  const { t, language } = useSitePreferences()
  return <div className="feed-section-title" ref={placeholderRef} data-header-discover={placeholderRef === undefined ? '' : undefined} data-docked={docked ? 'true' : undefined} aria-hidden={docked ? true : undefined}>
    <div className="discover-heading">
      <div className="filter-options" role="group" aria-label={t('category.label')}>
        {SITE_VIEW_CATEGORIES.map(category => <button key={category} type="button" className="sort-option" aria-pressed={enabledCategories.has(category)} onClick={() => onToggleCategory(category)}>{t(MARKET_CATEGORY_MESSAGE_KEYS[category])}</button>)}
      </div>
    </div>
    <CatalogSortOptions value={sort} onChange={onSort} />
    <StyleOptions {...styleOptions} en={language === 'en'} className="style-options" buttonClassName="sort-option" />
  </div>
}

function CatalogCard({ skin, live, reason, onOpen, onInstall }: { skin: Skin; live?: LiveStarReading; reason?: string; onOpen: () => void; onInstall: () => void }) {
  const { language, t } = useSitePreferences()
  const repoLabel = githubRepoLabel(skin.repo)
  const title = localizedSkinName(skin, language)
  const description = localizedSkinDescription(skin.description, skin.localizedCopy, language)
  const manualOnly = skin.review?.installation === 'manual-only'
  return <article className="feed-card" data-skin-id={skin.id} data-stats-skin={skin.category === 'skin' ? skin.id : undefined}>
    <button className="feed-card-open dsh-skin-media-hover" aria-label={t('skin.preview', { name: title })} onClick={onOpen}>
      <span className="feed-card-media"><PreviewMedia skin={skin} src={getCatalogListScreenshot(skin)} fallbackSources={getCatalogScreenshotUrls(skin)} alt={t('skin.preview', { name: title })} kind="card" loading="lazy" /></span>
      <span className="feed-card-copy">
        {reason && <span className="related-reason">{reason}</span>}
        <span className="feed-card-title"><strong title={title}>{title}</strong><span className="feed-card-stats" title={starsTitle(skin, live, t, language)}><StarIcon size={12} /> {live?.stars ?? skin.starsSnapshot}</span></span>
        {description !== undefined && <span className="feed-card-description" title={description}>{description}</span>}
      </span>
    </button>
    <div className="feed-card-footer">
      <small title={repoLabel}>{repoLabel}</small>
      <button className="button outline card-install" onClick={onInstall}>{manualOnly ? t('skin.manualInstall') : t('skin.install')}</button>
    </div>
  </article>
}

function FeedHeader({ searchSlotRef }: { searchSlotRef?: Ref<HTMLDivElement> }) {
  return <div className="feed-search-slot" ref={searchSlotRef} aria-hidden="true" />
}

// Local previews use the checked-out screenshots and the local media cache.
function previewUrl(source: string) {
  if (import.meta.env.MODE !== 'development' || hasGeneratedMediaBase() || !source.startsWith(MARKET_PUBLIC_URL)) return source
  return import.meta.env.BASE_URL + source.slice(MARKET_PUBLIC_URL.length)
}

function GalleryPreloads({ skin, screenshots }: { skin: Skin; screenshots: string[] }) {
  return <>{screenshots.map((source, index) => {
    const media = generatedMediaFor(skin, source, 'gallery')
    return media === undefined ? null : <link key={`${source}:${index}`} rel="preload" as="image" href={previewUrl(generatedMediaUrl(media.full))} />
  })}</>
}

function SearchBox({ query, onQueryChange, style }: { query: string; onQueryChange: (value: string) => void; style?: CSSProperties }) {
  const { t } = useSitePreferences()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const clear = () => {
    onQueryChange('')
    inputRef.current?.focus()
  }
  return <div className="search site-search" style={style}><MagnifyingGlass size={18} /><input ref={inputRef} value={query} onChange={event => onQueryChange(event.currentTarget.value)} placeholder={t('search.label')} aria-label={t('search.label')} />{query.length > 0 && <button type="button" className="search-clear" aria-label={t('search.clear')} title={t('search.clear')} onMouseDown={event => event.preventDefault()} onClick={clear}><X size={16} aria-hidden="true" /></button>}</div>
}

/**
 * Put a result list's first row back under the sticky topbar after its query,
 * filters or sort change. Only scrolls when the old list had been scrolled
 * past its start, so changing a control at the top of the page stays put.
 */
function revealFeedResults(results: HTMLElement | null, topbar: HTMLElement | null): void {
  if (results === null || topbar === null) return
  const delta = results.getBoundingClientRect().top - topbar.getBoundingClientRect().bottom
  if (delta >= -1) return
  window.scrollTo({ top: window.scrollY + delta, behavior: 'instant' })
}

export function App({ skins, curves = {}, liveStarLoader }: { skins: Skin[]; curves?: Record<string, { from: number; stars: number[] }>; liveStarLoader?: LiveStarLoader }) {
  const { language, t } = useSitePreferences()
  const [selectedId, setSelectedId] = useState(() => typeof window === 'undefined' ? null : readSiteSkin(window.location.search))
  const [initialView] = useState<SiteViewState>(() => typeof window === 'undefined' ? DEFAULT_SITE_VIEW : readSiteView(window.location.search))
  const [query, setQuery] = useState(initialView.query)
  const [styleId, setStyleId] = useState(initialView.style ?? '')
  const [searchScope, setSearchScope] = useState<SearchScope>('auto')
  const searchScopeRef = useRef<HTMLDivElement | null>(null)
  const [sort, setSort] = useState<CatalogSort>(initialView.sort)
  const [enabledCategories, setEnabledCategories] = useState<ReadonlySet<SiteViewCategory>>(() => new Set<SiteViewCategory>(initialView.categories))
  const [discoverDocked, setDiscoverDocked] = useState(false)
  const discoverDockedRef = useRef(false)
  const discoverTitleRef = useRef<HTMLDivElement | null>(null)
  const syncDiscoverDockRef = useRef<() => void>(() => {})
  const [shot, setShot] = useState(0)
  const [galleryPaused, setGalleryPaused] = useState(false)
  const [carouselEpoch, setCarouselEpoch] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [visibleCount, setVisibleCount] = useState(24)
  const [feedCompact, setFeedCompact] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [installDialog, setInstallDialog] = useState<'market' | Skin | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [guideCounter] = useState(() => createGuideCounter(import.meta.env.VITE_GUIDE_STATS === '1'
    ? 'https://dsh-skin-market-guides.kingofsoysauce.workers.dev/count' : ''))
  useEffect(() => guideCounter.attach(), [guideCounter])
  // Keep attribution local to this page, including Back/Forward, without
  // adding the source or a tracking key to a shared URL or browser storage.
  const entrySources = useRef(new Map<string, string>())
  const detailSource = useRef('direct')
  const feedSource = query.trim() ? 'search' : 'home'
  const detailRef = useRef<HTMLElement | null>(null)
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const feedResultsRef = useRef<HTMLElement | null>(null)
  const feedRevealReady = useRef(false)
  const bindFeedResults = useCallback((element: HTMLElement | null) => { feedResultsRef.current = element }, [])
  const feedSearchSlotRef = useRef<HTMLDivElement | null>(null)
  const pageShellRef = useRef<HTMLDivElement | null>(null)
  const topbarRef = useRef<HTMLElement | null>(null)
  const brandRef = useRef<HTMLAnchorElement | null>(null)
  const topActionsRef = useRef<HTMLElement | null>(null)
  const [searchStyle, setSearchStyle] = useState<CSSProperties | undefined>(undefined)
  const [liveStarsBySkin, setLiveStarsBySkin] = useState<Record<string, LiveStarReading>>({})

  const selected = skins.find(item => item.id === selectedId)
  const detailOpen = selected !== undefined
  const missingSkin = selectedId !== null && !detailOpen
  const installSkin = installDialog === 'market' ? null : installDialog
  const selectedName = selected === undefined ? '' : localizedSkinName(selected, language)
  const selectedDescription = selected === undefined ? undefined : localizedSkinDescription(selected.description, selected.localizedCopy, language)
  const selectedScreenshots = selected === undefined ? [] : getCatalogScreenshotUrls(selected)
  // A repository without a usable timeline still needs its number: the chart is
  // the only other place the panel shows it.
  const selectedCurve = selected === undefined ? undefined : curveEntry(curves, selected.repo)
  const shotCount = selectedScreenshots.length
  const { results: baseSkins, otherCount, expanded, category: searchedCategory } = useMemo(() => {
    const search = searchDiscovery(skins, query, enabledCategories, searchScope)
    search.results.sort((a, b) => comparePublicCatalogOrder(a, b, sort))
    return search
  }, [enabledCategories, query, searchScope, skins, sort])
  const { results: filtered, options: styleOptions } = useStyleFilter(baseSkins, styleId, setStyleId)
  const visibleSkins = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount])

  const recommendFor = useMemo(() => createRecommender(skins), [skins])
  const recommendations = useMemo(() => selected === undefined ? [] : recommendFor(selected, 24), [recommendFor, selected])

  // The grid keeps the catalog snapshot, which is what sorting and first paint
  // use. Opening a detail asks GitHub for the current count instead of waiting
  // for the next catalog build; the loader caches and backs off on rate limits,
  // and a failed request leaves the snapshot number in place.
  useEffect(() => {
    const active = selected
    if (liveStarLoader === undefined || !detailOpen || active === undefined) return
    let disposed = false
    void liveStarLoader.load(active.repo).then(reading => {
      if (disposed || reading === undefined) return
      setLiveStarsBySkin(current => {
        const prior = current[active.id]
        if (prior !== undefined && prior.observedAt === reading.observedAt && prior.stars === reading.stars) return current
        return { ...current, [active.id]: reading }
      })
    })
    return () => { disposed = true }
  }, [detailOpen, liveStarLoader, selected?.id, selected?.repo])

  // The shareable view (query/sort/categories/style) lives in the URL so a refresh or
  // a copied link restores the same list. replaceState never adds a history
  // entry, and writeSiteView keeps parameters this page does not own (dsh-media)
  // as well as the hash intact. A refused update (WebKit throttles replaceState)
  // only costs the URL snapshot; the rendered view must survive it.
  const syncViewUrl = useCallback((next: { query: string; sort: CatalogSort; categories: ReadonlySet<SiteViewCategory> }) => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const nextSearch = writeSiteView(url.search, { query: next.query, sort: next.sort, categories: [...next.categories], style: styleId })
    if (nextSearch === url.search) return
    url.search = nextSearch
    try {
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // The view state still works without a URL snapshot.
    }
  }, [styleId])
  useEffect(() => {
    syncViewUrl({ query, sort, categories: enabledCategories })
  }, [sort, enabledCategories, syncViewUrl])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      syncViewUrl({ query, sort, categories: enabledCategories })
    }, VIEW_URL_QUERY_SYNC_MS)
    return () => window.clearTimeout(timer)
  }, [query, sort, enabledCategories, syncViewUrl])

  const showDetail = useCallback((id: string | null) => {
    setSelectedId(id)
    setShot(0)
    setInstallDialog(null)
    setLightboxOpen(false)
    setCopied(null)
  }, [])
  const select = (id: string, source: string) => {
    // A card can be opened before the debounced search write finishes.
    syncViewUrl({ query, sort, categories: enabledCategories })
    pushSiteSkin(id)
    showDetail(id)
    // Only a deliberate click calls select. Direct links and history do not.
    detailSource.current = 'direct'
    if (guideCounter.enabled() && skins.some(skin => skin.id === id && skin.category === 'skin')) {
      detailSource.current = source
      entrySources.current.set(`${window.history.state?.marketDetailDepth}:${id}`, source)
      guideCounter.skin(source, 'detail', id)
    }
  }
  const closeDetail = useCallback(() => {
    closeSiteSkin()
    showDetail(null)
  }, [showDetail])
  const openInstall = (skin: Skin, source = detailSource.current) => {
    if (skin.category === 'skin') guideCounter.skin(source, 'install', skin.id)
    setCopied(null)
    setInstallDialog(skin)
  }
  useEffect(() => {
    const restore = () => {
      const search = window.location.search
      const view = readSiteView(search)
      setQuery(view.query)
      setStyleId(view.style ?? '')
      setSort(view.sort)
      // Reusing the same set avoids collapsing a long list on Back.
      setEnabledCategories(previous => previous.size === view.categories.length && view.categories.every(category => previous.has(category))
        ? previous : new Set(view.categories))
      const id = readSiteSkin(search)
      detailSource.current = entrySources.current.get(`${window.history.state?.marketDetailDepth}:${id}`) ?? 'direct'
      showDetail(id)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [showDetail])

  useEffect(() => { setVisibleCount(24) }, [enabledCategories, query, searchScope, sort, styleId])
  // A new query, filter set or sort order describes a new result list: its
  // first row belongs under the sticky topbar, not the old list's depth. The
  // first run only records the initial state, so reloaded scroll stays put.
  useLayoutEffect(() => {
    if (!feedRevealReady.current) {
      feedRevealReady.current = true
      return
    }
    revealFeedResults(searchScopeRef.current ?? feedResultsRef.current, topbarRef.current)
  }, [enabledCategories, query, searchScope, sort, styleId])
  useLayoutEffect(() => { syncDiscoverDockRef.current() })
  useEffect(() => {
    const update = () => syncDiscoverDockRef.current()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    const updateFeedHeader = () => {
      const slotTop = feedSearchSlotRef.current?.getBoundingClientRect().top
      if (slotTop === undefined) return
      const headerTop = slotTop - (window.matchMedia('(max-width: 820px)').matches ? 18 : 22)
      setFeedCompact(current => current
        ? headerTop <= FEED_COMPACT_EXIT_OFFSET
        : headerTop <= 0)
    }
    updateFeedHeader()
    window.addEventListener('scroll', updateFeedHeader, { passive: true })
    return () => window.removeEventListener('scroll', updateFeedHeader)
  }, [])

  const updateSearchGeometry = useCallback(() => {
    const shell = pageShellRef.current
    const slot = feedSearchSlotRef.current
    const topbar = topbarRef.current
    const brand = brandRef.current
    const actions = topActionsRef.current
    if (shell === null || slot === null || topbar === null || brand === null || actions === null) return
    const shellRect = shell.getBoundingClientRect()
    const slotRect = slot.getBoundingClientRect()
    const gap = window.matchMedia('(max-width: 820px)').matches ? 10 : 24
    const availableLeft = brand.getBoundingClientRect().right + gap
    const availableRight = actions.getBoundingClientRect().left - gap
    if (!feedCompact || availableRight - availableLeft < 128) {
      setSearchStyle({ position: 'absolute', zIndex: 1, visibility: 'visible', top: slotRect.top - shellRect.top, left: slotRect.left - shellRect.left, width: slotRect.width })
      return
    }
    const row = topbar.querySelector('.topbar-main') ?? topbar
    const rowRect = row.getBoundingClientRect()
    const width = Math.min(520, availableRight - availableLeft)
    setSearchStyle({ position: 'fixed', zIndex: 21, visibility: 'visible', top: rowRect.top + (rowRect.height - 38) / 2, left: availableRight - width, width, height: 38 })
  }, [feedCompact, language])

  useLayoutEffect(() => {
    updateSearchGeometry()
    window.addEventListener('resize', updateSearchGeometry)
    return () => window.removeEventListener('resize', updateSearchGeometry)
  }, [updateSearchGeometry])

  const modalOpen = detailOpen || installDialog !== null
  const surface = privacyOpen || installDialog || lightboxOpen ? null
    : detailOpen ? 'related'
      : guideOpen || !visibleSkins.length ? null : feedSource
  useGuideViews(pageShellRef, guideCounter, surface, selected?.id)
  useLayoutEffect(() => {
    const shell = pageShellRef.current
    if (!modalOpen || !shell) return
    const trigger = document.activeElement
    const fallback = brandRef.current
    const background = shell.querySelectorAll<HTMLElement>('.feed-page, .site-search, .topbar')
    for (const element of background) element.inert = true
    return () => {
      for (const element of background) element.inert = false
      const target = trigger instanceof HTMLElement && trigger !== document.body && trigger.isConnected ? trigger : fallback
      target?.focus({ preventScroll: true })
    }
  }, [modalOpen])
  useLayoutEffect(() => {
    if (detailRef.current !== null) detailRef.current.scrollTop = 0
    headingRef.current?.focus({ preventScroll: true })
  }, [selectedId])

  // Keep keyboard navigation in the topmost dialog, including an install
  // opened from a recommendation, then return focus to the original control.
  useLayoutEffect(() => {
    if (installDialog === null && !lightboxOpen) return
    const shell = pageShellRef.current
    if (!shell) return
    const panel = shell.querySelector<HTMLElement>('.browser-overlay')
    const trigger = document.activeElement
    if (panel) panel.inert = true
    shell.querySelector<HTMLButtonElement>(installDialog !== null ? '.install-dialog button' : '.lightbox-close')?.focus({ preventScroll: true })
    return () => {
      if (panel) {
        panel.inert = false
        if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
      }
    }
  }, [installDialog, lightboxOpen])

  useEffect(() => {
    const loadMore = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 720) {
        setVisibleCount(current => Math.min(filtered.length, current + 24))
      }
    }
    window.addEventListener('scroll', loadMore, { passive: true })
    return () => window.removeEventListener('scroll', loadMore)
  }, [filtered.length])

  useEffect(() => {
    if (!modalOpen) return
    const handleGalleryKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (installDialog !== null) setInstallDialog(null)
        else if (lightboxOpen) setLightboxOpen(false)
        else closeDetail()
        return
      }
      if (!lightboxOpen || shotCount < 2) return
      if (event.key === 'ArrowLeft') setShot(current => (current - 1 + shotCount) % shotCount)
      if (event.key === 'ArrowRight') setShot(current => (current + 1) % shotCount)
    }
    window.addEventListener('keydown', handleGalleryKeys, true)
    return () => window.removeEventListener('keydown', handleGalleryKeys, true)
  }, [closeDetail, modalOpen, installDialog, lightboxOpen, shotCount])

  useCarouselTimer(detailOpen && !galleryPaused && !lightboxOpen && shotCount > 1,
    `${selected?.id}:${shot}:${carouselEpoch}`, () => setShot(current => (current + 1) % shotCount))

  useEffect(() => {
    setGalleryPaused(false)
    setLightboxOpen(false)
    setCarouselEpoch(current => current + 1)
  }, [selected?.id])

  const setCarouselPaused = (paused: boolean) => {
    setGalleryPaused(paused)
    setCarouselEpoch(current => current + 1)
  }

  const moveShot = (direction: -1 | 1) => {
    if (shotCount > 1) setShot(current => (current + direction + shotCount) % shotCount)
  }

  const copyPrompt = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopied(key)
    window.setTimeout(() => setCopied(current => current === key ? null : current), 1800)
  }

  const toggleCategory = (category: SiteViewCategory) => {
    setSearchScope('selected')
    setEnabledCategories(current => {
      const next = new Set(current)
      if (next.has(category)) next.delete(category)
      else next.add(category)
      return next
    })
  }
  syncDiscoverDockRef.current = () => {
    const title = discoverTitleRef.current
    const header = topbarRef.current
    if (title === null || header === null) return
    const titleRect = title.getBoundingClientRect()
    if (titleRect.height === 0) return
    const shouldDock = titleRect.top <= header.getBoundingClientRect().bottom + 0.5
    if (shouldDock !== discoverDockedRef.current) {
      discoverDockedRef.current = shouldDock
      setDiscoverDocked(shouldDock)
    }
  }

  if (skins.length === 0) return <main className="empty-page">{t(missingSkin ? 'skin.notFound' : 'catalog.empty')}</main>

  const verified = selected?.review?.compatibility !== 'unverified'

  return <div className="page-shell" ref={pageShellRef} data-detail={detailOpen ? 'open' : 'closed'}>
    {detailOpen && <GalleryPreloads skin={selected} screenshots={selectedScreenshots} />}
    <header className="topbar" ref={topbarRef}>
      <div className="topbar-main">
        <a className="brand" ref={brandRef} href={import.meta.env.BASE_URL}>
          <BrandMark />
          <span><strong>{t('site.brand')}</strong><small>dsh-skin-market</small></span>
        </a>
        <nav className="top-actions" ref={topActionsRef} aria-label={t('site.platformActions')}>
          <SitePreferencesControls />
          {guideCounter.available && <ControlPopover width={128}>
            <GuidePrivacy counter={guideCounter} open={privacyOpen} onChange={setPrivacyOpen} />
          </ControlPopover>}
          <ControlPopover width={72}>
            <a className="icon-action-button" href={MARKET_REPOSITORY} target="_blank" rel="noreferrer" aria-label={t('site.github')}><GithubLogo size={17} aria-hidden="true" /></a>
            <div className="control-popover github-popover" role="tooltip">{t('preferences.github.description')}</div>
          </ControlPopover>
          <button className="button outline market-install-button" onClick={() => { setCopied(null); setInstallDialog('market') }}><DownloadSimpleIcon size={17} /><span>{t('site.installMarket')}</span></button>
          <a className="qr-share" href={MARKET_PUBLIC_URL} target="_blank" rel="noreferrer" aria-label={t('site.qr.open')}>
            <span><strong>{t('site.qr.open')}</strong></span>
            <img src={`${import.meta.env.BASE_URL}market-qr.svg`} alt={t('site.qr.alt')} />
          </a>
        </nav>
      </div>
      {discoverDocked && <DiscoverToolbar enabledCategories={enabledCategories} onToggleCategory={toggleCategory} sort={sort} onSort={setSort} styleOptions={styleOptions} />}
    </header>

    <main className="feed-page">
      <FeedHeader searchSlotRef={feedSearchSlotRef} />
      {missingSkin && <div className="notice missing-skin">
        <span role="status">{t('skin.notFound')}</span>
        <button type="button" className="button outline" aria-label={t('skin.dismiss')} onClick={closeDetail}><X size={16} aria-hidden="true" /></button>
      </div>}
      <PicksLink skins={skins} counter={guideCounter} hidden={query.trim() !== '' || !enabledCategories.has('skin')}
        onOpen={select} detailOpen={modalOpen || privacyOpen} onListChange={setGuideOpen} preview={(skin, shot, onUnavailable) => {
        const images = getCatalogScreenshotUrls(skin)
        const source = shot ?? images[0]
        return <PreviewMedia skin={skin} src={source} fallbackSources={shot ? undefined : images}
          onUnavailable={onUnavailable} alt="" kind="thumbnail" loading="lazy" />
      }} />
      <section className="feed-content" aria-label={t('catalog.section')}>
        <DiscoverToolbar docked={discoverDocked} placeholderRef={discoverTitleRef} enabledCategories={enabledCategories} onToggleCategory={toggleCategory} sort={sort} onSort={setSort} styleOptions={styleOptions} />
        {otherCount > 0 && <div className="search-scope" ref={searchScopeRef}>
          <span role="status">{expanded && searchedCategory
            ? t('search.showingCategory', { category: t(MARKET_CATEGORY_MESSAGE_KEYS[searchedCategory]), count: otherCount })
            : t(expanded ? 'search.includingOthers' : 'search.otherMatches', { count: otherCount })}</span>
          <button type="button" aria-expanded={expanded} onClick={() => setSearchScope(expanded ? 'selected' : 'all')}>{t(expanded ? 'search.onlySelected' : 'search.showAll')}</button>
        </div>}
        {visibleSkins.length > 0 ? <div className="skin-grid" ref={bindFeedResults}>
          {visibleSkins.map(skin => <CatalogCard key={skin.id} skin={skin} live={liveStarsBySkin[skin.id]} onOpen={() => select(skin.id, feedSource)} onInstall={() => openInstall(skin, feedSource)} />)}
        </div> : <p className="no-results feed-empty" ref={bindFeedResults}>{t(otherCount > 0 ? 'search.noneSelected' : 'catalog.noResults')}</p>}
        {visibleCount < filtered.length && <div className="feed-loading" aria-hidden="true"><span /><span /></div>}
      </section>
    </main>

    <SearchBox query={query} onQueryChange={value => { setSearchScope('auto'); setQuery(value) }} style={searchStyle} />

    {detailOpen && <div className="browser-overlay" role="presentation">
      <button className="browser-mask" aria-hidden="true" tabIndex={-1} onClick={closeDetail} />
      <section className="browser-panel" role="dialog" aria-modal="true" aria-label={t('skin.details')}>
        <header className="browser-titlebar"><span><strong>{t('skin.details')}</strong></span><button className="button outline" aria-label={t('skin.closeDetails')} title={t('skin.closeDetails')} onClick={closeDetail}><X size={15} /></button></header>
        <section className="detail" ref={detailRef} aria-label={t('skin.detailsContent')}>
        <button className="mobile-back" onClick={closeDetail}><ArrowLeft size={16} /> {t('skin.backToDiscover')}</button>
        <header className="skin-head">
          <div className="avatar"><PreviewMedia key={`${selected.id}:${getCatalogListScreenshot(selected) ?? 'missing'}:avatar`} skin={selected} src={getCatalogListScreenshot(selected)} alt="" kind="avatar" /></div>
          <div className="skin-title-copy">
            <h2 ref={headingRef} tabIndex={-1} title={selectedName}>{selectedName}</h2>
            <div className="repo-row">
              <button className="button primary" onClick={() => openInstall(selected)}>{t('skin.installThis')}</button>
              <CopyLink key={selected.id} link={shareUrl(skinSharePath(selected.id)).href} />
              <a className="repo-line" href={selected.repo} target="_blank" rel="noreferrer"><GithubLogo size={13} aria-hidden="true" /><span>{githubRepoLabel(selected.repo)}</span></a>
            </div>
            {selectedDescription !== undefined && <p className="skin-description" title={selectedDescription}>{selectedDescription}</p>}
            <div className="meta"><span>{t('skin.version', { version: selected.install.version })}</span><span>{t('skin.dshVersion', { version: selected.compatibility.dsh })}</span><span className={verified ? 'verified' : 'unverified'}>{verified ? t('skin.compatibilityVerified') : t('skin.compatibilityPending')}</span>{selectedCurve === undefined && <span className="skin-stars" title={starsTitle(selected, liveStarsBySkin[selected.id], t, language)}><StarFillIcon size={11} aria-hidden="true" /> {liveStarsBySkin[selected.id]?.stars ?? selected.starsSnapshot}</span>}</div>
          </div>
          <StarSpark values={selectedCurve?.stars} from={selectedCurve?.from} live={liveStarsBySkin[selected.id]} title={starsTitle(selected, liveStarsBySkin[selected.id], t, language)} language={language} />
        </header>

        {usesMarketScreenshots(selected) && <p className="notice">{t('skin.marketScreenshotNotice')}</p>}

        <div className="gallery-group" data-paused={galleryPaused ? 'true' : 'false'} onMouseEnter={() => setCarouselPaused(true)} onMouseLeave={() => setCarouselPaused(false)} onFocusCapture={() => setCarouselPaused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setCarouselPaused(false) }}>
          <div className="gallery">
            <button className="gallery-open dsh-skin-media-hover" aria-label={t('gallery.fullscreen', { name: selectedName, index: shot + 1 })} onClick={() => setLightboxOpen(true)}>
              <PreviewMedia key={`${selected.id}:${selectedScreenshots[shot] ?? 'missing'}:gallery`} skin={selected} src={selectedScreenshots[shot]} alt={t('gallery.preview', { name: selectedName })} kind="gallery" />
            </button>
            {shotCount > 1 && <><button className="gallery-nav gallery-prev" aria-label={t('gallery.previous')} onClick={() => moveShot(-1)}><ArrowLeft size={18} /></button><button className="gallery-nav gallery-next" aria-label={t('gallery.next')} onClick={() => moveShot(1)}><ArrowLeft size={18} /></button></>}
          </div>
          {selectedScreenshots.length > 1 && <div className="thumbs" aria-label={t('gallery.selection')}>{selectedScreenshots.map((image, index) => <button className="dsh-skin-media-hover" key={image} data-selected={index === shot} onClick={() => { setShot(index); setCarouselEpoch(current => current + 1) }}><PreviewMedia skin={selected} src={image} alt={t('gallery.viewShot', { index: index + 1 })} kind="thumbnail" loading="lazy" />{index === shot && <span className="thumb-progress" key={`${selected.id}:${shot}:${carouselEpoch}`} aria-hidden="true" />}</button>)}</div>}
        </div>

        <div className="information">
          <article><h3>{t('info.about')}</h3>{selectedDescription !== undefined && <p>{selectedDescription}</p>}<div className="tags">{selected.tags.map(tag => <span key={tag}>{tag}</span>)}</div></article>
          <dl><div><dt>{t('info.license')}</dt><dd>{selected.license.code}</dd></div><div><dt>{t('info.modes')}</dt><dd>{selected.modes.join(' / ')}</dd></div><div><dt>{t('info.platform')}</dt><dd>{selected.compatibility.platform.join(' / ')}</dd></div></dl>
        </div>

        <RelatedSkins key={selected.id} className="recommendations" title={t('info.recommendations')}
          current={selected} items={recommendations} en={language === 'en'}>
          {(skin, reason) => <CatalogCard key={skin.id} skin={skin} live={liveStarsBySkin[skin.id]} reason={reason}
            onOpen={() => select(skin.id, 'related')} onInstall={() => openInstall(skin, 'related')} />}
        </RelatedSkins>
        </section>
      </section>
    </div>}

    {detailOpen && lightboxOpen && <section className="lightbox" role="dialog" aria-modal="true" aria-label={t('gallery.fullscreenLabel', { name: selectedName })}>
      <button className="lightbox-close" aria-label={t('gallery.close')} onClick={() => setLightboxOpen(false)}><X size={20} /></button>
      {selectedScreenshots.length > 1 && <button className="lightbox-nav lightbox-prev" aria-label={t('gallery.previous')} onClick={() => moveShot(-1)}><ArrowLeft size={26} /></button>}
      <button className="lightbox-stage" aria-label={t('gallery.exit')} onClick={() => setLightboxOpen(false)}><PreviewMedia key={`${selected.id}:${selectedScreenshots[shot] ?? 'missing'}:lightbox`} skin={selected} src={selectedScreenshots[shot]} alt={t('gallery.fullscreen', { name: selectedName, index: shot + 1 })} kind="gallery" /></button>
      {selectedScreenshots.length > 1 && <button className="lightbox-nav lightbox-next" aria-label={t('gallery.next')} onClick={() => moveShot(1)}><ArrowLeft size={26} /></button>}
      {selectedScreenshots.length > 1 && <div className="lightbox-thumbs" aria-label={t('gallery.selection')}>{selectedScreenshots.map((image, index) => <button className="dsh-skin-media-hover" key={image} data-selected={index === shot} aria-label={t('gallery.viewShot', { index: index + 1 })} onClick={() => setShot(index)}><PreviewMedia skin={selected} src={image} alt="" kind="thumbnail" loading="lazy" /></button>)}</div>}
    </section>}

    {installDialog !== null && <div className="install-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setInstallDialog(null) }}>
      <section className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-dialog-title">
        <header><div><h2 id="install-dialog-title">{installSkin === null ? t('install.marketTitle') : t('install.skinTitle', { name: localizedSkinName(installSkin, language) })}</h2><p>{t('install.chooseOne')}</p></div><button aria-label={t('install.close')} onClick={() => setInstallDialog(null)}><X size={18} /></button></header>
        <div className="install-method-grid" data-single={installDialog === 'market' ? 'true' : 'false'}>
          {installSkin !== null && <InstallGroup title={t('install.skinSection')} prompt={skinPrompt(installSkin, language)} desktopInput={skinDesktopInput(installSkin)} commandGroups={skinWebCommandGroups(installSkin)} copyKey="skin" copied={copied} onCopy={copyPrompt} note={t('install.skinNote')} />}
          <InstallGroup title={installSkin !== null ? t('install.marketSection') : undefined} prompt={marketPrompt(language)} desktopInput={MARKET_DESKTOP_INPUT} command={MARKET_CLI_COMMAND} copyKey="market" copied={copied} onCopy={copyPrompt} note={t('install.marketNote')} />
        </div>
      </section>
    </div>}

    <MarketStar detailId={selected?.id} blocked={modalOpen || guideOpen || privacyOpen} cards={visibleSkins} />
    <div className="toast" data-visible={copied !== null}>{copied !== null && <><Check size={16} /> {t('toast.copied')}</>}</div>
  </div>
}

function InstallOption({ label, value, copied, onCopy, copyLabel = label, input = false }: { label: string; value: string; copied: boolean; onCopy: () => void; copyLabel?: string; input?: boolean }) {
  const { t } = useSitePreferences()
  return <div className="install-option"><strong>{label}</strong><div className="copy-capsule">{input ? <input aria-label={copyLabel} title={value} value={value} readOnly onFocus={event => event.currentTarget.select()} /> : <code title={value}>{value}</code>}<button aria-label={t(copied ? 'install.copied' : 'install.copy', { label: copyLabel })} title={copied ? t('install.copiedTitle') : t('install.copyTitle')} onClick={onCopy}>{copied ? <Check size={16} /> : <Copy size={16} />}</button></div></div>
}

function InstallGroup({ title, prompt, desktopInput, command, commandGroups, copyKey, copied, onCopy, note }: { title?: string; prompt: string; desktopInput: string; command?: string; commandGroups?: InstallCommandGroup[]; copyKey: string; copied: string | null; onCopy: (key: string, value: string) => Promise<void>; note?: string }) {
  const { t } = useSitePreferences()
  const groupName = copyKey === 'skin' ? t('install.skinSection') : t('install.marketTitle')
  const groups = commandGroups ?? (command === undefined ? [] : [{ key: 'common', label: '', commands: [{ key: 'command', label: t('install.command'), value: command }] }])
  const simpleCommand = groups.length === 1 && groups[0]!.label === '' && groups[0]!.commands.length === 1 ? groups[0]!.commands[0] : undefined
  return <section className="install-group" aria-label={groupName}>
    {title && <h3>{title}</h3>}
    <InstallOption label={t('install.desktop')} value={desktopInput} copyLabel={t('install.copyDesktop', { group: groupName })} input copied={copied === `${copyKey}:keyword`} onCopy={() => void onCopy(`${copyKey}:keyword`, desktopInput)} />
    {simpleCommand !== undefined
      ? <InstallOption label={t('install.command')} value={simpleCommand.value} copyLabel={t('install.copyCommand', { group: groupName })} copied={copied === `${copyKey}:command`} onCopy={() => void onCopy(`${copyKey}:command`, simpleCommand.value)} />
      : groups.length > 0 ? groups.map(group => group.commands.map(entry => {
        const key = `${copyKey}:command:${group.key}:${entry.key}`
        const terminalKey = terminalMessageKey(group.key)
        const terminal = terminalKey === undefined ? group.label || t('install.command') : t(terminalKey)
        const copyLabel = group.label === '' ? t('install.copyCommand', { group: groupName }) : t('install.copyTerminal', { group: groupName, terminal })
        return <InstallOption key={key} label={terminal} value={entry.value} copyLabel={copyLabel} copied={copied === key} onCopy={() => void onCopy(key, entry.value)} />
      })) : <div className="install-option"><strong>{t('install.command')}</strong><div className="copy-capsule install-command-hint"><code title={t('install.manualCommandHint')}>{t('install.manualCommandHint')}</code></div></div>}
    <InstallOption label={t('install.prompt')} value={prompt} copyLabel={t('install.copyPrompt', { group: groupName })} copied={copied === `${copyKey}:prompt`} onCopy={() => void onCopy(`${copyKey}:prompt`, prompt)} />
    {note && <p className="install-note">{note}</p>}
  </section>
}

function Site() {
  const { t } = useSitePreferences()
  const [catalog, setCatalog] = useState<{ skins?: Skin[]; error?: unknown }>({})
  const [curves, setCurves] = useState<Record<string, { from: number; stars: number[] }>>({})
  const [mediaReady, setMediaReady] = useState(() => !hasGeneratedMediaBase())

  useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    const fallbackUrl = `${import.meta.env.BASE_URL}catalog.json`
    const useLocalPreviewCatalog = import.meta.env.DEV || new URLSearchParams(window.location.search).get('dsh-media') === '1'
    const fetchCatalog = (input: string, init: RequestInit) => fetch(input, { ...init, signal: controller.signal })
    const catalogRequest = useLocalPreviewCatalog
      ? fetchLiveCatalog<Skin>(fallbackUrl, fetchCatalog)
      : fetchLiveCatalogWithFallback<Skin>(REMOTE_CATALOG_URL, fallbackUrl, fetchCatalog)
    if (import.meta.env.MODE === 'development' && !hasGeneratedMediaBase()) {
      // The local cache can span multiple builds. Try the exact indexed
      // file, then let PreviewMedia fall back to the original URL.
      setGeneratedMediaSources(undefined)
    } else {
      setGeneratedMediaSources([])
      void fetch(generatedMediaManifestUrl(), { cache: 'no-store', signal: controller.signal })
        .then(async response => response.ok ? parseGeneratedMediaManifest(await response.json()) : undefined)
        .then(sources => {
          if (disposed) return
          setGeneratedMediaSources(sources)
          setMediaReady(true)
        })
        .catch(() => {
          if (disposed) return
          setGeneratedMediaSources(undefined)
          setMediaReady(true)
        })
    }
    void catalogRequest
      .then(skins => {
        if (!disposed) setCatalog({ skins })
      })
      .catch(error => {
        if (!disposed && !controller.signal.aborted) setCatalog({ error })
      })
    // Star curves only feed the detail chart. A failure leaves the chart out
    // rather than blocking the page. The catalog prefers the raw main branch,
    // so the chart asks the same place and both describe the same commit; the
    // copy beside the deployed page is the fallback.
    const curvesUrl = useLocalPreviewCatalog
      ? `${import.meta.env.BASE_URL}star-curves.json`
      : REMOTE_STAR_CURVES_URL
    const localCurvesUrl = `${import.meta.env.BASE_URL}star-curves.json`
    const readCurves = async (url: string) => {
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal })
      if (!response.ok) return undefined
      return parseStarCurves(await response.json())
    }
    void readCurves(curvesUrl)
      .catch(() => undefined)
      .then(curves => curves !== undefined && Object.keys(curves).length > 0
        ? curves
        : readCurves(localCurvesUrl).catch(() => undefined))
      .then(curves => {
        if (!disposed && curves !== undefined && Object.keys(curves).length > 0) setCurves(curves)
      })
    return () => { disposed = true; controller.abort() }
  }, [])

  if (!mediaReady) return <main className="empty-page">{t('catalog.loadingMedia')}</main>
  if (catalog.error !== undefined) {
    if (catalog.error instanceof CatalogLoadError) {
      if (catalog.error.code === 'request') return <main className="empty-page">{t('catalog.error.request', { status: catalog.error.status ?? 0 })}</main>
      if (catalog.error.code === 'invalidResponse') return <main className="empty-page">{t('catalog.error.invalidResponse')}</main>
      if (catalog.error.code === 'unsupportedVersion') return <main className="empty-page">{t('catalog.error.unsupportedVersion')}</main>
      return <main className="empty-page">{t('catalog.error.missingSkins')}</main>
    }
    return <main className="empty-page">{t('catalog.error.generic')}</main>
  }
  if (catalog.skins === undefined) return <main className="empty-page">{t('catalog.loading')}</main>
  return <App skins={catalog.skins} curves={curves} liveStarLoader={liveStars} />
}

function PreviewMedia({ skin, src, fallbackSources, alt, kind, loading, onUnavailable }: { skin: Skin; src?: string; fallbackSources?: readonly string[]; alt: string; kind: 'list' | 'avatar' | 'gallery' | 'thumbnail' | 'recommendation' | 'card'; loading?: 'eager' | 'lazy'; onUnavailable?: () => void }) {
  const { language, t } = useSitePreferences()
  const candidates = previewSourceCandidates(src, fallbackSources)
  const candidateKey = candidates.join('\u0001')
  const [sourceIndex, setSourceIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const [previewFailed, setPreviewFailed] = useState(false)
  const [fullFailed, setFullFailed] = useState(false)
  const lazyMedia = useLazyMedia(loading)
  useEffect(() => {
    setSourceIndex(0)
    setFailed(false)
    setPreviewFailed(false)
    setFullFailed(false)
  }, [candidateKey])
  const activeIndex = Math.min(sourceIndex, Math.max(0, candidates.length - 1))
  const activeSrc = candidates[activeIndex]
  const tryNextSource = () => {
    if (fallbackSources !== undefined && activeIndex + 1 < candidates.length) {
      setSourceIndex(activeIndex + 1)
      setPreviewFailed(false)
      setFullFailed(false)
    } else {
      setFailed(true)
      onUnavailable?.()
    }
  }
  if (!shouldRenderPublicPreview(skin, activeSrc, failed)) {
    const name = localizedSkinName(skin, language)
    return <div className="preview-placeholder" data-preview-kind={kind} role="img" aria-label={t('preview.noScreenshot', { name })}><GithubLogo size={kind === 'list' ? 16 : 24} aria-hidden="true" /><strong>{skin.author}</strong><small>{t('preview.noScreenshotShort')}</small></div>
  }
  if (!lazyMedia.visible) return <span ref={lazyMedia.ref} className="media-lazy-placeholder" role="img" aria-label={alt} />
  const media = generatedMediaFor(skin, activeSrc, kind)
  if (media === undefined) return <img src={previewUrl(activeSrc)} alt={alt} loading={loading} decoding="async" onError={tryNextSource} />
  const showFull = kind === 'gallery'
  if (showFull) {
    if (fullFailed) return <img src={previewUrl(activeSrc)} alt={alt} loading={loading} decoding="async" onError={tryNextSource} />
    return <img src={previewUrl(generatedMediaUrl(media.full))} alt={alt} loading={loading === 'lazy' ? 'lazy' : 'eager'} decoding="async" onError={() => setFullFailed(true)} />
  }
  const imageSource = previewFailed ? activeSrc : generatedMediaUrl(media.preview)
  return <img src={previewUrl(imageSource)} alt={alt} loading={loading} decoding="async" onLoad={event => { event.currentTarget.dataset.loaded = 'true' }} onError={() => { if (previewFailed) tryNextSource(); else setPreviewFailed(true) }} />
}

const rootElement = document.getElementById('root')
if (rootElement !== null) createRoot(rootElement).render(<SitePreferencesProvider><Site /></SitePreferencesProvider>)
