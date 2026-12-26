import { describe, expect, it } from 'vitest'
import { catalogRecommendations, createRecommender, recommendationReason } from '../src/recommendations.ts'
import { loadCatalog } from '../src/catalog.ts'
import type { SkinEntry } from '../src/types.ts'

const catalog = loadCatalog()
const verified = { compatibility: 'verified', installation: 'verified', preview: 'verified' } as const
function entry(id: string, overrides: Partial<SkinEntry> = {}): SkinEntry {
  return {
    ...catalog.skins[0], id, author: id, repo: `https://github.com/${id}/skin`, package: id,
    category: 'skin', name: { zh: '主题', en: 'Theme' }, description: '', tags: ['appearance'],
    modes: ['light', 'dark'], screenshots: [], marketScreenshots: [], review: verified,
    starsSnapshot: 0, health: undefined, ...overrides,
  }
}

describe('related market entries', () => {
  it('keeps the compatibility gate, excludes failed and duplicate installs, and never pads across categories', () => {
    const current = entry('source')
    const manual = entry('manual', { review: { ...verified, installation: 'manual-only' } })
    const recommendFor = createRecommender([
      current, manual, entry('pet', { category: 'pet' }), entry('duplicate', { package: current.package }),
      entry('unknown', { review: undefined }), entry('unchecked', { review: { ...verified, compatibility: 'unverified' } }),
      entry('no-media', { review: { ...verified, preview: 'repository-card' } }),
      entry('failed', { health: { scan: { result: 'fail' } } as SkinEntry['health'] }),
    ])
    expect(recommendFor(current, 24)).toEqual([manual])
    expect(recommendationReason(current, manual)).toEqual({ kind: 'category', value: 'skin' })
  })

  it('matches bilingual subjects even with generic tags, and does not treat wallpaper as paper', () => {
    const current = entry('source', { name: { zh: '报纸主题', en: 'Newspaper' } })
    const paper = entry('paper', { name: { zh: '纸质皮肤', en: 'Paper' } })
    const wallpaper = entry('wallpaper', { name: { zh: '壁纸', en: 'Wallpaper' }, starsSnapshot: 100_000 })
    const recommendFor = createRecommender([current, paper, wallpaper])
    expect(recommendFor(current)[0]).toBe(paper)
    expect(recommendationReason(current, paper)).toEqual({ kind: 'tag', value: 'paper' })
    expect(recommendationReason(current, wallpaper).kind).toBe('category')
  })

  it('explains a common mode or author without attributing a style to a generic tag', () => {
    const current = entry('source', { modes: ['dark'] })
    expect(recommendationReason(current, entry('other'))).toEqual({ kind: 'mode', value: 'dark' })
    expect(recommendationReason(current, entry('other', { author: current.author }))).toEqual({ kind: 'author' })
  })

  it('matches visual subjects rather than incidental words or supported operating systems', () => {
    const terminal = entry('terminal', { name: { zh: '罗德岛终端', en: 'Rhodes Island Terminal' } })
    const pet = entry('animal', { name: { zh: '动物岛主题', en: 'Animal Island' } })
    const xp = entry('xp', { name: { zh: 'Windows XP Luna', en: 'Windows XP' } })
    expect(recommendationReason(terminal, pet).kind).toBe('category')
    expect(recommendationReason(xp, entry('other', { tags: ['windows'] })).kind).toBe('category')
    expect(recommendationReason(xp, entry('win', { name: { zh: 'Windows 98 主题', en: 'Win98' } }))).toEqual({ kind: 'tag', value: 'windows-theme' })
    expect(recommendationReason(entry('night', { name: { zh: '星空主题', en: 'Starry Sky' } }),
      entry('dusk', { description: '深空配色，星座连线。' }))).toEqual({ kind: 'tag', value: 'starry' })
  })

  it('spreads similar matches across authors and repositories before returning more from the same creator', () => {
    const current = entry('source')
    const same = Array.from({ length: 6 }, (_, i) => entry(`same-${i}`, { author: 'one' }))
    const other = entry('other')
    const duplicate = entry('another-package', { author: 'one', repo: same[0].repo })
    const results = createRecommender([...same, other, duplicate])(current, 24)
    expect(results.slice(0, 2)).toContain(other)
    expect(new Set(results.map(item => item.repo)).size).toBe(results.length)
    expect(results).toHaveLength(7)
  })

  it('keeps the first four stable, with up to 24 local results and different sets for sparse source metadata', () => {
    const items = Array.from({ length: 50 }, (_, i) => entry(`item-${i}`))
    const recommendFor = createRecommender(items)
    const groups = new Set<string>()
    for (const source of items) {
      const full = recommendFor(source, 100)
      expect(full).toHaveLength(24)
      expect(full).not.toContain(source)
      expect(full.slice(0, 4)).toEqual(recommendFor(source))
      groups.add(full.slice(0, 4).map(x => x.id).sort().join('|'))
    }
    expect(groups.size).toBeGreaterThan(25)
  })

  it('uses the same display copy and ranking for host ids and expanded client results', () => {
    const sources = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'].map(id => entry(id))
    const response = catalogRecommendations({ ...catalog, skins: sources, displayCopy: { skins: {
      first: { name: { zh: '护眼' } }, second: { description: { zh: '护眼' } },
    } } })
    const client = response.map(({ starsSnapshot: _snapshot, ...rest }) => rest)
    const getRelated = createRecommender(client)
    expect(response[0].recommendations[0]).toBe('second')
    for (const source of client) {
      expect(source.recommendations).toHaveLength(4)
      expect(getRelated(source, 24).slice(0, 4).map(item => item.id)).toEqual(source.recommendations)
    }
  })
})
