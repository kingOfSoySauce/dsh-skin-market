import { useEffect, useState, type RefObject } from 'react'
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

export function GuidePrivacy({ counter }: { counter: GuideCounter }) {
  const en = useSitePreferences().language === 'en'
  const [enabled, setEnabled] = useState(() => counter.enabled())
  useEffect(() => {
    const sync = () => setEnabled(counter.enabled())
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [counter])
  return <div className="guide-privacy">
    <label>
      <input type="checkbox" disabled={counter.blocked} checked={enabled} onChange={event => {
        counter.setEnabled(event.currentTarget.checked)
        setEnabled(counter.enabled())
      }} />
      {en ? 'Opt in to usage counts' : '自愿参与统计'}
    </label>
    <small>{counter.blocked
      ? (en ? 'Disabled by browser privacy settings.' : '已按浏览器隐私偏好关闭。')
      : (en ? 'Help us choose guides. If enabled, we send only guide views, guide opens and the public ID of skins you open to Cloudflare. We keep daily counts without cookies or visitor IDs. Turn off anytime.'
        : '帮助我们挑选专题。开启后仅向 Cloudflare 发送专题曝光、专题打开和点开的皮肤公开编号。按天汇总，不使用 Cookie 或访客标识。随时可关闭。')} <a href="https://github.com/kingOfSoySauce/dsh-skin-market/tree/main/analytics" target="_blank" rel="noreferrer">{en ? 'How it works' : '查看说明和源码'}</a></small>
  </div>
}
