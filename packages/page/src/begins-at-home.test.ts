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
    expect(page).toContain('<title>No project yet. Reflex</title>')
    expect(page).toMatch(/aria-label="The words for an agent">Set up Reflex for the project/)
    expect(page).toContain('src="/_/account.js"')
  })

  it('shows them each step to the first message, and asks for no key', () => {
    const [, steps = ''] = /<ol class="steps">([^]*?)<\/ol>/.exec(page) ?? []
    const all = [...steps.matchAll(/<li>([^]*?)<\/li>/g)].map(([, step = '']) =>
      step
        .replaceAll(/<[^>]*>/g, '')
        .replaceAll(/\s+/g, ' ')
        .trim(),
    )

    expect(all).toEqual([
      'Hand the words below to an agent that works in the repository of the project.',
      'It sets up what needs no choice, such as the errors that nothing caught.',
      'It shows you what more can be counted, and you choose.',
      'It hands over all that the project may tell. From then on the project stands on this page.',
      'You run that version on this machine. This page says when its first message came.',
      'Set up agents for its tasks, once for all projects.',
    ])
  })

  it('has no table without a row', () => {
    expect(page).not.toContain('<table')
    expect(drawn(FirstPage.of([], since, clock))).not.toContain('<table')
  })
})
