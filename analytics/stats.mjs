// Run from a checkout. Access is granted by Wrangler, never by the public site.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const wrangler = 'wrangler@4.177.0'
const usage = '用法：npm run stats -- [--skin <公开编号>] [--json]'
const names = {
  stars: '星空', ink: '东方留白', comic: '漫画贴纸', bubble: '聊天气泡',
  glass: '玻璃与壁纸', code: '读代码', retro: '千禧桌面', industrial: '工业风',
}
const sources = { home: '首页', search: '搜索', related: '相关推荐', direct: '直达详情' }
const percent = value => value == null ? '—' : value + '%'

function queryD1(sql) {
  const result = spawnSync('npx', [
    '--yes', wrangler, 'd1', 'execute', 'dsh-skin-market-guides', '--remote', '--json', '--command=' + sql,
  ], {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  if (result.status !== 0) {
    throw new Error('未能读取 Cloudflare D1。请确认网络、表结构和 Wrangler 的账号权限。\n检查登录状态可运行 npx ' + wrangler + ' whoami')
  }
  try { return JSON.parse(result.stdout) } catch { throw new Error('Cloudflare 未返回有效报表') }
}

export function runStats(args, execute = queryD1, output = console) {
  if (args.length === 1 && args[0] === '--help') return output.log(usage)
  let json = false
  let skin
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--json' && !json) json = true
    else if (args[i] === '--skin' && skin === undefined) {
      skin = args[++i]
      if (typeof skin !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(skin)) throw new Error(usage)
    } else throw new Error(usage)
  }

  // Wrangler's --command does not bind parameters. Encode the validated ID
  // as a SQLite text value, keeping even retired IDs queryable by exact match.
  const value = skin === undefined ? 'NULL' : `CAST(X'${Buffer.from(skin).toString('hex')}' AS TEXT)`
  const sql = [read('./report.sql'), read('./heat.sql'), read('./sources.sql').replaceAll(':skin', value),
    "SELECT day, views FROM page_daily WHERE day BETWEEN date('now', '+8 hours', '-6 days') AND date('now', '+8 hours') ORDER BY day DESC;"]
    .join('\n').replace(/^--.*$/gm, '').trim()
  const data = execute(sql)
  if (!Array.isArray(data) || data.length !== 4 || !data.every(item => item?.success && Array.isArray(item.results))) {
    throw new Error('Cloudflare 未返回有效报表')
  }
  const [guides, skins, rows, pageViews] = data.map(item => item.results)
  if (json) return output.log(JSON.stringify({ guides, skins, skin, sources: rows, pageViews }))

  const catalog = JSON.parse(read('../data/catalog.json'))
  const titles = new Map(catalog.skins.map(item => [item.id, catalog.displayCopy?.skins?.[item.id]?.name?.zh ?? item.name.zh]))
  output.log('在线皮肤市场 · 最近 7 天（含今天，上海时间）')
  if (skin === undefined) {
    output.log('全站页面浏览量（PV） · 仅列有记录的日期')
    if (pageViews.length) {
      output.log('累计 ' + pageViews.reduce((sum, row) => sum + row.views, 0) + ' 次')
      output.table(pageViews.map(row => ({ 日期: row.day, 浏览量: row.views })))
    } else output.log('暂无页面浏览记录。')
    output.log('选款指南')
    output.table(Object.fromEntries(guides.map(row => [names[row.guide] ?? row.guide, {
      曝光: row.views, 主动打开: row.opens, 打开率: percent(row.open_rate_pct),
    }])))
    output.log('近 7 天皮肤详情点击前十')
    if (!skins.length) output.log('暂无点击数据。')
    else output.table(skins.map(({ skin: id, clicks }, i) => ({
      排名: i + 1, 皮肤: titles.get(id) ?? id, 公开编号: id, 点击: clicks,
    })))
  }
  output.log(skin === undefined ? '全部皮肤的入口来源' : `入口来源 · ${titles.has(skin) ? titles.get(skin) + ' · ' : ''}${skin}`)
  output.table(Object.fromEntries(rows.map(row => [sources[row.source] ?? '专题 · ' + names[row.source], {
    曝光: row.impressions ?? '—', 详情点击: row.details ?? '—', 点击率: percent(row.click_rate_pct),
    点安装按钮: row.installs, 详情占比: percent(row.detail_share_pct),
  }])))
  output.log('点击率为详情点击数除以曝光数。详情占比只计算能归因的点击，旧记录只计入总榜。直达详情只记安装按钮点击。')
  output.log('仅含统计开启期间的访问。每页每个入口对同款皮肤的每种动作最多计一次。点安装按钮不代表安装成功。')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { runStats(process.argv.slice(2)) }
  catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
