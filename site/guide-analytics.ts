const guides = new Set(['stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial'])
const sources = new Set(['home', 'search', 'related', ...guides])
export type GuideEvent = 'view' | 'open'
type SkinEvent = 'view' | 'detail' | 'install'

// Preserve earlier opt-outs. The default never needs a stored value.
const OPT_OUT = 'dsh-skin-market:guide-analytics-disabled'

function privacyBlocked(): boolean {
  if (typeof window === 'undefined') return false
  const browser = window.navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string }
  const signals = [browser.doNotTrack, browser.msDoNotTrack, (window as Window & { doNotTrack?: string }).doNotTrack]
  return browser.globalPrivacyControl === true || signals.some(signal => signal === '1' || signal === 'yes')
}

export function createGuideCounter(endpoint: string) {
  const validEndpoint = /^https:\/\/(?:[a-z0-9-]+\.)+workers\.dev\/count$/.test(endpoint)
  const available = () => validEndpoint && typeof window !== 'undefined'
    && window.location.origin === 'https://kingofsoysauce.github.io'
    && window.location.pathname === '/dsh-skin-market/'
  const counted = new Set<string>()
  const pending = new Map<string, Set<string>>()
  let timer: number | undefined
  let storageFailed = false

  function enabled(): boolean {
    if (!available() || privacyBlocked() || storageFailed) return false
    try { return window.localStorage.getItem(OPT_OUT) !== 'true' }
    catch { return false }
  }

  function setEnabled(value: boolean): void {
    if (!available() || (value && privacyBlocked())) return
    cancel()
    // Even when storage silently ignores a revocation, stop on this page.
    storageFailed = true
    try {
      const storage = window.localStorage
      if (value) storage.removeItem(OPT_OUT)
      else storage.setItem(OPT_OUT, 'true')
      storageFailed = storage.getItem(OPT_OUT) !== (value ? null : 'true')
    } catch { /* Stay off until the preference can be saved. */ }
  }

  function send(body: string): void {
    try {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        mode: 'cors',
        keepalive: true,
        redirect: 'error',
      }).catch(() => {})
    } catch { /* Optional counters must never interrupt navigation. */ }
  }

  function cancel() {
    if (timer !== undefined) window.clearTimeout(timer)
    timer = undefined
    pending.clear()
  }

  function flush() {
    if (pending.size && enabled()) {
      for (const [source, ids] of pending) {
        // Sort by public ID so the batch does not expose the page's display order.
        const sorted = [...ids].sort()
        for (const id of sorted) counted.add(`s:${source}:view:${id}`)
        for (let i = 0; i < sorted.length; i += 16) {
          send(`s:${source}:view:${sorted.slice(i, i + 16).join(',')}`)
        }
      }
    }
    cancel()
  }

  function attach() {
    if (!available()) return
    const storage = (event: StorageEvent) => {
      if (event.key === OPT_OUT && event.newValue === 'true') cancel()
    }
    const visibility = () => {
      if (document.hidden) return flush()
      // Decide once, even when disabled. Never replay a visit after opting in.
      if (counted.has('page:view')) return
      counted.add('page:view')
      if (enabled()) send('page:view')
    }
    visibility()
    window.addEventListener('storage', storage)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      cancel()
      window.removeEventListener('storage', storage)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', visibility)
    }
  }

  function skin(source: string, action: SkinEvent, id: string): void {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9._-]{1,96}$/.test(id)) return
    if (!sources.has(source) && !(source === 'direct' && action === 'install')) return
    if (action !== 'view' && action !== 'detail' && action !== 'install') return
    const key = `s:${source}:${action}:${id}`
    if (counted.has(key) || !enabled()) return
    if (action === 'view') {
      const batch = pending.get(source) ?? new Set<string>()
      batch.add(id)
      pending.set(source, batch)
      timer ??= window.setTimeout(flush, 400)
      return
    }
    counted.add(key)
    const view = `s:${source}:view:${id}`
    if (source !== 'direct' && !counted.has(view)) {
      // The click itself is proof of exposure, even before the observer fires.
      pending.get(source)?.delete(id)
      counted.add(view)
      send(`s:${source}:view-${action}:${id}`)
    } else send(key)
  }

  return {
    get available() { return available() },
    get blocked() { return privacyBlocked() },
    enabled, setEnabled, attach, skin,
    count(guide: string, event: GuideEvent): void {
      if (!guides.has(guide) || (event !== 'view' && event !== 'open')) return
      const key = `${guide}:${event}`
      if (counted.has(key) || !enabled()) return
      counted.add(key)
      send(key)
    },
  }
}

export type GuideCounter = ReturnType<typeof createGuideCounter>
