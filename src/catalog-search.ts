import type { LocalizedSkinCopy, SkinEntry } from './types.ts'

export interface CatalogSearchEntry {
  name: { zh: string; en: string }
  author: string
  description: string
  localizedCopy?: LocalizedSkinCopy
  category?: string
  tags: string[]
  repo?: string
  package?: string
  rowId?: string
}

type Category = SkinEntry['category']
export type SearchScope = 'auto' | 'selected' | 'all'

/** Older catalogs also have theme, anime or background. They all count as skins. */
export function marketCategory(entry: { category?: string }): Category {
  const { category } = entry
  return category === 'pet' || category === 'player' || category === 'splash' ? category : 'skin'
}

/** Only whole category names select a category. A named pet is still a text query. */
function categoryQuery(query: string): Category | undefined {
  switch (query) {
    case '桌宠': case 'pet': case 'pets': case 'desk pet': case 'desk pets': return 'pet'
    case '播放器': case 'player': case 'players': return 'player'
    case '启动动画': case 'startup animation': case 'startup animations': return 'splash'
    case '皮肤': case 'skin': case 'skins': return 'skin'
    default: return undefined
  }
}

export function matchesCatalogSearch(entry: CatalogSearchEntry, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase()
  if (normalizedQuery === '') return true
  const category = categoryQuery(normalizedQuery)
  if (category !== undefined) return marketCategory(entry) === category

  const copy = entry.localizedCopy
  const haystack = [
    entry.name.zh,
    entry.name.en,
    copy?.name?.zh,
    copy?.name?.en,
    ...(copy?.descriptionPolicy === 'omit' ? [] : [entry.description, copy?.description?.zh, copy?.description?.en]),
    entry.author,
    entry.repo,
    entry.package,
    entry.rowId,
    ...entry.tags,
  ].join(' ').toLowerCase()
  return haystack.includes(normalizedQuery)
}

/** Search can temporarily span more categories without updating saved filters. */
export function searchDiscovery<T extends CatalogSearchEntry>(
  entries: readonly T[],
  query: string,
  enabledCategories: ReadonlySet<Category>,
  scope: SearchScope,
) {
  const term = query.trim().toLowerCase()
  const matches = term ? entries.filter(entry => matchesCatalogSearch(entry, term)) : entries
  const selected = matches.filter(entry => enabledCategories.has(marketCategory(entry)))
  const otherCount = term ? matches.length - selected.length : 0
  const expanded = otherCount > 0 && (scope === 'all' || scope === 'auto' && !selected.length && enabledCategories.size > 0)
  return {
    results: expanded ? [...matches] : selected,
    otherCount,
    expanded,
    category: categoryQuery(term),
  }
}
