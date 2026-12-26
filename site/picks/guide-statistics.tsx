import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { ShieldCheck, ShieldSlash, X } from '@phosphor-icons/react'
import type { GuideCounter } from '../guide-analytics.ts'
import { useSitePreferences } from '../preferences.tsx'

/** Observe only foreground covers. An offscreen slide or a short swipe isn't an impression. */
export function useGuideViews(
  root: RefObject<HTMLElement>, counter: GuideCounter | undefined,
  surface: 'directory' | 'card' | null, active: string | undefined, catalog: readonly { id: string }[],
) {
  useEffect(() => {
    if (!surface || !counter?.available || !root.current || typeof IntersectionObserver === 'undefined') return
    const covers = root.current.querySelectorAll<HTMLElement>(surface === 'card' ? '.guide[data-guide]' : '.guide-cover')
    const timeouts = new Map<Element, number>()
    const cancel = (target: Element) => {
      window.clearTimeout(timeouts.get(target))
      timeouts.delete(target)
    }
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        cancel(target)
        const id = target.getAttribute('data-guide')
        if (id && isIntersecting && intersectionRatio >= 0.5 && !document.hidden && counter.enabled()) {
          timeouts.set(target, window.setTimeout(() => {
            timeouts.delete(target)
            if (target.isConnected && !document.hidden) counter.count(id, 'view')
          }, 1000))
        }
      }
    }, { threshold: 0.5 })
    const stop = () => {
      observer.disconnect()
      timeouts.forEach(timer => window.clearTimeout(timer))
      timeouts.clear()
    }
    const watch = () => {
      stop()
      if (!document.hidden) covers.forEach(cover => observer.observe(cover))
    }
    watch()
    document.addEventListener('visibilitychange', watch)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', watch)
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
          ? 'We use Cloudflare to count guide views, guide opens and clicks on public skin details. These daily totals help us choose what to feature.'
          : '为了挑选值得推荐的皮肤，我们通过 Cloudflare 按天汇总专题曝光、专题打开和每款皮肤的详情点击。'}</p>
        <p>{en
          ? 'The counter sends only the public item ID and action. No cookies, visitor IDs, search terms or browsing history. You can turn it off here at any time.'
          : '统计只发送公开编号和动作，不使用 Cookie 或访客标识，不记录搜索词和浏览轨迹。随时可以在这里关闭。'}</p>
        <a href="https://github.com/kingOfSoySauce/dsh-skin-market/tree/main/analytics" target="_blank" rel="noreferrer">{en ? 'How it works and source code' : '查看统计说明和源码'}</a>
      </div>
    </dialog>}
  </>
}
