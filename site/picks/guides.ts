import { getCatalogScreenshotUrls, hasCatalogPreview } from '../../src/catalog-order.ts'
import { marketCategory } from '../../src/catalog-search.ts'
import type { CatalogSkin } from '../../src/client/types.ts'
import { matchesGuide } from '../../src/style-filters.ts'
import { classics } from './classics.ts'
import { newGuides } from './new-guides.ts'
import lineup from './lineup.json'

type Copy = [zh: string, en: string]
type Choice = [id: string, zh: string, en: string, shot?: string]

export interface Guide {
  id: string
  label: Copy
  title: Copy
  advice: Copy
  fallbackAdvice?: Copy
  /** Short display names for the compact guide cover, keyed by catalog ID. */
  coverNames?: Record<string, Copy>
  choices: [Choice, Choice, Choice]
  reserves: Choice[]
  /** Explicit picks for visual themes. Older guides use their catalog matcher. */
  related?: string[]
}

export interface ResolvedGuide<T extends CatalogSkin> extends Guide {
  entries: { skin: T; caption: Copy; shot?: string }[]
}

export const guides = [...newGuides, ...classics]

// The morning brief also reads this calendar. One release per fortnight,
// or null to hold a slot. Never rotate back to the start.
const firstDay = Date.parse(lineup.firstDay + 'T00:00:00+08:00')
const rotationDay = Date.parse(lineup.rotation.day + 'T00:00:00+08:00')
const replacements: Record<string, string> = lineup.rotation.replace
const fortnight = 14 * 86400000
const { opening, schedule }: { opening: string[]; schedule: (string | null)[] } = lineup

export function homeGuides<T extends { id: string }>(all: T[], now: number, requested: string | null) {
  const byId = new Map(all.map(guide => [guide.id, guide]))
  const elapsed = Math.max(0, Math.floor((now - firstDay) / fortnight))
  // Apply the date cutoff before checking images. A missing cover can keep
  // an earlier guide on display but cannot advance a future release.
  const current = now < rotationDay ? opening : opening.map(id => replacements[id] ?? id)
  const released = [...current, ...schedule.slice(0, elapsed)]
  const deck = released.flatMap(id => id === null ? [] : byId.get(id) ?? []).slice(-opening.length)
  const selected = requested && byId.get(requested)
  if (selected && !deck.includes(selected)) {
    if (deck.length === opening.length) deck.pop()
    deck.push(selected)
  }
  return deck
}

function guideImages(skin: CatalogSkin) {
  if (marketCategory(skin) !== 'skin' || skin.health?.scan?.result === 'fail' || !hasCatalogPreview(skin)) return []
  return getCatalogScreenshotUrls(skin).filter(url => /^https?:\/\//i.test(url))
}

/** Only editorial picks have verified captions and can stand in for a missing cover. */
export function resolveGuides<T extends CatalogSkin>(skins: T[], unavailable: ReadonlySet<string>): ResolvedGuide<T>[] {
  const byId = new Map<string, T>()
  for (const skin of skins) if (!byId.has(skin.id)) byId.set(skin.id, skin)
  return guides.flatMap(guide => {
    const entries: ResolvedGuide<T>['entries'] = []
    const packages = new Set<string>()
    for (const [id, zh, en, filename] of [...guide.choices, ...guide.reserves]) {
      const skin = byId.get(id)
      if (!skin || unavailable.has(id) || packages.has(skin.package)) continue
      const images = guideImages(skin)
      const shot = filename && images.find(url => url.split(/[?#]/)[0].endsWith('/' + filename))
      if (!images.length || (filename && !shot)) continue
      packages.add(skin.package)
      entries.push({ skin, caption: [zh, en], shot })
      if (entries.length === 3) break
    }
    if (entries.length < 3) return []
    const replaced = entries.some(({ skin }, i) => skin.id !== guide.choices[i]?.[0])
    return [{ ...guide, entries, advice: replaced && guide.fallbackAdvice ? guide.fallbackAdvice : guide.advice }]
  })
}

export function moreSkins<T extends CatalogSkin>(skins: T[], guide: ResolvedGuide<T>, unavailable: ReadonlySet<string>): T[] {
  const ids = new Set(guide.entries.map(item => item.skin.id))
  const packages = new Set(guide.entries.map(item => item.skin.package))
  const authors = new Set(guide.entries.map(item => item.skin.author.toLowerCase()))
  const curated = new Set([...guide.reserves.map(([id]) => id), ...(guide.related ?? [])])
  const ranked = skins.flatMap(skin => {
    const picked = curated.has(skin.id)
    if (!picked && (guide.related || !matchesGuide(skin, guide.id))) return []
    const images = guideImages(skin)
    if (unavailable.has(skin.id) || !images.length) return []
    const quality = (picked ? 5 : 0) + Number(skin.review?.compatibility === 'verified')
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
