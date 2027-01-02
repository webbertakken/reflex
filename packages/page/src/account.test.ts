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
  uses: { lastMessage: now, messages: { month, came, refused: 0, nearest: came } },
})
const harbour = usedBy(402)
const waiting: UsesOf = {
  project: 'mona/harbour',
  uses: { lastMessage: null, messages: { month, came: 0, refused: 0, nearest: 0 } },
}
/** So that it is a project of today. */
const begun = { projects: [{ name: 'harbour', object: 'a', since: now, gone: null }] }
const key = { since: now, olderUntil: null, uses: [], olderUses: [] }

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/_/page.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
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
      formerly: [],
      gone: null,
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

const stepsIn = (page: string): readonly string[] =>
  [...page.matchAll(/<li\s+class="([^"]*)"\s+data-step="([^"]*)"/g)].map(
    ([, stands, is]) => `${stands} ${is}`,
  )

/** How often the words that set up agents stand on it. */
const wordsIn = (page: string) => page.match(/aria-label="The words that set up agents"/g)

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

  it('says what it was called before, where it had another name', () => {
    expect(drawn({ formerly: ['port', 'quay'] })).toContain(
      '<p class="more">mona was called port, and before that quay. Links and messages to that name still arrive here.</p>',
    )
    expect(drawn()).not.toContain('was called')
  })

  it('hands somebody the words for an agent, whether there is a project or not', () => {
    for (const told of [[], [harbour]]) {
      expect(drawn({ told })).toMatch(
        /<pre tabindex="0" aria-label="The words for an agent">Set up Reflex .*\nhttps:.*\n\nIts address at Reflex: https:\/\/reflex\.example\/mona\/&lt;name&gt;\n/,
      )
    }
  })

  it('has one step to do now on the way to the first message', () => {
    const none = { makers: null, sites: null }
    expect(stepsIn(drawn({ told: [], keys: none }))).toEqual([
      'now key',
      'yet agent',
      'yet message',
      'yet repairs',
    ])
    expect(stepsIn(drawn({ told: [] }))).toEqual([
      'done key',
      'now agent',
      'yet message',
      'yet repairs',
    ])
    expect(stepsIn(drawn({ told: [waiting] })).slice(0, 4)).toEqual([
      'done key',
      'done agent',
      'now message',
      'yet repairs',
    ])
    expect(stepsIn(drawn({ told: [harbour], ...begun }))).toEqual([
      'done key',
      'done agent',
      'done message',
      'now repairs',
      // One more begins below.
      'done key',
      'now agent',
      'yet message',
    ])
    expect(stepsIn(drawn())).toEqual(['done key', 'now agent', 'yet message'])
  })

  it('folds away who gets in while a first message is waited for, but for whoever just asked for it', () => {
    const later = /<details class="another later"\s*>.*id="people".*id="ending"/s
    const refused = 'hubot is in it already'

    expect(drawn({ told: [] })).toMatch(later)
    expect(drawn({ told: [waiting] })).toMatch(later)
    expect(drawn()).not.toContain('another later')
    expect(drawn({ told: [], cameOf: { at: 'people', refused } })).toMatch(
      /<details class="another later"\s+open>/,
    )
  })

  it('has the words that set up agents once on the page, in the step that needs them', () => {
    const greeted = drawn({ told: [harbour], ...begun })

    expect(greeted).toMatch(/data-step="repairs".*The words that set up agents.*id="rest"/s)
    expect(wordsIn(greeted)).toHaveLength(1)
    expect(wordsIn(drawn({ ...begun, listener: 'https://relay.example/' }))).toHaveLength(1)
    expect(wordsIn(drawn())).toHaveLength(1)
  })

  it('makes another key where the first one was lost', () => {
    expect(buttonsIn(drawn({ told: [] }))[0]).toBe(
      `/mona does=key of=makers after=${now} Make another`,
    )
  })

  it('is watched for as long as the first message is waited for, and leads on once it came', () => {
    expect(drawn({ told: [waiting] })).toContain('data-stands="message" data-at="/mona"')
    expect(drawn({ told: [waiting] })).toContain(
      'aria-label="The words for an agent where nothing comes"',
    )
    expect(drawn({ told: [harbour], ...begun })).toMatch(
      /data-stands="told" .*<a class="choice first" href="\/mona\/harbour"/s,
    )
    expect(drawn()).not.toContain('data-stands="')
  })

  it('leads to what goes wrong, for whoever came for that', () => {
    expect(drawn()).toContain('<a class="choice" href="/">See what goes wrong</a>')
    expect(drawn({ told: [waiting] })).not.toContain('See what goes wrong')
  })

  it('tells of no messages before the first one', () => {
    expect(drawn({ told: [waiting] })).not.toContain('Messages in December')
    expect(drawn({ told: [harbour], ...begun })).toContain('Messages in December')
  })

  it('shows the key in the step that made it, and any other among the keys', () => {
    const says = [{ is: 'words', text: 'It is shown this once.' }] as const
    const shown = (of: 'makers' | 'sites') =>
      drawn({ told: [], cameOf: { at: 'keys', says, secret: 'a-secret', of } })
    const inStep = /data-step="key".*a-secret.*data-step="agent"/s

    expect(shown('makers')).toMatch(inStep)
    expect(shown('makers')).not.toMatch(/id="keys">\s*<div class="once"/)
    expect(shown('makers')).not.toContain('Is it lost?')
    expect(shown('sites')).not.toMatch(inStep)
    expect(shown('sites')).toMatch(/id="keys">\s*<div class="once"/)
    expect(drawn({ told: [] })).toContain('Is it lost?')
  })

  it('has the address for the computer of the agent, until the key is made', () => {
    const keys = { makers: null, sites: null }
    const there = /class="there">\s*<p>Do you hold a phone.*https:\/\/[^/]+\/mona</s

    expect(drawn({ told: [], keys })).toMatch(there)
    expect(drawn({ told: [] })).not.toMatch(there)
  })

  it('leads a phone to the computer of the agent before the button that makes the key', () => {
    const html = drawn({ told: [], keys: { makers: null, sites: null }, listener: null })

    expect(html.indexOf('class="there"')).toBeGreaterThan(0)
    expect(html.indexOf('class="there"')).toBeLessThan(html.indexOf('Make the key'))
    // The step that is not needed to begin has no number.
    expect(html).toMatch(
      /data-step="message".*aria-hidden="true"\s*>\s*3\s*<.*data-step="repairs".*aria-hidden="true"\s*>\s*\+\s*</s,
    )
  })

  it('says beside the button why no key was made', () => {
    const cameOf = { at: 'keys', refused: 'a newer one was made' } as const
    const keys = { makers: null, sites: null }

    expect(drawn({ told: [], keys, cameOf })).toMatch(
      /data-step="key".*newer one.*data-step="agent"/s,
    )
    expect(drawn({ told: [], cameOf })).toMatch(
      /data-step="message".*id="keys">\s*<p class="wrong"/s,
    )
  })

  it('shows how full each project is, and how many there may be', () => {
    const page = drawn({ told: [usedBy(20_000)] })

    expect(page).toContain('<b class="percent">2 %</b>')
    expect(page).toContain('d="M0 .5H2.0"')
    expect(page.match(/<i class="has">/g)).toHaveLength(1)
    expect(page).toContain('1 of 20 projects.')
    expect(drawn({ told: [usedBy(0)] })).toContain('d="M0 .5H0.0"')
    expect(drawn({ told: [{ project: 'mona/harbour', uses: null }] })).not.toContain(
      'class="bar-of"',
    )
    expect(drawn({ most: { projects: 500, messages: 1 } })).not.toContain('class="pips"')
  })

  it('says where each key was used, and what has no new one yet', () => {
    const page = drawn({
      keys: {
        sites: null,
        makers: {
          since: now - 1,
          olderUntil: now + 1,
          uses: [
            { project: 'harbour', at: now },
            { project: null, at: now },
          ],
          olderUses: [
            { project: 'harbour', at: now - 2 },
            { project: 'tram', at: now - 2 },
          ],
        },
      },
    })
      .replaceAll(/<[^>]*>/g, ' ')
      .replaceAll(/\s+/g, ' ')

    expect(page).toContain('Used by H mona/ harbour the tasks of all projects')
    expect(page).toContain('T mona/ tram used the old one in the last hour')
    expect(page).toContain('H mona/ harbour has the new one')
  })

  it('hands somebody the words that set up agents, where it says what starts one', () => {
    expect(drawn()).toMatch(
      /id="listener"[^]*<summary>Set up agents for the tasks<\/summary>[^]*aria-label="The words that set up agents">Set up agents that do the tasks of mona at Reflex/,
    )
  })

  it('has a button for all that can be done now, and says of what', () => {
    const page = drawn({
      people: [mona, hubot],
      expected: [{ name: 'octocat', until: now }],
      keys: { makers: { ...key, olderUntil: now }, sites: null },
      listener: 'https://relay.example/',
      projects: [{ name: 'raft', object: 'b', since: now, gone: now }],
    })

    expect(buttonsIn(page)).toEqual([
      '/mona does=take out number=583231 Leave mona',
      '/mona does=take out number=480938 Take out hubot',
      '/mona does=expect no more name=octocat Withdraw octocat',
      '/mona does=let in Let in',
      '/mona does=end old keys of=makers Close the old one now The key for agents and releases',
      `/mona does=replace a leaked key of=makers after=${now} Stop it and make a new one The key for agents and releases`,
      `/mona does=key of=makers after=${now} Make a new one The key for agents and releases`,
      '/mona does=key of=sites after=0 Make it The key for sites',
      '/mona does=listen address= Stop sending tasks there',
      '/mona does=listen Send tasks there',
      '/mona does=take back what=mona/raft Restore mona/raft',
      '/mona does=end Delete it',
    ])
  })

  it('says what to type to end something', () => {
    expect(drawn()).toContain(
      'Type mona/harbour to delete that project, or mona to delete all of it',
    )
    expect(drawn({ told: [] })).toContain('Type mona to delete the account')
    expect(drawn({ told: [] })).toMatch(/<summary>\s*Delete this account\s*<\/summary>/)
  })

  it('keeps that folded away, but for whoever just tried it', () => {
    const refused = 'there is no mona/tram'

    expect(drawn()).not.toMatch(/<details class="another"\s+open>/)
    expect(drawn({ cameOf: { at: 'keys', refused } })).not.toMatch(
      /<details class="another"\s+open>/,
    )
    expect(drawn({ cameOf: { at: 'ending', refused } })).toMatch(/<details class="another"\s+open>/)
  })

  it('has all that is kept of a project beside it', () => {
    expect(drawn()).toContain('href="/mona/harbour/kept.json" download')
  })

  it('says loudly when a project has told nearly all that it may', () => {
    expect(drawn({ told: [usedBy(900_000)] })).toContain(
      '<b class="bad">That is most of what it may send. After that the rest is refused.</b>',
    )
    expect(drawn()).not.toContain('class="bad"')
  })

  it('lets nobody leave who is the last one, and has nobody to tell no more', () => {
    expect(buttonsIn(drawn()).join('\n')).not.toMatch(/take out|address=/)
  })

  it('shows a secret in its place, and a refusal as well', () => {
    const says = [{ is: 'words', text: 'It is shown this once.' }] as const
    const shown = drawn({ cameOf: { at: 'keys', says, secret: 'reflex-makers-1' } })
    const known = drawn({ cameOf: { at: 'people', says, secret: null } })
    const refused = drawn({ cameOf: { at: 'people', refused: 'hubot is in it already' } })

    expect(shown).toMatch(
      /<div id="keys">\s*<div class="once" role="status">\s*<p>It is shown this once\.<\/p>.*reflex-makers-1/s,
    )
    expect(shown).not.toContain('role="alert"')
    expect(shown).toContain('aria-label="The secret"')
    expect(known).toMatch(/<div id="people">\s*<div class="once" role="status">/)
    expect(known).not.toContain('aria-label="The secret"')
    expect(refused).toMatch(
      /<div id="people">\s*<p class="wrong" role="alert">Nothing changed: hubot is in it already\.<\/p>/,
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

    expect(one).toMatch(/<html lang="en-GB" data-zone="UTC" +data-one *>/)
    expect(two).toMatch(/<html lang="en-GB" data-zone="UTC" +>/)
    expect(one).toContain('<a href="/mona/harbour"><span class="its">mona/</span>harbour</a>')
    expect(one).toContain('<a href="/mona">Account mona</a>')
    expect(one).not.toContain('Open an account')
    expect(two).toContain('<a href="/hubot">Account hubot</a>')
    expect(two).toContain('<a href="/_/account">Open an account of your own</a>')
  })
})

// docs/specs/014-accounts/accounts.md, "When it ends"
describe('the page of an account that was ended', () => {
  const ended = {
    account: 'mona',
    says: [{ is: 'words', text: 'mona was ended.' }],
    below: [{ is: 'words', text: 'It is gone for good tomorrow.' }],
  } as const
  const setting = { files, asked: {}, zone: 'UTC' }

  it('offers one thing, which is to take it back', () => {
    const page = PageHtml.ofEnded(ended, null, setting)

    expect(page).toContain('<h1>mona was ended.</h1>')
    expect(buttonsIn(page)).toEqual(['/mona does=take back what=mona Restore it'])
    expect(page).not.toContain('role="alert"')
  })

  it('says why anything else was refused', () => {
    const refused = 'mona was ended, and can only be taken back'

    expect(PageHtml.ofEnded(ended, { at: 'keys', refused }, setting)).toContain(
      '<p class="wrong" role="alert">Nothing changed: mona was ended, and can only be taken back.</p>',
    )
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
