import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { decodeCatalogWire } from '../src/catalog-wire.ts'
import { skinPage } from './site-pages.ts'

const catalogFile = resolve('data/catalog.json')
const curvesFile = resolve('data/star-curves.json')
const readCatalog = () => decodeCatalogWire(JSON.parse(readFileSync(catalogFile, 'utf8')))
const dataFiles = new Map([
  ['/catalog.json', catalogFile],
  ['/dsh-skin-market/catalog.json', catalogFile],
  ['/star-curves.json', curvesFile],
  ['/dsh-skin-market/star-curves.json', curvesFile],
])

export default defineConfig({
  root: 'site',
  base: '/dsh-skin-market/',
  plugins: [react(), {
    name: 'publish-live-catalog',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
        const match = /^\/(?:dsh-skin-market\/)?s\/([^/]+)\/$/.exec(pathname)
        if (match) {
          const catalog = readCatalog()
          const skin = catalog.skins.find(entry => entry.id === match[1])
          const page = skin && skinPage(skin, catalog.displayCopy?.skins[skin.id])
          response.setHeader('content-type', 'text/html; charset=utf-8')
          if (!page) {
            response.statusCode = 404
            response.end(readFileSync(resolve('site/public/404.html')))
            return
          }
          response.end(page.html)
          return
        }
        const file = dataFiles.get(pathname)
        if (file === undefined) return next()
        if (!existsSync(file)) { response.statusCode = 404; response.end(); return }
        response.setHeader('content-type', 'application/json; charset=utf-8')
        response.setHeader('cache-control', 'no-store')
        createReadStream(file).pipe(response)
      })
    },
    writeBundle({ dir }) {
      if (!dir) return
      copyFileSync(catalogFile, resolve(dir, 'catalog.json'))
      if (existsSync(curvesFile)) copyFileSync(curvesFile, resolve(dir, 'star-curves.json'))
      const catalog = readCatalog()
      // The counter accepts only public skins. No visitor-supplied data enters this list.
      const ids = catalog.skins.filter(skin => skin.category === 'skin').map(skin => skin.id)
      writeFileSync(resolve(dir, 'skin-ids.json'), JSON.stringify(ids.sort()))
      for (const skin of catalog.skins) {
        const page = skinPage(skin, catalog.displayCopy?.skins[skin.id])
        if (!page) continue
        mkdirSync(resolve(dir, page.path), { recursive: true })
        writeFileSync(resolve(dir, page.path, 'index.html'), page.html)
      }
    },
  }],
  server: { host: '0.0.0.0', allowedHosts: ['terminal.local'] },
  build: { outDir: '../dist-site', emptyOutDir: true },
})
