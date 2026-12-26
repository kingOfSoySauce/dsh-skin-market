import { useEffect, useLayoutEffect, useRef } from 'react'

const CAROUSEL_INTERVAL_MS = 5600

/** Start a full interval after each slide or pause, including when returning to the tab. */
export function useCarouselTimer(enabled: boolean, slide: string, advance: () => void) {
  const callback = useRef(advance)
  useLayoutEffect(() => { callback.current = advance }, [advance])

  useEffect(() => {
    if (!enabled) return
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let timer: number | undefined
    const restart = () => {
      window.clearTimeout(timer)
      if (document.hidden || motion?.matches) return
      timer = window.setTimeout(() => callback.current(), CAROUSEL_INTERVAL_MS)
    }
    restart()
    document.addEventListener('visibilitychange', restart)
    motion?.addEventListener?.('change', restart)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', restart)
      motion?.removeEventListener?.('change', restart)
    }
  }, [enabled, slide])
}
