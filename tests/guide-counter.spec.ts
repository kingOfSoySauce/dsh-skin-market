import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const schema = readFileSync(new URL('../analytics/schema.sql', import.meta.url), 'utf8')
const report = readFileSync(new URL('../analytics/report.sql', import.meta.url), 'utf8')
const heat = readFileSync(new URL('../analytics/heat.sql', import.meta.url), 'utf8')
const headers = { Origin: 'https://kingofsoysauce.github.io', 'Content-Type': 'text/plain;charset=UTF-8' }
const guides = ['stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial']
let db: DatabaseSync
let worker: typeof import('../analytics/worker.mjs').default

function bindings() {
  return {
    DB: {
      prepare: vi.fn((sql: string) => ({
        run: async () => {
          db.prepare(sql).run()
          return { success: true }
        },
        bind: (...values: (string | number)[]) => ({
          run: async () => {
            db.prepare(sql).run(...values)
            return { success: true }
          },
        }),
      })),
    },
    LIMITER: { limit: vi.fn(async (_input: { key: string }) => ({ success: true })) },
  }
}

function post(body: string, overrides: Record<string, string> = {}, path = '/count') {
  return new Request('https://counter.example' + path, { method: 'POST', headers: { ...headers, ...overrides }, body })
}

beforeEach(async () => {
  vi.resetModules()
  vi.stubGlobal('fetch', vi.fn())
  worker = (await import('../analytics/worker.mjs')).default
  db = new DatabaseSync(':memory:')
  db.exec(schema)
})
afterEach(() => {
  db.close()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('anonymous guide counts', () => {
  it('accepts only known pairs, increments atomically, and keeps no visitor fields', async () => {
    const env = bindings()
    const pairs = guides.flatMap(guide => ['view', 'open'].map(event => guide + ':' + event))
    const responses = await Promise.all([...pairs, 'ink:view', 'ink:view'].map(pair =>
      worker.fetch(post(pair, { Referer: 'https://example.org/other', 'User-Agent': 'ignored' }), env)))
    for (const response of responses) {
      expect(response.status).toBe(204)
      expect(response.body).toBeNull()
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(headers.Origin)
      expect(response.headers.has('Access-Control-Allow-Credentials')).toBe(false)
    }
    expect(env.LIMITER.limit.mock.calls.map(([value]) => value)).toEqual(
      expect.arrayContaining(pairs.map(key => ({ key }))),
    )
    const day = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
    expect(db.prepare('SELECT * FROM guide_daily ORDER BY guide').all()).toEqual(
      [...guides].sort().map(guide => ({ day, guide, views: guide === 'ink' ? 3 : 1, opens: 1 })))
    expect(fetch).not.toHaveBeenCalled()
  })

  it('allows simple CORS posts from the site without a referrer or credentials', async () => {
    const env = bindings()
    for (const type of ['text/plain', 'text/plain;charset=utf-8']) {
      const request = new Request('https://counter.example/count', {
        method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { ...headers, 'Content-Type': type }, body: 'stars:view',
      })
      const response = await worker.fetch(request, env)
      expect(response.status).toBe(204)
      expect([...response.headers]).toEqual([['access-control-allow-origin', headers.Origin]])
    }
    for (const Origin of ['null', headers.Origin + '.example', 'http://kingofsoysauce.github.io']) {
      const response = await worker.fetch(post('stars:view', { Origin }), env)
      expect(response.status).toBe(403)
      expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false)
    }
    expect(env.DB.prepare).toHaveBeenCalledTimes(2)
  })

  it('rejects other methods, origins, paths, formats, fields and unknown codes before calling either binding', async () => {
    const env = bindings()
    const rejected = [
      new Request('https://counter.example/count', { headers }),
      new Request('https://counter.example/count', { method: 'OPTIONS', headers }),
      new Request('https://counter.example/count', { method: 'POST', body: 'ink:view' }),
      post('ink:view', { Origin: headers.Origin + '.example' }),
      post('ink:view', { Cookie: 'x=1' }),
      post('ink:view', { Authorization: 'unexpected' }),
      post('ink:view', { 'Content-Type': 'application/json' }),
      post('ink:view', { 'Content-Type': 'text/plain;charset=us-ascii' }),
      post('ink:view', { 'Content-Type': 'text/plain;charset=UTF-8;foo=bar' }),
      post('ink:view', { 'Content-Encoding': 'gzip' }),
      post('ink:view', { 'Content-Length': '2' }),
      post('ink:view', {}, '/report'),
      post('ink:view', {}, '/count/'),
      post('ink:view', {}, '/count?'),
      post('ink:view', {}, '/count?guide=ink'),
      ...['', 'ink', 'other:view', 'ink:click', 'ink:detail', 'ink:install', 'ink:open:', 'ink:open:other', ' ink:view', 'INK:view',
        'skin:', 'skin:abc:open', 'skin:abc/def', 'skin:abc?', 'skin:abc\n', 'skin:中文', 'skin:abc%20', 'skin:' + 'a'.repeat(97),
        'ink:view\n', 'ink:view\0', '\uFEFFink:view', '{"guide":"ink","event":"view"}'].map(value => post(value)),
    ]
    for (const request of rejected) {
      const response = await worker.fetch(request, env)
      expect(response.status).toBeGreaterThanOrEqual(400)
      expect(response.status).toBeLessThan(500)
      expect(response.body).toBeNull()
    }
    expect(env.LIMITER.limit).not.toHaveBeenCalled()
    expect(env.DB.prepare).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('reads split chunks, enforcing the byte budget even without a length header', async () => {
    const env = bindings()
    function chunks(...parts: string[]) {
      const body = new ReadableStream({
        start(controller) {
          for (const part of parts) controller.enqueue(new TextEncoder().encode(part))
          controller.close()
        },
      })
      return new Request('https://counter.example/count', { method: 'POST', headers, body, duplex: 'half' } as RequestInit)
    }
    expect((await worker.fetch(chunks('in', 'k:', 'view'), env)).status).toBe(204)
    expect((await worker.fetch(chunks('skin:', '界'.repeat(33)), env)).status).toBe(413)
    expect((await worker.fetch(post('ink:view', { 'Content-Length': '102' }), env)).status).toBe(413)
    expect(env.DB.prepare).toHaveBeenCalledOnce()
  })

  it('does not write through a blocked or failed limiter, or expose internal errors', async () => {
    const env = bindings()
    env.LIMITER.limit.mockResolvedValueOnce({ success: false }).mockRejectedValueOnce(new Error('limiter unavailable'))
    expect((await worker.fetch(post('skin:listed'), env)).status).toBe(429)
    expect(fetch).not.toHaveBeenCalled()
    expect((await worker.fetch(post('glass:open'), env)).status).toBe(503)
    expect(env.DB.prepare).not.toHaveBeenCalled()
    env.DB.prepare.mockImplementationOnce(() => { throw new Error('database unavailable') })
    const failed = await worker.fetch(post('glass:open'), env)
    expect(failed.status).toBe(503)
    expect(failed.body).toBeNull()
  })

  it('keeps 90 Shanghai dates and reports seven dates including today, even for guides with no views', async () => {
    db.exec(schema)
    const insert = db.prepare("INSERT INTO guide_daily(day, guide, views, opens) VALUES(date('now', '+8 hours', ?), ?, ?, ?)")
    insert.run('-90 days', 'retro', 9, 9)
    insert.run('-89 days', 'retro', 1, 0)
    insert.run('-7 days', 'ink', 7, 7)
    insert.run('-6 days', 'ink', 2, 1)
    const env = bindings()
    await worker.fetch(post('ink:view'), env)
    await worker.fetch(post('code:open'), env)
    expect(db.prepare("SELECT views FROM guide_daily WHERE guide = 'retro'").all()).toEqual([{ views: 1 }])
    const rows = db.prepare(report).all()
    expect(rows).toHaveLength(guides.length)
    expect(rows[0]).toMatchObject({ guide: 'ink', views: 3, opens: 1, open_rate_pct: 33.33 })
    expect(rows.find(row => row.guide === 'code')).toMatchObject({ views: 0, opens: 1, open_rate_pct: null })
    expect(rows.find(row => row.guide === 'retro')).toEqual({
      guide: 'retro', views: 0, opens: 0, open_rate_pct: null,
    })
  })

  it('upgrades an existing database without writing to the retired counters', async () => {
    db.exec('ALTER TABLE guide_daily ADD COLUMN details INTEGER NOT NULL DEFAULT 0')
    db.exec('ALTER TABLE guide_daily ADD COLUMN installs INTEGER NOT NULL DEFAULT 0')
    db.exec(schema)
    const env = bindings()
    expect((await worker.fetch(post('glass:view'), env)).status).toBe(204)
    expect((await worker.fetch(post('glass:open'), env)).status).toBe(204)
    expect(db.prepare('SELECT views, opens, details, installs FROM guide_daily').get()).toEqual({
      views: 1, opens: 1, details: 0, installs: 0,
    })
  })
})

describe('public skin detail counts', () => {
  it('ranks the last seven Shanghai dates by total clicks with a stable top ten', () => {
    const seed = db.prepare("INSERT INTO skin_daily VALUES(date('now', '+8 hours', ?), ?, ?)")
    seed.run('-7 days', 'outdated', 500)
    seed.run('-6 days', 'ink', 19)
    seed.run('0 days', 'ink', 5)
    for (let i = 1; i < 14; i++) seed.run('0 days', 'item-' + i, i)
    const rows = db.prepare(heat).all()
    expect(rows).toHaveLength(10)
    expect(rows[0]).toEqual({ skin: 'ink', clicks: 24 })
    expect(rows[1]).toEqual({ skin: 'item-13', clicks: 13 })
    expect(rows[9]).toEqual({ skin: 'item-5', clicks: 5 })
  })
  it('uses one fixed public GET and one shared limit key, writing only listed exact IDs', async () => {
    const env = bindings()
    const longest = 'a'.repeat(96)
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['Ink.Theme_v2-1', longest]))
    const requests = ['Ink.Theme_v2-1', longest, 'Ink.Theme_v2-1', 'ink.theme_v2-1', 'unknown']
    const responses = await Promise.all(requests.map(id => worker.fetch(post('skin:' + id, {
      Referer: 'https://example.org/ignored', 'User-Agent': 'ignored',
    }), env)))
    expect(responses.map(r => r.status)).toEqual([204, 204, 204, 400, 400])
    expect(fetch).toHaveBeenCalledExactlyOnceWith('https://kingofsoysauce.github.io/dsh-skin-market/skin-ids.json', {
      method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'manual',
      cf: { cacheTtl: 900, cacheEverything: true },
    })
    expect(env.LIMITER.limit.mock.calls).toEqual(requests.map(() => [{ key: 'skin' }]))
    expect(env.DB.prepare).toHaveBeenCalledTimes(3)
    const day = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
    expect(db.prepare('SELECT * FROM skin_daily ORDER BY skin').all()).toEqual([
      { day, skin: 'Ink.Theme_v2-1', views: 2 }, { day, skin: longest, views: 1 },
    ])
    expect(db.prepare('SELECT * FROM guide_daily').all()).toEqual([])
  })

  it('refreshes expired IDs, fails closed on errors, and never sends client data on cache misses', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const env = bindings()
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json(['old']))
      .mockRejectedValueOnce(new Error('unavailable'))
      .mockResolvedValueOnce(Response.json(['new']))
    const send = async (id: string) => (await worker.fetch(post('skin:' + id), env)).status
    expect(await send('old')).toBe(204)
    expect(await send('new')).toBe(400)
    vi.advanceTimersByTime(60_001)
    expect(await send('old')).toBe(503)
    expect(await send('old')).toBe(503)
    expect(fetch).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(10_001)
    expect(await send('old')).toBe(400)
    expect(await send('new')).toBe(204)
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(env.DB.prepare).toHaveBeenCalledTimes(2)
  })

  it.each([
    () => new Response('["skin"]', { status: 302, headers: { Location: 'https://example.org/redirect' } }),
    () => new Response('error', { status: 500 }),
    () => new Response('not json'),
    () => Response.json({ ids: ['skin'] }),
    () => Response.json(['skin', 'invalid id']),
    () => Response.json(['skin', 123]),
  ])('refuses unavailable or malformed skin lists', async makeResponse => {
    const env = bindings()
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse())
    const response = await worker.fetch(post('skin:skin'), env)
    expect(response.status).toBe(503)
    expect(response.body).toBeNull()
    expect(env.DB.prepare).not.toHaveBeenCalled()
  })

  it('prunes skin counts older than 90 Shanghai dates on insertion', async () => {
    const env = bindings()
    const seed = db.prepare("INSERT INTO skin_daily(day, skin, views) VALUES(date('now', '+8 hours', ?), 'skin', ?)")
    seed.run('-90 days', 3)
    seed.run('-89 days', 2)
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['skin']))
    expect((await worker.fetch(post('skin:skin'), env)).status).toBe(204)
    expect(db.prepare('SELECT views FROM skin_daily ORDER BY day').all()).toEqual([{ views: 2 }, { views: 1 }])
  })
})

describe('skin events by discovery source', () => {
  it('upserts all sixteen impressions in one statement and separates the same skin across sources', async () => {
    const env = bindings()
    const ids = Array.from({ length: 16 }, (_, i) => String(i).padStart(96, 'a'))
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(ids))
    const body = 's:industrial:view:' + ids.join(',')
    expect((await worker.fetch(post(body, { 'Content-Length': String(body.length) }), env)).status).toBe(204)
    expect(env.DB.prepare).toHaveBeenCalledOnce()
    expect(env.LIMITER.limit).toHaveBeenCalledExactlyOnceWith({ key: 's:view' })
    const count = db.prepare('SELECT count(*) AS n, sum(impressions) AS impressions FROM skin_source_daily')
    expect(count.get()).toEqual({ n: 16, impressions: 16 })
    expect((await worker.fetch(post(body), env)).status).toBe(204)
    for (const source of ['home', 'search', 'related', ...guides.filter(id => id !== 'industrial')]) {
      expect((await worker.fetch(post('s:' + source + ':view:' + ids[0]), env)).status).toBe(204)
    }
    expect(count.get()).toEqual({ n: 26, impressions: 42 })
    const rows = db.prepare('SELECT * FROM skin_source_daily WHERE skin = ?').all(ids[0])
    expect(rows).toHaveLength(11)
    const day = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
    for (const row of rows) {
      expect(row).toEqual({
        day, skin: ids[0], source: row.source, impressions: row.source === 'industrial' ? 2 : 1, details: 0, installs: 0,
      })
    }
    expect(db.prepare('SELECT * FROM skin_daily').all()).toEqual([])
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('mirrors only detail increments to the old ranking, preserving existing counts and guide totals', async () => {
    const env = bindings()
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['Theme.v2_1']))
    for (const body of [
      'code:open', 'skin:Theme.v2_1', 's:home:view-detail:Theme.v2_1', 's:home:detail:Theme.v2_1',
      's:home:install:Theme.v2_1', 's:code:view-install:Theme.v2_1', 's:related:detail:Theme.v2_1',
      's:code:detail:Theme.v2_1', 's:direct:install:Theme.v2_1',
    ]) expect((await worker.fetch(post(body), env)).status, body).toBe(204)

    const rows = db.prepare('SELECT source, impressions, details, installs FROM skin_source_daily ORDER BY source').all()
    expect(rows).toEqual([
      { source: 'code', impressions: 1, details: 1, installs: 1 },
      { source: 'direct', impressions: 0, details: 0, installs: 1 },
      { source: 'home', impressions: 1, details: 2, installs: 1 },
      { source: 'related', impressions: 0, details: 1, installs: 0 },
    ])
    expect(db.prepare(heat).all()).toEqual([{ skin: 'Theme.v2_1', clicks: 5 }])
    expect(db.prepare('SELECT guide, views, opens FROM guide_daily').all()).toEqual([{ guide: 'code', views: 0, opens: 1 }])
    expect(env.LIMITER.limit.mock.calls.map(([entry]) => entry.key)).toEqual([
      'code:open', 'skin', 's:detail', 's:detail', 's:install', 's:install', 's:detail', 's:detail', 's:install',
    ])
  })

  it('rejects malformed and duplicate IDs, unknown fields and impermissible source/action combinations', async () => {
    const env = bindings()
    for (const body of [
      's:', 's:home:view:', 's:home:view:foo:', 's:home:view:foo,', 's:home:view:,foo', 's:home:view:a,a',
      's:home:view:a, b', 's:home:view:a\n', 's:home:view:中文', 's:home:view:a/b', 's:home:view:abc?x',
      's:unknown:detail:foo', 's:/guide:detail:foo', 's:home:open:foo', 's:home:VIEW:foo', 's:home:view:' + 'a'.repeat(97),
      's:home:view:' + Array.from({ length: 17 }, (_, i) => 'id' + i).join(','),
      ...['view', 'detail', 'view-install', 'view-detail'].map(event => 's:direct:' + event + ':foo'),
      ...['install', 'detail', 'view-install', 'view-detail'].map(event => 's:stars:' + event + ':foo,bar'),
    ]) expect((await worker.fetch(post(body), env)).status, body).toBe(400)
    expect((await worker.fetch(post('s:industrial:view:' + 'a'.repeat(1552)), env)).status).toBe(413)
    expect((await worker.fetch(post('s:home:view:a', { Origin: 'null' }), env)).status).toBe(403)
    expect((await worker.fetch(post('s:home:view:a', {}, '/count?source=home'), env)).status).toBe(404)
    expect(env.LIMITER.limit).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
    expect(env.DB.prepare).not.toHaveBeenCalled()
  })

  it('drops a whole unlisted batch before writing and keeps click capacity independent of impressions', async () => {
    const env = bindings()
    env.LIMITER.limit.mockResolvedValueOnce({ success: false })
    expect((await worker.fetch(post('s:home:view:a,b'), env)).status).toBe(429)
    expect(fetch).not.toHaveBeenCalled()
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['a', 'b']))
    for (const body of ['s:home:view:a,unknown,b', 's:ink:detail:unlisted', 's:direct:install:unlisted']) {
      expect((await worker.fetch(post(body), env)).status).toBe(400)
    }
    expect(env.DB.prepare).not.toHaveBeenCalled()
    expect((await worker.fetch(post('s:home:view-detail:a'), env)).status).toBe(204)
    expect(env.LIMITER.limit).toHaveBeenLastCalledWith({ key: 's:detail' })
    expect(db.prepare('SELECT skin, impressions, details FROM skin_source_daily').all()).toEqual([
      { skin: 'a', impressions: 1, details: 1 },
    ])
  })

  it('rolls back both a new row and an increment if the legacy detail mirror fails', async () => {
    const env = bindings()
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['a']))
    expect((await worker.fetch(post('s:search:view:a'), env)).status).toBe(204)
    db.exec("CREATE TRIGGER reject_mirror BEFORE INSERT ON skin_daily BEGIN SELECT RAISE(ABORT, 'blocked'); END")
    for (const source of ['search', 'home']) {
      const response = await worker.fetch(post('s:' + source + ':view-detail:a'), env)
      expect(response.status).toBe(503)
      expect(response.body).toBeNull()
    }
    expect(db.prepare('SELECT source, impressions, details FROM skin_source_daily').all()).toEqual([
      { source: 'search', impressions: 1, details: 0 },
    ])
    expect(db.prepare('SELECT * FROM skin_daily').all()).toEqual([])
  })

  it('keeps 90 Shanghai dates and refuses unavailable allowlists for source events', async () => {
    const env = bindings()
    const seed = db.prepare("INSERT INTO skin_source_daily(day, skin, source) VALUES(date('now', '+8 hours', ?), ?, 'home')")
    seed.run('-90 days', 'old')
    seed.run('-89 days', 'kept')
    vi.mocked(fetch).mockRejectedValueOnce(new Error('unavailable'))
    expect((await worker.fetch(post('s:home:view:today'), env)).status).toBe(503)
    expect(env.DB.prepare).not.toHaveBeenCalled()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.advanceTimersByTime(10_001)
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['today']))
    expect((await worker.fetch(post('s:home:view:today'), env)).status).toBe(204)
    expect(db.prepare('SELECT skin FROM skin_source_daily ORDER BY day').all()).toEqual([{ skin: 'kept' }, { skin: 'today' }])
  })
})

describe('site-wide quarter-hour counts', () => {
  it('counts accepted actions once across batches, mirrors and legacy clients, without dimensions', async () => {
    db.exec(schema)
    const env = bindings()
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['a', 'b']))
    for (const body of [
      'ink:view', 'ink:open', 'stars:view', 's:home:view:a,b', 's:home:view-detail:a',
      's:search:view-detail:b', 's:home:detail:a', 'skin:a', 's:home:view-install:b', 's:direct:install:a',
    ]) expect((await worker.fetch(post(body), env)).status).toBe(204)
    expect((await worker.fetch(post('s:home:view:unknown'), env)).status).toBe(400)
    expect(db.prepare("SELECT name FROM pragma_table_info('market_quarter')").all().map(r => r.name))
      .toEqual(['day', 'slot', 'guide_views', 'guide_opens', 'impressions', 'details', 'installs'])
    expect(db.prepare(`SELECT sum(guide_views) AS v, sum(guide_opens) AS o, sum(impressions) AS i,
      sum(details) AS d, sum(installs) AS b FROM market_quarter`).get()).toEqual({ v: 2, o: 1, i: 5, d: 4, b: 2 })
  })

  it('splits at Shanghai quarter boundaries and midnight without replaying existing totals', () => {
    const local = new DatabaseSync(':memory:')
    try {
      let clock = '2026-12-25 00:00:00'
      local.function('test_now', () => clock)
      local.exec(schema.replaceAll("'now'", 'test_now()'))
      local.exec("INSERT INTO guide_daily VALUES ('2026-12-26', 'ink', 42, 0)")
      for (const [day, utc] of [['26', '15:44:59'], ['26', '15:45:00'], ['26', '15:59:59'], ['27', '16:00:00']]) {
        clock = '2026-12-26 ' + utc
        local.prepare(`INSERT INTO guide_daily VALUES (?, 'ink', 1, 0)
          ON CONFLICT(day, guide) DO UPDATE SET views = views + 1`).run('2026-12-' + day)
      }
      expect(local.prepare('SELECT day, slot, guide_views FROM market_quarter ORDER BY day, slot').all()).toEqual([
        { day: '2026-12-26', slot: 94, guide_views: 1 },
        { day: '2026-12-26', slot: 95, guide_views: 2 },
        { day: '2026-12-27', slot: 0, guide_views: 1 },
      ])
    } finally {
      local.close()
    }
  })

  it('expires only old slots at midnight even on an idle site, with insert cleanup as fallback', async () => {
    const insert = db.prepare("INSERT INTO market_quarter(day, slot) VALUES(date('now', '+8 hours', ?), 0)")
    insert.run('-30 days')
    insert.run('-29 days')
    await worker.scheduled({}, { DB: db })
    expect(db.prepare('SELECT count(*) AS n FROM market_quarter').get()).toEqual({ n: 1 })
    insert.run('-30 days')
    insert.run('0 days')
    expect(db.prepare('SELECT count(*) AS n FROM market_quarter').get()).toEqual({ n: 2 })
  })
})

it('stores only daily page totals, with no skin, guide or quarter-hour attribution', async () => {
  const env = bindings()
  for (const body of ['page:view:x', 'page:view ', 'page:open']) {
    expect((await worker.fetch(post(body), env)).status).toBe(400)
  }
  for (const key of ['Sec-GPC', 'DNT']) await worker.fetch(post('page:view', { [key]: '1' }), env)
  expect(env.DB.prepare).not.toHaveBeenCalled()
  db.exec("INSERT INTO page_daily VALUES (date('now', '+8 hours', '-90 days'), 1)")
  for (let i = 0; i < 2; i++) expect((await worker.fetch(post('page:view'), env)).status).toBe(204)
  env.LIMITER.limit.mockResolvedValueOnce({ success: false })
  expect((await worker.fetch(post('page:view'), env)).status).toBe(429)
  expect(db.prepare('SELECT * FROM page_daily').all()).toEqual([{ day: expect.any(String), views: 2 }])
  for (const table of ['guide_daily', 'skin_daily', 'skin_source_daily', 'market_quarter']) {
    expect(db.prepare('SELECT * FROM ' + table).all()).toEqual([])
  }
  expect(fetch).not.toHaveBeenCalled()
})
