import { FirstPage } from '@reflex/handover'
import { clock, since } from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'

const files = {
  sentences: '/_/sentences.woff2',
  mono: '/_/mono.woff2',
  script: '/_/page.js',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

const drawn = (page: FirstPage): string => PageHtml.of(page, { files, zone: 'UTC', asked: {} })

// docs/specs/004-interface-design/pages.md, "The first page is the handover"
describe('the first page before the first project', () => {
  const page = drawn(FirstPage.of([], since, clock, 'http://localhost:8787'))

  it('hands somebody at home the words for an agent, with a button that copies them', () => {
    expect(page).toContain('<title>Now hand it to your agent. Reflex</title>')
    expect(page).toMatch(/aria-label="The words for an agent">Set up Reflex for the project/)
    expect(page).toContain('src="/_/account.js"')
  })

  it('shows them each step to the first message, and asks for no key', () => {
    expect(
      [...page.matchAll(/<li\s+class="([^"]*)"\s+data-step="([^"]*)"/g)].map(([, ...step]) => step),
    ).toEqual([
      ['now', 'agent'],
      ['yet', 'message'],
    ])
    expect(page).toContain('data-stands="agent" data-at="/"')
    expect(page).toContain('docs/instructions/set-up-agents.md">Set up agents</a>')
  })

  it('has no table without a row', () => {
    expect(page).not.toContain('<table')
    expect(drawn(FirstPage.of([], since, clock))).not.toContain('<table')
  })
})
