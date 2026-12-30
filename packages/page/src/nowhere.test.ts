import { NowherePage } from '@reflex/handover'
import { clock } from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { nowhereOf } from './nowhere.ts'

const drawn = (path: string, projects: readonly string[] = ['harbour']): string =>
  nowhereOf(
    NowherePage.of({
      origin: 'https://reflex.example',
      path,
      accounts: [{ name: 'mona', projects, ended: [] }],
      reader: 'mona',
      keepsLines: false,
      calledBy: () => undefined,
      clock,
    }),
    { signedInAs: 'mona' },
  ).html

// docs/specs/004-interface-design/pages.md, "Where nothing is"
describe('the page of an address at which nothing is', () => {
  it('leads to each word that is right, and marks the one that is wrong', () => {
    const page = drawn('/mona/quay/5')

    expect(page).toContain('<a href="/mona">mona</a>')
    expect(page).toContain('<b class="wrong">quay</b>')
    expect(page).toContain('shape worse')
    expect(page).toContain('<b class="unread">5</b>')
  })

  it('asks whether something was meant only where it comes near', () => {
    expect(drawn('/mona/harbor')).toContain('<h2>Did you mean?</h2>')
    expect(drawn('/mona/quay')).toContain('<h2>In mona</h2>')
    expect(drawn('/mona/harbour/99')).toContain(
      '<a href="/mona/harbour/happened">What happened</a>',
    )
  })

  it('has no address and no list where there is none', () => {
    const page = drawn('/', [])

    expect(page).not.toContain('trail')
    expect(page).not.toContain('Your projects')
    expect(page).toContain('href="/_/sign-in?to=%2F&amp;other=yes"')
  })
})
