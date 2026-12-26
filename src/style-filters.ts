import { marketCategory, type CatalogSearchEntry } from './catalog-search.ts'

export const styleFilters = [
  { id: 'minimal', zh: '极简', en: 'Minimal' },
  { id: 'glass', zh: '玻璃', en: 'Glass' },
  { id: 'dark', zh: '深色', en: 'Dark' },
  { id: 'light', zh: '浅色', en: 'Light' },
  { id: 'anime', zh: '二次元', en: 'Anime' },
  { id: 'pixel', zh: '像素', en: 'Pixel art' },
  { id: 'retro', zh: '复古', en: 'Retro' },
  { id: 'live-wallpaper', zh: '动态壁纸', en: 'Live wallpaper' },
  { id: 'industrial', zh: '工业风', en: 'Industrial' },
  { id: 'eye-care', zh: '护眼', en: 'Eye comfort' },
  { id: 'cyberpunk', zh: '赛博朋克', en: 'Cyberpunk' },
  { id: 'terminal', zh: '终端', en: 'Terminal' },
  { id: 'whale', zh: '鲸鱼', en: 'Whales' },
  { id: 'music', zh: '音乐', en: 'Music' },
] as const

export type StyleFilterId = typeof styleFilters[number]['id']
export type GuideId = 'glass' | 'code' | 'retro' | 'industrial'

type Entry = CatalogSearchEntry & {
  modes?: readonly string[]
  health?: { scan?: { result: string } }
}

// A general "retro" tag also appears on unrelated palette and wallpaper
// plugins. The millennium desktop guide needs a more specific reference.
const classicDesktop = /千禧|拨号上网|门户网站|麦金塔|复古桌面|老版\s*QQ|\b(?:windows[ -]?(?:95|98|2000|xp|vista|7)|xp luna|macintosh|ms-dos|y2k|frutiger aero|(?:qq|im)\s*200\d|(?:19)?90s|2000s)\b/i
const wallpaper = /(?:自定义|更换|上传|选择|轮播|分区|本地).{0,8}(?:壁纸|背景图)|(?:壁纸|背景图).{0,8}(?:上传|调节|轮换|模糊|透明度)|(?:custom|local|rotating|per-panel) (?:wallpapers?|backgrounds?)/i
const codeReading = /代码(?:高亮|配色|渲染|字体|字号|着色)|代码块.{0,10}(?:语法|配色|字号|高亮|行号|关键字)|代码[、和与及].{0,14}配色|(?:关键字|语法|工具输出)高亮|(?:折叠|收起).{0,9}(?:工具|思考)|(?:思考|工具调用|工具输出).{0,9}(?:折叠|收起)|opencode\s*(?:配色|调色板)|\b(?:syntax[- ]highlighting|code[- ](?:colors?|highlighting|fonts?)|collapsible (?:reasoning|tool)|opencode (?:palette|colors?))\b/i
const styles: Record<StyleFilterId, RegExp> = {
  minimal: /极简|简约(?!\s*\d)|简洁留白|\b(?:minimal(?:ist|ism)?|clean[- ]ui)\b/i,
  glass: /玻璃|磨砂|亚克力|\b(?:glass(?:morphism)?|liquidglass|liteglass|frosted|acrylic)\b/i,
  dark: /深色|暗色|暗黑|夜间模式|明暗|深浅|日夜模式|\bdark\b/i,
  light: /浅色|亮色|明亮主题|明暗|深浅|日夜模式|\blight\b/i,
  anime: /二次元|动漫|立绘|番剧|初音未来|原神|星穹铁道|明日方舟|绝区零|蔚蓝档案|崩坏|鸣潮|新世纪福音战士|\b(?:anime|manga|genshin|star[- ]rail|arknights|zenless[- ]zone[- ]zero|hatsune miku|blue[- ]archive|evangelion|wuthering waves)\b/i,
  pixel: /像素(?:风|画|艺术|渲染|素材|小猫|农场|.{0,4}(?:桌宠|宠物|主题|皮肤))|\b(?:pixel[- ](?:art(?:work)?|rendering|companion|pet|style)|pixelated|8[- ]?bit)\b/i,
  retro: /复古|怀旧|老式|像素风|蒸汽波|\b(?:retro|vintage|crt|vaporwave)\b/i,
  'live-wallpaper': /(?:动态|动效|实时|视频|循环|动画|GIF|MP4)(?:全屏|电影|场景)?(?:壁纸|背景)|(?:壁纸|背景)(?:支持|可用|可选)?(?:视频|动画|动效)|\b(?:live|animated|video|dynamic|moving|gif)[- ](?:wallpapers?|backgrounds?)\b/i,
  industrial: /工业|战术|设施终端|切角边框|机甲|\b(?:industrial|tactical|chamfered borders?)\b/i,
  'eye-care': /护眼|低蓝光|减少眼疲劳|\b(?:eye[- ]?(?:care|comfort|friendly)|low blue light)\b/i,
  cyberpunk: /赛博朋克|赛博霓虹|赛博风|\b(?:cyberpunk|synthwave)\b/i,
  terminal: /终端(?:风|皮肤|主题|美学|界面|面板)|(?:黑客|工业|设施|复古|荧光|磷光|罗德岛)终端|\b(?:terminal|command[- ]line)[- ](?:style|theme|skin|aesthetics?)\b/i,
  whale: /鲸|\bwhales?\b/i,
  music: /音乐|听歌|歌单|歌词|点歌|网易云|\b(?:music(?! notes?\b)|lyrics|netease)\b/i,
}

// Exclude negative clauses before matching; a subsequent positive clause
// can still name another feature. Do not strip "不透明度" or "无缝循环".
const negated = /(?:已移除|不(?:再|会)?(?:带|含|包含|使用|支持|提供|改|添加|启用|显示|注入|加入|涉及|影响|修改)|未(?:提供|包含|支持)|没有|无(?=动效|动画|壁纸|玻璃|背景|深色|浅色))[^，。；,;.!?？！\n]*|\b(?:removed|no|without|not|never|doesn't|doesn’t|lacks)\b[^;.!?，。；\n]*?(?=\s+(?:but|with|while)\b|[;.!?，。；\n]|$)/gi
const unchanged = /(?:^|[，。；;.!?\n])[^，。；;.!?\n]*(?:不在范围内|仍在路线图|仍由 DSH 控制|保持(?:不变|原样)|out of scope|on the roadmap|stays? (?:exactly as shipped|untouched)|remain(?:s)? (?:unchanged|DSH-controlled))/gi
const legacyTags = new Set(['retro', 'glass', 'wallpaper', 'motion', 'token-theme', 'light-dark', 'appearance', 'pastel', 'pet', 'player', 'splash'])
const cache = new WeakMap<Entry, { title: string; text: string; excluded: string; tags: string }>()

function signals(entry: Entry) {
  const cached = cache.get(entry)
  if (cached) return cached
  const copy = entry.localizedCopy
  const descriptions = copy?.descriptionPolicy === 'omit' ? [] : [
    copy?.description?.zh ?? entry.description, copy?.description?.en ?? entry.description,
  ]
  const title = [copy?.name?.zh ?? entry.name.zh, copy?.name?.en ?? entry.name.en].join('\n')
  const display = [title, ...descriptions].join('\n')
  const excluded: string[] = []
  const remove = (clause: string) => { excluded.push(clause); return '\n' }
  const text = display.replace(negated, remove).replace(unchanged, remove)
  const result = { title, text, excluded: excluded.join('\n'), tags: entry.tags.join('\n') }
  cache.set(entry, result)
  return result
}

// A mention of the original brand mark, an optional mascot, or support
// for another plugin is not evidence that this is a whale-themed design.
const whaleSubject = [
  /鲸(?:鱼)?(?:娘|女仆|男仆)?(?:主题|皮肤|壁纸|背景)|默认(?:是|为)鲸/,
  /鲸.{0,12}(?:游动|游过|巡游|追鱼)/,
  /^(?:蓝|小|白|虎)?鲸(?:鱼)?(?:娘|女仆|男仆|$)/,
  /\bwhales?[- ](?:girl[- ])?(?:theme|skin|wallpaper|background|swims?)\b|^whale$/i,
]
const whaleCharacter = [
  /鲸(?:鱼)?(?:娘|女仆|男仆)?(?:桌宠|悬浮桌宠|挂件|伙伴|开机动画)/,
  /(?:一只|一条|一颗|默认|聚成).{0,10}鲸|宠物是.{0,16}whale|鲸鱼娘.{0,15}形象/i,
  /\bwhales?[- ](?:girl[- ])?(?:pet|mascot|companion)\b/i,
]
const whaleReference = [
  /(?:附带|另带|可选|支持|兼容|替换|去掉|移除|隐藏|原有|原版|默认的|没有|不带).{0,20}鲸/,
  /鲸.{0,12}(?:换成|替换|移除|标识|标记|图标|字标)|鲸标/,
  /[-_]whale[-_]|\b(?:no|without|optional|includes?|supports?|original|replaces?|removes?|hides?)\b.{0,32}\bwhales?\b/i,
  /\bwhale[- ](?:logo|mark|icon|remover)\b/i,
]

function hasWhaleTheme({ title, text, tags, excluded }: ReturnType<typeof signals>, category: ReturnType<typeof marketCategory>) {
  if (/鲸|whale/i.test(title) && !whaleReference.some(pattern => pattern.test(title))) return true
  const tagged = /^(?:ascii-)?whale(?:-girl|-boy|-maid|-pet)?$/im.test(tags)
  if (!styles.whale.test(text)) return tagged && !styles.whale.test(excluded)
  // For a full skin, a mascot in the feature list is weak evidence. Require
  // it to be the lead subject. For pets and startup animations it is the product.
  return text.split('\n').some(line => line.split(/[，。；,;.!?]/).some((clause, index) => {
    const part = clause.trim()
    if (!styles.whale.test(part) || whaleReference.some(pattern => pattern.test(part))) return false
    if (tagged || whaleSubject.some(pattern => pattern.test(part))) return true
    return (index === 0 || category === 'pet' || category === 'splash') && whaleCharacter.some(pattern => pattern.test(part))
  }))
}

export function matchesStyle(skin: Entry, id: string): boolean {
  if (!Object.hasOwn(styles, id)) return false
  const source = signals(skin)
  if (id === 'whale') return hasWhaleTheme(source, marketCategory(skin))
  const { title, text, excluded, tags } = source
  if (id === 'pixel' && /像素|\bpixel\b/i.test(title + '\n' + tags)) return true
  // A rotating wallpaper playlist or a pet listening to music is not a music feature.
  if (id === 'music' && marketCategory(skin) !== 'player' && !styles.music.test(title + '\n' + tags)) {
    return /音乐|歌单|歌词|点歌|网易云|\bmusic (?:widget|controls?|player|library|panel|box)\b/i.test(text)
  }
  const pattern = styles[id as StyleFilterId]
  if (pattern.test(text) || (id === 'retro' && classicDesktop.test(text))) return true
  if (pattern.test(excluded)) return false
  if (id === 'live-wallpaper' && /壁纸|动效|动画|wallpapers?|animation|motion/i.test(excluded)) return false
  if ((id === 'dark' || id === 'light') && skin.modes?.length === 1) return skin.modes[0] === id
  if (id === 'terminal' && (skin.tags.includes('terminal') || /终端$|\bterminal$/i.test(skin.name.zh) || /\bterminal$/i.test(skin.name.en))) return true
  // Older automatic bundles use "retro" even for modern palette switchers.
  // Require corroboration for those bundles when editorial copy is available.
  if ((id === 'retro' || id === 'glass') && skin.localizedCopy?.description && skin.tags.length > 1 && skin.tags.every(tag => legacyTags.has(tag))) {
    return id === 'glass' && skin.tags.includes('glass') && /半透明|模糊|translucen|blur/i.test(text)
  }
  return pattern.test(tags)
}

export function matchesGuide(skin: Entry, guide: string): boolean {
  if (marketCategory(skin) !== 'skin' || skin.health?.scan?.result === 'fail') return false
  const { text } = signals(skin)
  switch (guide) {
    case 'glass': return styles.glass.test(text) || styles['live-wallpaper'].test(text) || wallpaper.test(text)
    case 'code': return codeReading.test(text)
    case 'retro': return classicDesktop.test(text)
    case 'industrial': return matchesStyle(skin, 'industrial')
    default: return false
  }
}
