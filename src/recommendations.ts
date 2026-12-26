import { hasCatalogPreview } from './catalog-order.ts'
import { localizedSkinDescription, localizedSkinNameRecord } from './localized-copy.ts'
import type { CatalogFile, CatalogSkin, LocalizedSkinCopy } from './types.ts'

interface Item {
  id: string
  category?: string
  author: string
  repo: string
  package: string
  name: { zh: string; en: string }
  description: string
  localizedCopy?: LocalizedSkinCopy
  tags: string[]
  modes: string[]
  starsSnapshot?: number
  githubStars?: number
  screenshots: string[]
  marketScreenshots?: string[]
  subpath?: string
  review?: { compatibility: string; installation: string; preview: 'verified' | 'repository-card' }
  health?: { scan?: { result: string } }
}

function categoryOf(item: Item) {
  const { category } = item
  return category === 'pet' || category === 'player' || category === 'splash' ? category : 'skin'
}

// Many earlier listings have only a category or "appearance" for tags.
// Extract a small set of recognizable subjects from their display copy too.
const generic = new Set([
  'appearance', 'token-theme', 'light-dark', 'tokens', 'theme', 'skin', 'pet', 'desktop-pet', 'splash', 'player',
  'boot', 'startup', 'light', 'dark', 'dsh', 'plugin', 'deepseek', 'harness', 'client', 'web', 'desktop', 'windows', 'macos',
])
// "Rhodes Island" and "Animal Island" are unrelated, as are "Open Sea"
// and "OpenCode". Only match common title words through a known subject.
const titleStopWords = new Set('for the and with skin skins themes themed style inspired custom studio lab deep multi one eye care notes pack island open classic center new plus by interface workbench pro edition desktop'.split(' '))
const broad = new Set(['wallpaper', 'glass', 'motion', 'retro', 'animation', 'background', 'character', 'mascot', 'settings', 'sidebar', 'composer', 'animated', 'presets', 'status', 'brand'])
const topics: [string, RegExp][] = [
  ['glass', /玻璃|磨砂|glass|frosted/i], ['wallpaper', /壁纸|wallpaper/i], ['particles', /粒子|particles/i],
  ['retro', /复古|怀旧|retro|vintage/i], ['minimal', /极简|简约|minimal/i], ['pixel', /像素|pixel/i],
  ['terminal', /终端|terminal|\bcli\b/i], ['hud', /仪表|\bhud\b/i], ['cyberpunk', /赛博|霓虹|cyberpunk|neon/i],
  ['sci-fi', /科幻|机甲|sci-fi/i], ['paper', /纸张|报纸|羊皮纸|纸质|\bpaper\b/i], ['ink', /水墨|墨色|墨染|\bink\b/i],
  ['ocean', /海洋|海浪|深海|海面|ocean|\bsea\b/i], ['whale', /鲸|whale/i], ['cat', /猫|\bcat\b/i], ['dog', /狗|柴犬|\bdog\b/i],
  ['starry', /星空|星点|星座|深空|星河|星云|星海|星轨|starry|galaxy|nebula/i],
  ['windows-theme', /\b(?:windows ?(?:95|98|xp|2000|7|10|11)|win(?:95|98|xp|2000|7|10|11)|xp luna)\b/i],
  ['code', /代码块|语法高亮|代码高亮|code block|syntax highlighting/i],
  ['typewriter', /打字机|typewriter/i], ['monospace', /等宽|monospace/i],
  ['industrial', /工业|industrial/i], ['codex', /codex/i], ['eva', /新世纪福音战士|初号机|\beva\b|evangelion/i],
  ['live2d', /live2d/i], ['voice', /语音|配音|voice|\btts\b/i], ['memory', /记忆|memory/i],
  ['balance', /余额|balance/i], ['reminder', /提醒|通知|reminder/i], ['cursor', /鼠标|光标|cursor/i],
  ['eye-care', /护眼|eye[ -]?care/i], ['font', /字体|字重|衬线|font|typography/i], ['icons', /图标|\bicons?\b/i],
  ['bubbles', /气泡|bubble/i], ['sidebar', /侧栏|侧边栏|sidebar/i], ['composer', /输入框|composer/i],
  ['effort', /推理强度|思考档位|思考强度|effort/i], ['live-wallpaper', /动态壁纸|视频壁纸|live wallpaper/i],
  ['bilibili', /哔哩|b站|b 站|bilibili/i], ['netease', /网易云|netease/i], ['lyrics', /歌词|lyrics/i],
  ['music', /音乐|歌单|点歌|music/i], ['video', /视频|video/i], ['radio', /电台|radio/i], ['podcast', /播客|podcast/i],
  ['claude', /claude/i], ['chatgpt', /chatgpt/i], ['wechat', /微信|wechat/i], ['genshin', /原神|genshin/i],
  ['star-rail', /星穹铁道|星铁|star rail/i], ['zenless-zone-zero', /绝区零|zenless/i], ['arknights', /明日方舟|arknights/i],
  ['crt', /扫描线|\bcrt\b/i], ['bigfish', /大肥鱼|bigfish/i], ['warm', /暖色|暖白|暖米|\bwarm\b/i],
  ['palette', /色板|多套配色|palette/i],
]

function features(item: Item) {
  const title = `${item.name.zh} ${item.name.en}`.toLowerCase()
  const description = localizedSkinDescription(item.description, item.localizedCopy, 'zh') ?? ''
  const terms = new Map<string, number>()
  function add(word: string, weight: number) {
    if (generic.has(word)) return
    terms.set(word, Math.max(terms.get(word) ?? 0, weight))
  }
  for (const word of item.tags) add(word.toLowerCase(), 2)
  for (const word of title.match(/[a-z][a-z0-9]{2,}/g) ?? []) if (!titleStopWords.has(word)) add(word, 2)
  for (const [tag, pattern] of topics) {
    if (pattern.test(title)) add(tag, 4)
    else if (pattern.test(description)) add(tag, 1)
  }
  return terms
}

function sharedTerms(a: Map<string, number>, b: Map<string, number>) {
  const shared: { value: string; weight: number }[] = []
  for (const [value, weight] of a) {
    const other = b.get(value)
    if (other !== undefined) shared.push({ value, weight: (weight * 0.7 + other * 0.3) * (broad.has(value) ? 0.5 : 1) })
  }
  return shared.sort((x, y) => y.weight - x.weight)
}

function sharedMode(a: Item, b: Item) {
  const mode = a.modes[0]
  return a.modes.length === 1 && (mode === 'light' || mode === 'dark') && b.modes.includes(mode) ? mode : undefined
}

export type RecommendationReason =
  | { kind: 'tag'; value: string }
  | { kind: 'author' }
  | { kind: 'mode'; value: 'light' | 'dark' }
  | { kind: 'category'; value: 'skin' | 'pet' | 'player' | 'splash' }

export function recommendationReason(current: Item, candidate: Item): RecommendationReason {
  const topic = sharedTerms(features(current), features(candidate))[0]
  if (topic) return { kind: 'tag', value: topic.value }
  if (current.author === candidate.author) return { kind: 'author' }
  const mode = sharedMode(current, candidate)
  if (mode) return { kind: 'mode', value: mode }
  return { kind: 'category', value: categoryOf(candidate) }
}

// Stable per-pair variation keeps low-information listings from inheriting
// the same global leaderboard. It never outweighs a specific shared tag.
function tieBreak(source: string, candidate: string) {
  let hash = 2166136261
  for (const part of [source, candidate]) {
    for (let i = 0; i < part.length; i++) hash = Math.imul(hash ^ part.charCodeAt(i), 16777619)
  }
  return (hash >>> 0) / 0x100000000
}

/** Build once per catalog. The host sends four ids, detail views can request more locally. */
export function createRecommender<T extends Item>(catalog: readonly T[], stars?: ReadonlyMap<string, number>) {
  const candidates = catalog.filter(item => item.review?.compatibility === 'verified'
    && item.health?.scan?.result !== 'fail' && (item.review.preview !== 'repository-card' || hasCatalogPreview(item)))
    .map(item => ({
      item, category: categoryOf(item), terms: features(item),
      quality: (item.review?.installation === 'verified' ? 0.4 : 0) + (hasCatalogPreview(item) ? 0.3 : 0)
        + Math.min(0.15, Math.log1p(stars?.get(item.id) ?? item.starsSnapshot ?? item.githubStars ?? 0) * 0.03),
    }))

  return (current: T, limit = 4): T[] => {
    const terms = features(current)
    const category = categoryOf(current)
    const ranked = []
    for (const candidate of candidates) {
      const { item } = candidate
      if (item.id === current.id || candidate.category !== category || item.package === current.package) continue
      const shared = sharedTerms(terms, candidate.terms)
      // A long description mentioning many unrelated settings should not
      // outrank a focused match on the subject of the current skin.
      const similarity = shared.slice(0, 4).reduce((score, term, i) => score + term.weight / (i + 1), 0)
      const mode = sharedMode(current, item) === undefined ? 0 : item.modes.length === 1 ? 1.2 : 0.5
      const score = similarity + mode + (item.author === current.author ? 1.5 : 0)
        + candidate.quality + tieBreak(current.id, item.id) * 0.9
      ranked.push({ item, score, topic: shared[0]?.value })
    }
    // Discount repeated subjects and creators after each pick. The first
    // four remain a stable prefix when the reader asks for more.
    const result: T[] = []
    while (ranked.length > 0 && result.length < Math.min(limit, 24)) {
      let best = 0
      for (let i = 1; i < ranked.length; i++) if (ranked[i].score > ranked[best].score) best = i
      const [chosen] = ranked.splice(best, 1)
      result.push(chosen.item)
      for (let i = ranked.length - 1; i >= 0; i--) {
        const row = ranked[i]
        if (row.item.repo === chosen.item.repo || row.item.package === chosen.item.package) ranked.splice(i, 1)
        else {
          if (row.item.author === chosen.item.author) row.score -= 3
          if (row.topic && row.topic === chosen.topic) row.score -= 0.6
        }
      }
    }
    return result
  }
}

/** Preview and live host expose the same localized metadata and short id list. */
export function catalogRecommendations(catalog: CatalogFile): CatalogSkin[] {
  const skins = catalog.skins.map(skin => {
    const localizedCopy = catalog.displayCopy?.skins[skin.id]
    return {
      ...skin,
      ...(localizedCopy === undefined ? {} : { name: localizedSkinNameRecord(skin.name, localizedCopy), localizedCopy }),
      githubStars: skin.starsSnapshot,
      starsStale: false,
      ...(catalog.heat?.[skin.id] === undefined ? {} : { heat: catalog.heat[skin.id] }),
    }
  })
  const recommendFor = createRecommender(skins)
  return skins.map(skin => ({ ...skin, recommendations: recommendFor(skin).map(item => item.id) }))
}
