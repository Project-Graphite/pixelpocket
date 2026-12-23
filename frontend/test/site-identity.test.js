import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { createServer } from 'vite'

const frontend = fileURLToPath(new URL('..', import.meta.url))
const scratch = mkdtempSync(path.join(tmpdir(), 'site-identity-'))
const GRAPHITE = {
  FRONTEND_URL: 'https://pixelpocket.project-graphite.com',
  CONTACT_EMAIL: 'projectgraphite.org@gmail.com',
}

let server

before(async () => {
  server = await createServer({
    root: frontend,
    logLevel: 'silent',
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
  })
})

after(async () => {
  await server.close()
  rmSync(scratch, { recursive: true, force: true })
})

const serve = (settings, starts = 1) => {
  const template = mkdtempSync(path.join(scratch, 'template-'))
  const root = path.join(template, 'html')
  mkdirSync(root)
  copyFileSync(path.join(frontend, 'index.html'), path.join(template, 'index.html'))
  copyFileSync(path.join(frontend, 'public/robots.txt'), path.join(template, 'robots.txt'))
  for (let start = 0; start < starts; start++) {
    execFileSync('sh', ['site-identity.sh', template.replaceAll('\\', '/'), root.replaceAll('\\', '/')], {
      cwd: frontend,
      env: { PATH: process.env.PATH, ...settings },
    })
  }
  const read = (name) =>
    existsSync(path.join(root, name)) ? readFileSync(path.join(root, name), 'utf8') : null
  return { html: read('index.html'), robots: read('robots.txt'), sitemap: read('sitemap.xml') }
}

const renderPage = async (page, meta) => {
  globalThis.document = {
    head: {
      querySelector: (selector) => (meta[selector] ? { content: meta[selector] } : null),
    },
  }
  globalThis.window = { matchMedia: () => ({ matches: true }) }
  server.moduleGraph.invalidateAll()
  const { default: Page } = await server.ssrLoadModule(`/src/pages/${page}.jsx`)
  return renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(Page)))
}

test('nothing set leaves every address and domain out', () => {
  const { html, robots, sitemap } = serve({})
  assert.doesNotMatch(html + robots, /project-?graphite|canonical|og:url|contact-email|Sitemap/i)
  assert.equal(sitemap, null)
})

test('the settings fill the page tags, robots.txt and the sitemap', () => {
  const { html, robots, sitemap } = serve(
    { FRONTEND_URL: 'https://games.example/', CONTACT_EMAIL: 'owner@games.example' },
    2,
  )
  assert.equal(html.match(/rel="canonical" href="https:\/\/games\.example\/"/g).length, 1)
  assert.match(html, /property="og:url" content="https:\/\/games\.example\/"/)
  assert.match(html, /name="contact-email" content="owner@games\.example"/)
  const structured = JSON.parse(html.match(/ld\+json">([\s\S]*?)<\/script>/)[1])
  assert.equal(structured.url, 'https://games.example/')
  assert.match(robots, /^Sitemap: https:\/\/games\.example\/sitemap\.xml$/m)
  assert.match(sitemap, /<loc>https:\/\/games\.example\/privacy<\/loc>/)
})

test("Graphite's settings serve what its site shows today", () => {
  const { html, robots, sitemap } = serve(GRAPHITE)
  assert.match(html, /rel="canonical" href="https:\/\/pixelpocket\.project-graphite\.com\/"/)
  assert.match(html, /content="projectgraphite\.org@gmail\.com"/)
  assert.match(robots, /^Sitemap: https:\/\/pixelpocket\.project-graphite\.com\/sitemap\.xml$/m)
  assert.equal(sitemap.match(/<loc>/g).length, 4)
})

for (const page of ['Privacy', 'Terms']) {
  test(`${page} has no contact lines when no address is set`, async () => {
    const html = await renderPage(page, {})
    assert.doesNotMatch(html, /mailto:|#contact|Contact us|project-?graphite/i)
  })

  test(`${page} shows the address that is set`, async () => {
    const html = await renderPage(page, { 'meta[name="contact-email"]': 'owner@games.example' })
    assert.match(html, /href="mailto:owner@games\.example"/)
    assert.match(html, /href="#contact"/)
  })
}
