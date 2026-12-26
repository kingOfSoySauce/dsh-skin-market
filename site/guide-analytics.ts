const guides = new Set(['stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial'])
export type GuideEvent = 'view' | 'open'

// A previous opt-out value (or its absence) cannot grant consent.
const OPT_IN = 'dsh-skin-market:guide-analytics-enabled'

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
  let storageFailed = false

  function enabled(): boolean {
    if (!available() || privacyBlocked() || storageFailed) return false
    try { return window.localStorage.getItem(OPT_IN) === 'true' }
    catch { return false }
  }

  function setEnabled(value: boolean): void {
    if (!available() || (value && privacyBlocked())) return
    // Even when storage silently ignores a revocation, stop on this page.
    storageFailed = true
    try {
      const storage = window.localStorage
      if (value === true) storage.setItem(OPT_IN, 'true')
      else storage.removeItem(OPT_IN)
      storageFailed = storage.getItem(OPT_IN) !== (value === true ? 'true' : null)
    } catch { /* Stay off until the preference can be saved. */ }
  }

  function send(body: string): void {
    if (counted.has(body) || !enabled()) return
    counted.add(body)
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

  return {
    get available() { return available() },
    get blocked() { return privacyBlocked() },
    enabled, setEnabled,
    count(guide: string, event: GuideEvent): void {
      if (guides.has(guide) && (event === 'view' || event === 'open')) send(`${guide}:${event}`)
    },
    skin(id: string): void {
      if (typeof id === 'string' && /^[a-zA-Z0-9._-]{1,96}$/.test(id)) send(`skin:${id}`)
    },
  }
}

export type GuideCounter = ReturnType<typeof createGuideCounter>
