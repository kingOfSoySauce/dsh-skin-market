import type { LocalizedSkinCopy, SkinEntry } from '../src/types.ts'
import { getCatalogScreenshotUrls, hasCatalogPreview } from '../src/catalog-order.ts'
import { localizedSkinDescription, localizedSkinNameRecord } from '../src/localized-copy.ts'
import { MARKET_PUBLIC_URL, skinSharePath } from '../site/share.ts'

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function shareImage(skin: SkinEntry) {
  if (hasCatalogPreview(skin)) {
    const images = getCatalogScreenshotUrls(skin).filter(source => {
      try {
        const url = new URL(source)
        return url.protocol === 'https:' && !url.username && !url.password
      } catch { return false }
    })
    const image = images.find(url => /\.(?:png|jpe?g|webp)(?:$|[?#])/i.test(url)) ?? images[0]
    if (image) return image
  }
  return `${MARKET_PUBLIC_URL}social-avatar.png`
}

// GitHub Pages serves one static document per path. A crawler can read the
// metadata without running JS, while people land on the live, shareable dialog.
export function skinPage(skin: SkinEntry, copy?: LocalizedSkinCopy) {
  const path = skinSharePath(skin.id)
  if (!path.startsWith('s/')) return undefined
  const name = localizedSkinNameRecord(skin.name, copy).zh
  const title = escapeHtml(`${name} · DSH 皮肤市场`)
  const description = localizedSkinDescription(skin.description, copy, 'zh')?.trim()
  const summary = escapeHtml([`@${skin.author}`, description].filter(Boolean).join(' · ').slice(0, 180))
  const target = `../../?skin=${encodeURIComponent(skin.id)}`
  const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${summary}">
<link rel="canonical" href="${MARKET_PUBLIC_URL}${path}">
<meta property="og:type" content="website">
<meta property="og:url" content="${MARKET_PUBLIC_URL}${path}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${summary}">
<meta property="og:image" content="${escapeHtml(shareImage(skin))}">
<meta name="twitter:card" content="summary_large_image">
</head><body><a href="${target}">${title}</a>
<script>location.replace("${target}")</script></body></html>`
  return { path, html }
}
