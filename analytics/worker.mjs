const guides = ['stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial']
const events = ['view', 'open']
const sources = ['home', 'search', 'related', ...guides]
// Increments for impressions, details, install intentions respectively.
const actions = new Map([
  ['view', [1, 0, 0]],
  ['detail', [0, 1, 0]],
  ['install', [0, 0, 1]],
  ['view-detail', [1, 1, 0]],
  ['view-install', [1, 0, 1]],
])
const maxIds = 16
const legacyBytes = 'skin:'.length + 96
const maxBytes = 's:industrial:view:'.length + maxIds * 96 + maxIds - 1
const validId = /^[a-zA-Z0-9._-]{1,96}$/
const origin = 'https://kingofsoysauce.github.io'

const incrementGuide = `
  INSERT INTO guide_daily (day, guide, views, opens)
  VALUES (date('now', '+8 hours'), ?, ?, ?)
  ON CONFLICT (day, guide) DO UPDATE SET
    views = views + excluded.views,
    opens = opens + excluded.opens
`

const incrementSkin = `
  INSERT INTO skin_daily (day, skin, views)
  VALUES (date('now', '+8 hours'), ?, 1)
  ON CONFLICT (day, skin) DO UPDATE SET views = views + 1
`

function incrementSource(count) {
  // Only the number of placeholders varies. A full batch uses 80 bindings
  // and one statement, including any updates to the legacy aggregate.
  const row = "(date('now', '+8 hours'), ?, ?, ?, ?, ?)"
  return `
    INSERT INTO skin_source_daily (day, skin, source, impressions, details, installs)
    VALUES ${Array(count).fill(row).join(', ')}
    ON CONFLICT (day, skin, source) DO UPDATE SET
      impressions = impressions + excluded.impressions,
      details = details + excluded.details,
      installs = installs + excluded.installs
  `
}

// Fetch only the public list. No inbound headers, URLs or candidate IDs
// are passed to the site, and even a cache miss uses the same fixed URL.
async function loadIds() {
  // Our Workers compatibility date rejects redirect: 'error'. Keep redirects
  // unfollowed and reject the 3xx response below, before parsing any IDs.
  const response = await fetch('https://kingofsoysauce.github.io/dsh-skin-market/skin-ids.json', {
    method: 'GET', credentials: 'omit', redirect: 'manual', referrerPolicy: 'no-referrer',
    cf: { cacheTtl: 900, cacheEverything: true },
  })
  if (!response.ok || response.redirected) return null
  const ids = await response.json()
  if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string' && validId.test(id))) return null
  return new Set(ids)
}

let cachedIds = null
let expires = 0
let loading
async function publicIds() {
  if (Date.now() < expires) return cachedIds
  // Concurrent requests share one refresh. An unavailable list fails closed
  // with a short backoff, even if we had an earlier valid response.
  loading ??= loadIds().catch(() => null).then(ids => {
    cachedIds = ids
    expires = Date.now() + (ids ? 60_000 : 10_000)
    loading = undefined
    return ids
  })
  return loading
}

const reply = status => new Response(null, { status, headers: { 'Access-Control-Allow-Origin': origin } })

async function countSource(body, env) {
  const [, source, action, list, ...extra] = body.split(':')
  const counts = actions.get(action)
  if (!counts || !list || extra.length) return reply(400)
  if (source === 'direct' ? action !== 'install' : !sources.includes(source)) return reply(400)
  const skins = list.split(',')
  if (skins.length > (action === 'view' ? maxIds : 1) || new Set(skins).size !== skins.length
    || !skins.every(id => validId.test(id))) return reply(400)

  // Separate fixed buckets keep background views from spending click quota.
  const key = counts[1] ? 's:detail' : counts[2] ? 's:install' : 's:view'
  if (!(await env.LIMITER.limit({ key })).success) return reply(429)
  const ids = await publicIds()
  if (!ids) return reply(503)
  if (!skins.every(id => ids.has(id))) return reply(400)

  const values = skins.flatMap(id => [id, source, ...counts])
  const result = await env.DB.prepare(incrementSource(skins.length)).bind(...values).run()
  return reply(result.success ? 204 : 503)
}

async function count(request, env) {
  const url = new URL(request.url)
  if (url.href !== url.origin + '/count') return reply(404)
  if (request.method !== 'POST') return reply(405)
  if (request.headers.has('Cookie') || request.headers.has('Authorization')) return reply(403)
  const type = request.headers.get('Content-Type')?.toLowerCase()
  if ((type !== 'text/plain' && type !== 'text/plain;charset=utf-8') || request.headers.has('Content-Encoding')) return reply(415)

  const length = request.headers.get('Content-Length')
  if (length !== null && Number(length) > maxBytes) return reply(413)
  const reader = request.body?.getReader()
  if (!reader) return reply(400)
  // Compare exact ASCII bytes, including any BOM or trailing whitespace.
  // A streaming request need not include a Content-Length header.
  let body = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (body.length + value.byteLength > maxBytes) {
      await reader.cancel()
      return reply(413)
    }
    body += String.fromCharCode(...value)
  }
  if (!body.startsWith('s:') && Math.max(body.length, Number(length)) > legacyBytes) return reply(413)
  if (length !== null && length !== String(body.length)) return reply(400)
  if (body === 'page:view') {
    if (request.headers.get('DNT') === '1' || request.headers.get('Sec-GPC') === '1') return reply(204)
    if (!(await env.LIMITER.limit({ key: body })).success) return reply(429)
    const result = await env.DB.prepare(`
      INSERT INTO page_daily (day, views) VALUES (date('now', '+8 hours'), 1)
      ON CONFLICT (day) DO UPDATE SET views = views + 1
    `).run()
    return reply(result.success ? 204 : 503)
  }
  if (body.startsWith('s:')) return countSource(body, env)
  const [kind, value, ...extra] = body.split(':')
  if (extra.length || !value) return reply(400)
  const skin = kind === 'skin'
  if (skin ? !validId.test(value) : !guides.includes(kind) || !events.includes(value)) return reply(400)

  // All skin requests share one rate limit, including unlisted IDs.
  const allowance = await env.LIMITER.limit({ key: skin ? 'skin' : body })
  if (!allowance.success) return reply(429)
  if (skin) {
    const ids = await publicIds()
    if (!ids) return reply(503)
    if (!ids.has(value)) return reply(400)
  }
  const statement = skin
    ? env.DB.prepare(incrementSkin).bind(value)
    : env.DB.prepare(incrementGuide).bind(kind, Number(value === 'view'), Number(value === 'open'))
  const result = await statement.run()
  return reply(result.success ? 204 : 503)
}

export default {
  // Shanghai midnight. Expire old slots even when the site has no traffic.
  async scheduled(_event, env) {
    await env.DB.prepare("DELETE FROM page_daily WHERE day < date('now', '+8 hours', '-89 days')").run()
    await env.DB.prepare("DELETE FROM market_quarter WHERE day < date('now', '+8 hours', '-29 days')").run()
  },

  async fetch(request, env) {
    if (request.headers.get('Origin') !== origin) return new Response(null, { status: 403 })
    try {
      return await count(request, env)
    } catch {
      // Never log request or binding errors, or reflect them to the caller.
      return reply(503)
    }
  },
}
