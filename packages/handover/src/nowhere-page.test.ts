import { describe, expect, it } from 'vitest'
import { clock, now } from './night.ts'
import { NowherePage } from './nowhere-page.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const DAY = 86_400_000

const mona = {
  name: 'mona',
  projects: ['harbour', 'tram', 'night-ferry'],
  ended: [{ name: 'quay', gone: now + 12 * DAY }],
}
const at = (path: string, other: Partial<Parameters<typeof NowherePage.of>[0]> = {}) =>
  NowherePage.of({
    origin: 'https://reflex.example',
    path,
    accounts: [mona],
    reader: 'mona',
    keepsLines: false,
    calledBy: (project) => (project === 'mona/tram' ? 'The Nightline' : undefined),
    clock,
    ...other,
  })
const home = { accounts: [{ name: '', projects: ['harbour'], ended: [] }], reader: null }

const addressIn = ({ words }: NowherePage) => words.map(({ word, is, says }) => [word, is, says])
const waysIn = ({ near }: NowherePage) => [near.name, ...near.ways.map((way) => way.at)]

// docs/specs/004-interface-design/pages.md, "Where nothing is"
describe('the page of an address at which nothing is', () => {
  it('says the same of what is not there and of what somebody may not see', () => {
    const [one, other] = [at('/hubot/tram/5'), at('/nobody/tram/5')]

    expect({ ...one, words: [], asks: '' }).toEqual({ ...other, words: [], asks: '' })
    expect(Wording.text(one.says)).toBe('Nothing opens for you at this address.')
    expect(addressIn(one)).toEqual([
      ['hubot', 'wrong', 'no account of yours'],
      ['tram', 'unread', 'Reflex stopped before it'],
      ['5', 'unread', 'Reflex stopped before it'],
    ])
  })

  it('has the words that ask to be let in, for a person alone', () => {
    expect(at('/hubot/tram').asks).toBe(
      'I cannot open https://reflex.example/hubot/tram. Please let me in: my name at GitHub is mona, and people are let in at https://reflex.example/hubot#people',
    )
    expect(at('/hubot/tram', { reader: null }).asks).toBeNull()
    expect(at('/_/nowhere')).toMatchObject({
      asks: null,
      below: [{ is: 'words', text: 'Reflex has no such page.' }],
    })
  })

  it('leads to the project whose account was left out of the address', () => {
    expect(waysIn(at('/harbour'))).toEqual(['Did you mean', '/mona/harbour'])
    expect(waysIn(at('/harbour/51/grows'))).toEqual(['Did you mean', '/mona/harbour/51/grows'])
    expect(waysIn(at('/'))).toEqual([
      'Your projects',
      '/mona/harbour',
      '/mona/tram',
      '/mona/night-ferry',
    ])
  })

  it('says at which word the address goes wrong, and which project comes near', () => {
    const page = at('/mona/harbor/5')

    expect(Wording.text(page.says)).toBe('mona has no project called "harbor".')
    expect(addressIn(page)).toEqual([
      ['mona', 'there', 'an account of yours'],
      ['harbor', 'wrong', 'no project'],
      ['5', 'unread', 'Reflex stopped before it'],
    ])
    expect(page.words.map((word) => word.at)).toEqual(['/mona', '/mona/harbor', '/mona/harbor/5'])
    expect(waysIn(page)).toEqual(['Did you mean', '/mona/harbour/5'])
    expect(page.find).toBe('harbour')
    expect(waysIn(at('/mona/nightline'))).toEqual(['Did you mean', '/mona/tram'])
  })

  it('shows what the account has when nothing comes near', () => {
    const page = at('/mona/lighthouse-keeper')

    expect(waysIn(page)).toEqual(['In mona', '/mona/harbour', '/mona/tram', '/mona/night-ferry'])
    expect(Wording.text(page.below)).toMatch(/^Is it new\?/)
    expect(page.find).toBe('lighthouse keeper')
    expect(Wording.text(at('/mona/100%').says)).toBe('mona has no project called "100%".')
  })

  it('leads to where a project that was deleted can be restored', () => {
    const page = at('/mona/quay')

    expect(Wording.text(page.says)).toBe('quay was deleted.')
    expect(Wording.text(page.below)).toMatch(/^It is gone for good about /)
    expect(page.restore).toBe('/mona#ending')
  })

  it('knows a problem that a project has not from a page that it has not', () => {
    expect(Wording.text(at('/mona/harbour/99').says)).toBe('mona/harbour has no problem 99.')
    expect(waysIn(at('/mona/harbour/99'))).toEqual([
      'What it has',
      '/mona/harbour',
      '/mona/harbour/happened',
      '/mona/harbour/measured',
    ])
    expect(Wording.text(at('/mona/harbour/99/grows').says)).toBe(
      'mona/harbour has nothing called 99.',
    )
    expect(waysIn(at('/mona/harbour/happend'))).toEqual(['Did you mean', '/mona/harbour/happened'])
  })

  it('says where the log is kept, for whoever looks for it where it is not', () => {
    const page = at('/mona/harbour/errors')

    expect(Wording.text(page.says)).toBe('Lines of mona/harbour are not kept here.')
    expect(waysIn(page)[1]).toBe('/mona/harbour')
    expect(Wording.text(at('/harbour/errors/x', { ...home, keepsLines: true }).says)).toBe(
      'harbour has nothing called x.',
    )
  })

  it('says of what a page of a project tells that there is none by that name', () => {
    const page = at('/mona/harbour/happened/visit/page/%2Fold-page')

    expect(addressIn(page).slice(1, 4)).toEqual([
      ['harbour', 'there', 'a project'],
      ['happened', 'there', 'a page of it'],
      ['visit', 'wrong', 'not there'],
    ])
    expect(page.find).toBe('old page')
  })

  it('has no account at home, and the pages of whole lines', () => {
    expect(Wording.text(at('/tram', home).says)).toBe('This Reflex has no project called "tram".')
    expect(waysIn(at('/tram', home))).toEqual(['Your projects', '/harbour'])
    expect(waysIn(at('/harbour/eror', { ...home, keepsLines: true }))).toEqual([
      'Did you mean',
      '/harbour/errors',
    ])
  })

  it('is a text for an agent that wrote a name wrong', () => {
    expect(PageText.ofNowhere(at('/mona/harbor'))).toBe(`# mona has no project called "harbor".

mona/harbour is called nearly the same.

Did you mean:

- /mona/harbour

To find it by its words: /?find=harbour
`)
    expect(PageText.ofNowhere(at('/mona/harbour/99'))).toContain('- /mona/harbour/happened\n')
    expect(PageText.ofNowhere(at('/mona/harbour/99'))).not.toContain('To find it')
  })

  it('says nothing of projects to whoever has none', () => {
    const page = at('/hubot/tram', { accounts: [{ name: 'mona', projects: [], ended: [] }] })

    expect(waysIn(page)).toEqual(['Your projects'])
    expect(PageText.ofNowhere(page)).not.toContain('Your projects')
  })
})
