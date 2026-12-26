export const MARKET_PUBLIC_URL = 'https://kingofsoysauce.github.io/dsh-skin-market/'

// A development preview must round-trip before the new routes are published.
// Public builds always use the canonical Pages origin, even when mirrored.
export function shareUrl(path: string): URL {
  const base = import.meta.env.MODE === 'development' && typeof window !== 'undefined'
    ? new URL(import.meta.env.BASE_URL, window.location.origin)
    : MARKET_PUBLIC_URL
  return new URL(path, base)
}

// These IDs also become directory names in the Pages build. Keep unknown
// formats usable in the app without ever treating them as filesystem paths.
export function skinSharePath(id: string): string {
  return /^[a-z0-9][a-z0-9._-]{0,127}$/i.test(id)
    ? `s/${id}/`
    : `?skin=${encodeURIComponent(id)}`
}
