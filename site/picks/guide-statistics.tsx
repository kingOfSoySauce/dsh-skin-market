import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { ShieldCheck, ShieldSlash, X } from '@phosphor-icons/react'
import type { GuideCounter } from '../guide-analytics.ts'
import { useSitePreferences } from '../preferences.tsx'

type Surface = 'directory' | 'card' | 'collection' | 'home' | 'search' | 'related'

/** Observe one unobscured surface. The directory has guide links, not skin cards. */
export function useGuideViews(
  root: RefObject<HTMLElement>, counter: GuideCounter | undefined,
  surface: Surface | null, active?: string, catalog?: readonly { id: string }[],
) {
  useLayoutEffect(() => {
    if (!surface || !counter?.available || !root.current || typeof IntersectionObserver === 'undefined') return
    const grid = surface === 'related' ? '.recommendations > div'
      : surface === 'home' || surface === 'search' ? '.skin-grid' : null
    const area = grid ? root.current.querySelector(grid) : root.current
    if (!area) return
    const selector = surface === 'card' ? '.guide[data-guide], .guide [data-stats-skin]'
      : surface === 'directory' ? '.guide-cover[data-guide]'
      : surface === 'collection' ? '.guide-more [data-stats-skin]' : '[data-stats-skin]'
    const source = grid ? surface : active
    const timeouts = new Map<Element, number>()
    let observer: IntersectionObserver | undefined
    const cancel = (target: Element) => {
      window.clearTimeout(timeouts.get(target))
      timeouts.delete(target)
    }
    const stop = () => {
      observer?.disconnect()
      observer = undefined
      timeouts.forEach(timer => window.clearTimeout(timer))
      timeouts.clear()
    }
    const watch = () => {
      stop()
      if (document.hidden || !counter.enabled()) return
      const current = new IntersectionObserver(entries => {
        if (observer !== current || document.hidden) return
        for (const { target, isIntersecting, intersectionRatio } of entries) {
          cancel(target)
          if (!isIntersecting || intersectionRatio < 0.5 || !counter.enabled()) continue
          timeouts.set(target, window.setTimeout(() => {
            timeouts.delete(target)
            if (!area.contains(target) || !target.isConnected || document.hidden) return
            const skin = target.getAttribute('data-stats-skin')
            const guide = target.getAttribute('data-guide')
            if (skin && source) counter.skin(source, 'view', skin)
            else if (guide) counter.count(guide, 'view')
          }, 1000))
        }
      }, { threshold: 0.5 })
      observer = current
      area.querySelectorAll(selector).forEach(card => current.observe(card))
    }
    // The feed and recommendation grid append batches independently.
    const changes = grid && typeof MutationObserver !== 'undefined' ? new MutationObserver(records => {
      for (const record of records) {
        record.removedNodes.forEach(node => {
          if (node instanceof Element) { cancel(node); observer?.unobserve(node) }
        })
        record.addedNodes.forEach(node => {
          if (node instanceof Element && node.matches(selector)) observer?.observe(node)
        })
      }
    }) : null
    changes?.observe(area, { childList: true })
    watch()
    document.addEventListener('visibilitychange', watch)
    window.addEventListener('storage', watch)
    return () => {
      stop()
      changes?.disconnect()
      document.removeEventListener('visibilitychange', watch)
      window.removeEventListener('storage', watch)
    }
  }, [root, counter, surface, active, catalog])
}

export function GuidePrivacy({ counter, open, onChange }: {
  counter: GuideCounter
  open: boolean
  onChange: (open: boolean) => void
}) {
  const en = useSitePreferences().language === 'en'
  const [enabled, setEnabled] = useState(() => counter.enabled())
  const panel = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const title = en ? 'Usage & privacy' : '统计与隐私'
  const state = en ? (enabled ? 'Stats on' : 'Stats off') : (enabled ? '统计已开' : '统计已关')
  const Shield = enabled ? ShieldCheck : ShieldSlash
  useEffect(() => {
    const sync = () => setEnabled(counter.enabled())
    window.addEventListener('storage', sync)
    window.addEventListener('focus', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', sync)
    }
  }, [counter])
  useLayoutEffect(() => {
    const dialog = panel.current
    if (!open || !dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [open])
  return <>
    <button className="preference-icon-button privacy-button" type="button" aria-haspopup="dialog"
      aria-expanded={open} aria-label={title + ' · ' + state} onClick={() => onChange(true)}>
      <Shield size={17} aria-hidden="true" /><span>{state}</span>
    </button>
    {!open && <div className="control-popover privacy-tooltip" role="tooltip">{title}</div>}
    {open && <dialog className="guide-privacy" ref={panel} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onChange(false) }}
      onClick={event => { if (event.target === event.currentTarget) onChange(false) }}>
      <div>
        <header>
          <h2 id={titleId}>{title}</h2>
          <button className="icon-action-button" type="button" aria-label={en ? 'Close' : '关闭'} onClick={() => onChange(false)}>
            <X size={18} />
          </button>
        </header>
        <label>
          {en ? 'Share usage counts' : '参与使用统计'}
          <input type="checkbox" role="switch" disabled={counter.blocked} checked={enabled} onChange={event => {
            counter.setEnabled(event.currentTarget.checked)
            setEnabled(counter.enabled())
          }} />
        </label>
        {counter.blocked && <p>{en ? 'Disabled by your browser’s privacy settings.' : '已按浏览器隐私偏好关闭。'}</p>}
        <p>{en
          ? 'Each page load counts once when first visible, including reloads. We also count guide views and opens. For home, search, recommendations and each guide, we count skin card views, detail clicks and opens of the install panel. Direct links do not count as detail clicks. We don’t track whether you install a skin.'
          : '每次加载页面后首次在前台显示时计一次浏览，刷新会再计一次。我们还统计专题的曝光和打开次数，按首页、搜索、推荐和各专题汇总皮肤卡片曝光、详情点击和安装面板打开次数。直达详情不计详情点击。我们不追踪安装结果。'}</p>
        <p>{en
          ? 'Page views are daily totals only, kept for 90 days. Other counts send public IDs, the source category and action to Cloudflare. Daily totals by guide, skin and source cover 90 days. Only site-wide totals are grouped into 15-minute intervals, kept for 30 days. No cookies, visitor IDs, search terms or page URLs. You can turn it off here at any time.'
          : '页面浏览只按天汇总，保留 90 天。其他计数请求只发送公开编号、入口类别和动作给 Cloudflare。专题、皮肤和入口按天汇总，保留 90 天。每 15 分钟只汇总全站总数，保留 30 天。不带 Cookie、访客标识、搜索词或页面网址。可随时关闭。'}</p>
        <a href="https://github.com/kingOfSoySauce/dsh-skin-market/tree/main/analytics" target="_blank" rel="noreferrer">{en ? 'How it works and source code' : '查看统计说明和源码'}</a>
      </div>
    </dialog>}
  </>
}
