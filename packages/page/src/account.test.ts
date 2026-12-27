import { AccountPage, type CameOf, type UsesOf } from '@reflex/handover'
import { clock, now } from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import type { Setting } from './shell.ts'
import { WayInHtml } from './way-in.ts'

const mona = { number: 583231, name: 'mona', since: now }
const hubot = { number: 480938, name: 'hubot', since: now }
const month = 2026 * 12 + 11
const usedBy = (came: number): UsesOf => ({
  project: 'mona/harbour',
  uses: { lastMessage: now, messages: { month, came, refused: 0 } },
})
const harbour = usedBy(402)
const key = { since: now, olderUntil: null }

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/_/page.js',
  account: '/_/account.js',
  wayIn: '/_/way-in.js',
}

type Told = Partial<Parameters<typeof AccountPage.of>[0]> & {
  readonly told?: readonly UsesOf[]
  readonly cameOf?: CameOf
  readonly setting?: Partial<Setting>
}

const drawn = ({ told = [harbour], cameOf, setting, ...whole }: Told = {}): string => {
  const page = AccountPage.of(
    {
      name: 'mona',
      ended: null,
      most: { projects: 20, messages: 1_000_000 },
      projects: [],
      people: [mona],
      expected: [],
      keys: { makers: key, sites: null },
      listener: null,
      ...whole,
    },
    told,
    { origin: 'https://reflex.example', reader: mona.number, clock },
  )
  return PageHtml.ofAccount(page, cameOf ?? null, { files, asked: {}, zone: 'UTC', ...setting })
}

/** What each button does, and what it says, also to whoever does not see it. */
const buttonsIn = (page: string): readonly string[] =>
  [...page.matchAll(/<form method="post" action="(.*?)".*?<\/form>/gs)].map(([form, to]) => {
    const fields = [...form.matchAll(/type="hidden" name="(.*?)" value="(.*?)"/g)]
    const says = /<button class="choice.*?">(.*?)<\/button>/s.exec(form)?.[1]
    const plain = says
      ?.replaceAll(/<[^>]*>/g, '')
      .replaceAll(/\s+/g, ' ')
      .trim()
    return [to, ...fields.map(([, name, value]) => `${name}=${value}`), plain].join(' ')
  })

// docs/specs/014-accounts/accounts.md, "Its page"
describe('the page of an account', () => {
  it('asks for the one key first without which no project begins', () => {
    const first = /<button class="choice first">/g

    expect(drawn({ told: [], keys: { makers: null, sites: null } }).match(first)).toHaveLength(1)
    expect(drawn({ told: [] })).not.toMatch(first)
    expect(drawn({ keys: { makers: null, sites: null } })).not.toMatch(first)
  })

  it('hands somebody the words for an agent, whether there is a project or not', () => {
    for (const told of [[], [harbour]]) {
      expect(drawn({ told })).toMatch(
        /<pre tabindex="0" aria-label="The words for an agent">Set up Reflex .*\nhttps:.*\n\nIts address at Reflex: https:\/\/reflex\.example\/mona\/&lt;name&gt;\n/,
      )
    }
  })

  it('has a button for all that can be done now, and says of what', () => {
    const page = drawn({
      people: [mona, hubot],
      expected: [{ name: 'octocat', until: now }],
      keys: { makers: { since: now, olderUntil: now }, sites: null },
      listener: 'https://relay.example/',
    })

    expect(buttonsIn(page)).toEqual([
      '/mona does=key of=makers Make a new one For agents and releases',
      '/mona does=end old keys of=makers End the older one now For agents and releases',
      '/mona does=key of=sites Make it For sites',
      '/mona does=take out number=583231 Leave mona',
      '/mona does=take out number=480938 Take out hubot',
      '/mona does=expect no more name=octocat Take back octocat',
      '/mona does=let in Let in',
      '/mona does=listen address= Tell nobody',
      '/mona does=listen Tell it',
    ])
  })

  it('says loudly when a project has told nearly all that it may', () => {
    expect(drawn({ told: [usedBy(900_000)] })).toContain(
      '<b>That is most of what it may tell. After that the rest is refused.</b>',
    )
    expect(drawn()).not.toContain('<b>That is')
  })

  it('lets nobody leave who is the last one, and has nobody to tell no more', () => {
    expect(buttonsIn(drawn()).join('\n')).not.toMatch(/take out|address=/)
  })

  it('shows a secret in its place, and a refusal as well', () => {
    const says = [{ is: 'words', text: 'It is shown this once.' }] as const
    const shown = drawn({ cameOf: { at: 'keys', says, secret: 'reflex-makers-1' } })
    const refused = drawn({ cameOf: { at: 'people', refused: 'hubot is in it already' } })

    expect(shown).toMatch(
      /<h2 id="keys">Keys<\/h2>\s*<div class="once" role="status">\s*<p>It is shown this once\.<\/p>.*reflex-makers-1/s,
    )
    expect(shown).not.toContain('role="alert"')
    expect(refused).toMatch(
      /<h2 id="people">People<\/h2>\s*<p class="wrong" role="alert">Nothing changed: hubot is in it already\.<\/p>/,
    )
    expect(refused).not.toContain('class="once"')
  })

  it('has a script of its own, for the other one takes each form as a decision', () => {
    expect(drawn()).toContain('src="/_/account.js"')
    expect(drawn()).not.toContain('src="/_/page.js"')
  })

  it('calls a project by its own name alone for whoever is in one account', () => {
    const [one, two] = [['mona'], ['mona', 'hubot']].map((accounts) =>
      drawn({ setting: { accounts, signedInAs: 'mona', mayOpen: accounts.length > 1 } }),
    )

    expect(one).toMatch(/<html lang="en-GB" data-zone="UTC" data-one>/)
    expect(two).toMatch(/<html lang="en-GB" data-zone="UTC" >/)
    expect(one).toContain('<a href="/mona/harbour"><span class="its">mona/</span>harbour</a>')
    expect(one).toContain('<a href="/mona">Account mona</a>')
    expect(one).not.toContain('Open an account')
    expect(two).toContain('<a href="/hubot">Account hubot</a>')
    expect(two).toContain('<a href="/_/account">Open an account</a>')
  })
})

const opening = (refused: string | null): string =>
  WayInHtml.ofOpening(
    { signedInAs: 'mona', proposed: 'mona', host: 'reflex.example', refused },
    files,
  )

describe('the page on which somebody opens an account', () => {
  it('proposes a name, and says why another one is not taken', () => {
    expect(opening(null)).toMatch(/<span class="before">reflex\.example\/<\/span>/)
    expect(opening(null)).toMatch(/<input\s+id="name"\s+name="name"\s+type="text"\s+value="mona"/)
    expect(opening(null)).not.toContain('role="alert"')
    expect(opening('somebody has the name mona already')).toContain(
      'Nothing changed: somebody has the name mona already.',
    )
  })
})
