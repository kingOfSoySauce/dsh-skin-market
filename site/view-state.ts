import type { CatalogSort } from '../src/catalog-order.ts'
import { styleFilters } from '../src/style-filters.ts'

/** Market categories the page can filter by, in canonical URL/display order. */
export const SITE_VIEW_CATEGORIES = ['skin', 'pet', 'player', 'splash'] as const
export type SiteViewCategory = typeof SITE_VIEW_CATEGORIES[number]

export interface SiteViewState {
  query: string
  sort: CatalogSort
  categories: readonly SiteViewCategory[]
  style?: string
}

export const DEFAULT_SITE_VIEW: SiteViewState = Object.freeze({
  query: '',
  sort: 'heat',
  categories: Object.freeze(['skin', 'splash'] as const),
})

const CATALOG_SORTS: readonly CatalogSort[] = ['heat', 'stars', 'latest']

/** A detail link can point outside the current filters. Never pick the first
 * matching parameter for an ambiguous link, especially before an install. */
export function readSiteSkin(search: string): string | null {
  const values = new URLSearchParams(search).getAll('skin')
  if (values.length === 0) return null
  return values.length === 1 ? values[0]! : ''
}

/** Push details independently of list edits. Only entries opened from the
 * catalog count toward the distance back to its original scroll position. */
export function pushSiteSkin(id: string): void {
  const url = new URL(window.location.href)
  const { history } = window
  const depth = url.searchParams.has('skin') ? history.state?.marketDetailDepth : 0
  url.searchParams.set('skin', id)
  try {
    history.pushState({ ...history.state, marketDetailDepth: Number.isSafeInteger(depth) ? depth + 1 : null }, '', url)
  } catch {
    // History writes may be throttled. The dialog and its copy action still work.
  }
}

export function closeSiteSkin(): void {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('skin')) return
  const { history } = window
  const depth = history.state?.marketDetailDepth
  try {
    if (Number.isSafeInteger(depth) && depth > 0 && depth < history.length) {
      history.go(-depth)
      return
    }
    // A shared link can be the first page in this tab. Close in place instead
    // of navigating to the sender's site or an unrelated history entry.
    url.searchParams.delete('skin')
    history.replaceState(history.state, '', url)
  } catch {
    // Keep the catalog usable if the browser refuses a history operation.
  }
}

function isSiteViewCategory(value: string): value is SiteViewCategory {
  return (SITE_VIEW_CATEGORIES as readonly string[]).includes(value)
}

/** Drop unknown values and duplicates, then keep the canonical category order. */
function canonicalCategories(values: Iterable<string>): SiteViewCategory[] {
  const present = new Set<string>()
  for (const value of values) present.add(value.trim())
  return SITE_VIEW_CATEGORIES.filter(category => present.has(category))
}

function isDefaultCategorySet(categories: readonly SiteViewCategory[]): boolean {
  if (categories.length !== DEFAULT_SITE_VIEW.categories.length) return false
  const present = new Set(categories)
  return DEFAULT_SITE_VIEW.categories.every(category => present.has(category))
}

function readSort(value: string | null): CatalogSort {
  return (CATALOG_SORTS as readonly string[]).includes(value ?? '') ? value as CatalogSort : 'heat'
}

function readCategories(value: string | null): readonly SiteViewCategory[] {
  if (value === null) return DEFAULT_SITE_VIEW.categories
  // An explicit empty set has to stay distinguishable from "no cat param".
  if (value.trim() === 'none') return []
  const categories = canonicalCategories(value.split(','))
  return categories.length > 0 ? categories : DEFAULT_SITE_VIEW.categories
}

/** Parse shareable view state from a location search string ("", "?q=..."). */
export function readSiteView(search: string): SiteViewState {
  const params = new URLSearchParams(search)
  const query = params.get('q')
  const style = styleFilters.find(option => option.id === params.get('style'))
  return {
    query: query ?? DEFAULT_SITE_VIEW.query,
    sort: readSort(params.get('sort')),
    categories: readCategories(params.get('cat')),
    ...(style && { style: style.id }),
  }
}

/**
 * Serialize the view into a location search string, keeping every parameter
 * this module does not own (dsh-media and future debug flags). Defaults are
 * omitted so a fresh page keeps a clean URL.
 */
export function writeSiteView(search: string, view: SiteViewState): string {
  const params = new URLSearchParams(search)
  if (view.query === '') params.delete('q')
  else params.set('q', view.query)
  if (view.sort === 'heat') params.delete('sort')
  else params.set('sort', view.sort)
  if (view.style && styleFilters.some(option => option.id === view.style)) params.set('style', view.style)
  else params.delete('style')
  const categories = canonicalCategories(view.categories)
  if (isDefaultCategorySet(categories)) params.delete('cat')
  else if (categories.length === 0) params.set('cat', 'none')
  else params.set('cat', categories.join(','))
  const serialized = params.toString()
  return serialized === '' ? '' : `?${serialized}`
}
