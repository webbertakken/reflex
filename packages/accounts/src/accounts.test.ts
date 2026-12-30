import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { Accounts, type ProjectSeen } from './accounts.ts'
import type { Refused } from './refused.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const DAY = 86_400_000
const most = { projects: 20, messages: 1_000_000 }
const mona = { number: 583231, name: 'Mona' }
const hubot = { number: 480938, name: 'hubot' }

/** Two accounts: mona's with a harbour in it, and hubot's with one of the same name. */
const opened = () => {
  const accounts = Accounts.on(memory())
  accounts.open('mona', { people: [mona], by: mona }, now)
  accounts.open('hubot', { people: [hubot], by: hubot }, now + 1)
  accounts.enlist('mona', 'harbour', now, 'object-1')
  accounts.enlist('hubot', 'harbour', now, 'object-2')
  return accounts
}

const harbourOf = (object: string): ProjectSeen => ({ name: 'harbour', object, since: now })
const refusalOf = (outcome: object | Refused): string | null =>
  'refused' in outcome ? outcome.refused : null

describe('an account', () => {
  it('shows its people what is in it, and nobody else', () => {
    const accounts = opened()

    expect(accounts.seenBy(mona.number)).toEqual([
      { name: 'mona', formerly: [], projects: [harbourOf('object-1')], most },
    ])
    expect(accounts.seenBy(hubot.number)).toEqual([
      { name: 'hubot', formerly: [], projects: [harbourOf('object-2')], most },
    ])
    expect(accounts.seenBy(7)).toEqual([])
  })

  it('has a name of its own', () => {
    const accounts = opened()
    const open = (name: string) => accounts.open(name, { people: [], by: null }, now)

    expect(refusalOf(open('mona'))).toBe('somebody has the name mona already')
    expect(refusalOf(open('Mona'))).toMatch(/^the name has to be 1 to 40 small letters/)
    expect(open('nobody')).toEqual({ opened: true })
    expect(accounts.whole('nobody', now).people).toEqual([])
  })

  it('is one for each who opens it by themselves', () => {
    const accounts = opened()

    expect(accounts.hasOpened(mona, now)).toBe(true)
    expect(accounts.hasOpened(mona, now + 99 * DAY)).toBe(true)
    accounts.open('team', { people: [{ number: 7, name: 'lisa' }], by: null }, now)
    expect(accounts.hasOpened({ number: 7, name: 'lisa' }, now)).toBe(false)
  })

  it('can be opened anew by whoever left the one before', () => {
    const accounts = opened()
    accounts.letIn('mona', 'hubot', now)
    accounts.greet(hubot, now)
    accounts.takeOut('mona', mona.number)

    expect(accounts.hasOpened(mona, now)).toBe(false)
  })

  it('is one of three at most within 30 days, also for whoever leaves each', () => {
    const accounts = opened()
    for (const name of ['mona-2', 'mona-3']) {
      accounts.open(name, { people: [mona, hubot], by: mona }, now)
      accounts.takeOut(name, mona.number)
    }
    accounts.letIn('mona', 'hubot', now)
    accounts.greet(hubot, now)
    accounts.takeOut('mona', mona.number)

    expect(accounts.hasOpened(mona, now + 30 * DAY - 1)).toBe(true)
    expect(accounts.hasOpened(mona, now + 30 * DAY)).toBe(false)
  })

  it('shows on its page all that it holds', () => {
    const accounts = opened()
    accounts.keepKey('mona', 'makers', 'digest', now + 5)
    accounts.listen('mona', { address: 'https://relay.example/', secret: 'whsec_x' })
    accounts.letIn('mona', 'Hubot', now)

    expect(accounts.whole('mona', now)).toEqual({
      name: 'mona',
      formerly: [],
      gone: null,
      most: { projects: 20, messages: 1_000_000 },
      projects: [{ name: 'harbour', object: 'object-1', since: now, gone: null }],
      people: [{ ...mona, since: now }],
      expected: [{ name: 'hubot', until: now + 14 * DAY }],
      keys: { makers: { since: now + 5, olderUntil: null, uses: [], olderUses: [] }, sites: null },
      listener: 'https://relay.example/',
    })
  })

  it('is asked for by nobody who was not shown that it is there', () => {
    expect(() => opened().whole('nobody', now)).toThrow('there is no account nobody')
  })
})

describe('the people of an account', () => {
  it('are in it from their next sign-in on, by their number', () => {
    const accounts = opened()

    expect(accounts.letIn('mona', 'Hubot', now)).toEqual({ expected: true })
    expect(accounts.seenBy(hubot.number)).toHaveLength(1)
    accounts.greet({ ...hubot, name: 'HuBot' }, now + 2)
    expect(accounts.seenBy(hubot.number).map(({ name }) => name)).toEqual(['hubot', 'mona'])
    expect(accounts.whole('mona', now).expected).toEqual([])

    accounts.greet({ number: 99, name: 'hubot' }, now + 3)
    expect(accounts.seenBy(99)).toEqual([])
  })

  it('have 14 days to come', () => {
    const accounts = opened()
    accounts.letIn('mona', 'hubot', now)
    accounts.letIn('mona', 'lisa', now + 1)

    accounts.greet(hubot, now + 14 * DAY)
    accounts.greet({ number: 7, name: 'lisa' }, now + 14 * DAY)

    expect(accounts.seenBy(hubot.number)).toHaveLength(1)
    expect(accounts.seenBy(7)).toHaveLength(1)
  })

  it('are expected on the page no longer than that', () => {
    const accounts = opened()
    accounts.letIn('mona', 'hubot', now)

    expect(accounts.whole('mona', now + 14 * DAY - 1).expected).toHaveLength(1)
    expect(accounts.whole('mona', now + 14 * DAY).expected).toEqual([])
  })

  it('are called what they are called now', () => {
    const accounts = opened()

    accounts.greet({ ...mona, name: 'mona-lisa' }, now)

    expect(accounts.whole('mona', now).people).toEqual([
      { number: mona.number, name: 'mona-lisa', since: now },
    ])
  })

  it('are let in once', () => {
    const accounts = opened()

    expect(refusalOf(accounts.letIn('mona', 'MONA', now))).toBe('MONA is in it already')
    accounts.letIn('mona', 'hubot', now)
    accounts.letIn('mona', 'hubot', now + DAY)
    expect(accounts.whole('mona', now).expected).toEqual([{ name: 'hubot', until: now + 15 * DAY }])
    accounts.forgetExpected('mona', 'Hubot')
    accounts.greet(hubot, now)
    expect(accounts.seenBy(hubot.number)).toHaveLength(1)
  })

  it('are 50 at most, with those who are still to come', () => {
    const accounts = opened()
    for (let nth = 1; nth < 50; nth += 1) {
      expect(accounts.letIn('mona', `sailor-${nth}`, now)).toEqual({ expected: true })
    }

    expect(refusalOf(accounts.letIn('mona', 'hubot', now))).toBe(
      'it has 50 people, and that is the most',
    )
    expect(accounts.letIn('mona', 'hubot', now + 14 * DAY)).toEqual({ expected: true })
  })

  it('are out at once, but for the last one', () => {
    const accounts = opened()
    accounts.letIn('mona', 'hubot', now)
    accounts.greet(hubot, now)

    expect(refusalOf(accounts.letIn('mona', 'mona', now))).toBe('mona is in it already')
    expect(refusalOf(accounts.takeOut('mona', 7))).toBe('nobody with that number is in it')
    expect(accounts.takeOut('mona', mona.number)).toEqual({ out: true })
    expect(accounts.seenBy(mona.number)).toEqual([])
    expect(refusalOf(accounts.takeOut('mona', hubot.number))).toMatch(/^the last one cannot/)
  })
})

describe('the keys of an account', () => {
  it('open that account alone, each in its own way', () => {
    const accounts = opened()
    accounts.keepKey('mona', 'makers', 'm', now)
    accounts.keepKey('mona', 'sites', 's', now)

    const account = { name: 'mona', formerly: [], projects: [harbourOf('object-1')], most }
    expect(accounts.openedBy('m', now)).toEqual({ by: 'makers', account })
    expect(accounts.openedBy('s', now)).toEqual({ by: 'sites', account })
    expect(accounts.openedBy('x', now)).toBeNull()
  })

  it('open for one more day when there is a new one, and never for longer', () => {
    const accounts = opened()
    accounts.keepKey('mona', 'makers', 'first', now)
    accounts.keepKey('mona', 'sites', 'of a site', now)
    accounts.keepKey('mona', 'makers', 'second', now + DAY)

    expect(accounts.openedBy('first', now + 2 * DAY - 1)).not.toBeNull()
    expect(accounts.openedBy('first', now + 2 * DAY)).toBeNull()
    expect(accounts.openedBy('second', now + 99 * DAY)).not.toBeNull()
    expect(accounts.openedBy('of a site', now + 99 * DAY)).not.toBeNull()
    expect(accounts.whole('mona', now + 2 * DAY - 1).keys).toMatchObject({
      makers: { since: now + DAY, olderUntil: now + 2 * DAY },
      sites: { since: now, olderUntil: null },
    })
    expect(accounts.whole('mona', now + 2 * DAY).keys.makers?.olderUntil).toBeNull()
  })

  it('open for that day also when a third one is made at once', () => {
    const accounts = opened()
    for (const [nth, digest] of ['first', 'second', 'third'].entries())
      accounts.keepKey('mona', 'makers', digest, now + nth)

    expect(accounts.openedBy('first', now + DAY)).not.toBeNull()
    expect(accounts.openedBy('first', now + DAY + 1)).toBeNull()
    expect(accounts.openedBy('second', now + DAY + 1)).not.toBeNull()
  })

  it('are made once, also when a browser sends the same form again', () => {
    const accounts = opened()
    const newer = { refused: 'a newer one was made since you loaded this page' }

    expect(accounts.keepKey('mona', 'makers', 'first', now, { after: 0 })).toEqual({ kept: true })
    expect(accounts.keepKey('mona', 'makers', 'again', now + 1, { after: 0 })).toEqual(newer)
    expect(accounts.keepKey('mona', 'sites', 'of a site', now + 1, { after: 0 })).toEqual({
      kept: true,
    })
    expect(accounts.keepKey('mona', 'makers', 'second', now + 2, { after: now })).toEqual({
      kept: true,
    })
    expect(accounts.openedBy('again', now + 2)).toBeNull()
  })

  it('open nothing from the moment on in which one that leaked is replaced', () => {
    const accounts = opened()
    for (let nth = 0; nth < 10; nth += 1) accounts.keepKey('mona', 'makers', `key ${nth}`, now)
    accounts.keepKey('mona', 'sites', 'of a site', now)
    const stale = { after: now - 1, hasLeaked: true }

    expect(accounts.keepKey('mona', 'makers', 'stale', now + 1, stale)).toHaveProperty('refused')
    expect(accounts.openedBy('key 9', now + 1)).not.toBeNull()
    expect(
      accounts.keepKey('mona', 'makers', 'new', now + 1, { after: now, hasLeaked: true }),
    ).toEqual({ kept: true })
    expect(accounts.openedBy('key 0', now + 1)).toBeNull()
    expect(accounts.openedBy('key 9', now + 1)).toBeNull()
    expect(accounts.openedBy('new', now + 1)).not.toBeNull()
    expect(accounts.openedBy('of a site', now + 1)).not.toBeNull()
  })

  it('open no more at once when somebody says so, but for the last one', () => {
    const accounts = opened()
    for (const digest of ['first', 'second', 'third'])
      accounts.keepKey('mona', 'makers', digest, now)
    accounts.keepKey('mona', 'sites', 'of a site', now)
    accounts.keepKey('mona', 'sites', 'of a site too', now)
    accounts.endOldKeys('mona', 'makers')

    expect(['first', 'second'].map((digest) => accounts.openedBy(digest, now))).toEqual([
      null,
      null,
    ])
    expect(accounts.openedBy('third', now)).not.toBeNull()
    expect(accounts.openedBy('of a site', now)).not.toBeNull()
  })

  it('are ten of a kind at most, until the older ones are over', () => {
    const accounts = opened()
    for (let nth = 0; nth < 10; nth += 1) accounts.keepKey('mona', 'makers', `key ${nth}`, now)

    expect(refusalOf(accounts.keepKey('mona', 'makers', 'one more', now))).toBe(
      '10 of them open something already, and that is the most',
    )
    expect(accounts.openedBy('one more', now)).toBeNull()
    expect(accounts.keepKey('mona', 'makers', 'one more', now + DAY)).toEqual({ kept: true })
  })
})

describe('the projects of an account', () => {
  it('take messages, as many as the account may have', () => {
    const accounts = opened()
    accounts.allow('hubot', { messages: 5_000_000 })

    expect(accounts.takes('mona', 'harbour')).toEqual({ object: 'object-1', most: 1_000_000 })
    expect(accounts.takes('hubot', 'harbour')).toEqual({ object: 'object-2', most: 5_000_000 })
    expect(accounts.takes('mona', 'tram')).toBeNull()
    expect(accounts.takes('nobody', 'harbour')).toBeNull()
  })

  it('stand in the order in which they came, each once, in an object that nobody can guess', () => {
    const accounts = opened()
    const tram = accounts.enlist('mona', 'tram', now)
    accounts.enlist('mona', 'ferry', now)

    expect(accounts.enlist('mona', 'tram', now + 1)).toEqual(tram)
    expect('object' in tram && tram.object).toMatch(/^[\da-f-]{36}$/)
    expect(accounts.seenBy(mona.number)[0]?.projects.map(({ name }) => name)).toEqual([
      'harbour',
      'tram',
      'ferry',
    ])
  })

  it('are 20 at most, or as many as the account may have', () => {
    const accounts = opened()
    for (let nth = 2; nth <= 20; nth += 1) accounts.enlist('mona', `ship-${nth}`, now)

    expect(refusalOf(accounts.enlist('mona', 'tram', now))).toBe(
      'mona has 20 projects, and may have no more',
    )
    expect(accounts.allow('mona', { projects: 21 })).toBe(true)
    expect(accounts.allow('nobody', { projects: 21 })).toBe(false)
    expect(accounts.whole('mona', now).most).toEqual({ projects: 21, messages: 1_000_000 })
    expect(refusalOf(accounts.enlist('mona', 'tram', now))).toBeNull()
  })

  it('know who hears of their new tasks', () => {
    const accounts = opened()
    const listener = { address: 'https://relay.example/', secret: 'whsec_x' }
    accounts.listen('mona', { address: 'https://older.example/', secret: 'whsec_o' })
    accounts.listen('mona', listener)

    expect(accounts.heard('object-1')).toEqual({ account: 'mona', project: 'harbour', listener })
    expect(accounts.heard('object-2')).toEqual({
      account: 'hubot',
      project: 'harbour',
      listener: null,
    })
    expect(accounts.heard('object-3')).toBeNull()
    accounts.listen('mona', null)
    expect(accounts.heard('object-1')?.listener).toBeNull()
  })
})

describe('the end of a project', () => {
  it('is that of everything but its place on the page of the account', () => {
    const accounts = opened()
    accounts.end('mona', 'harbour', now)

    expect(accounts.seenBy(mona.number)).toEqual([
      { name: 'mona', formerly: [], projects: [], most },
    ])
    expect(accounts.takes('mona', 'harbour')).toBeNull()
    expect(accounts.heard('object-1')).toBeNull()
    expect(accounts.whole('mona', now).projects).toEqual([
      { ...harbourOf('object-1'), since: now, gone: now + 30 * DAY },
    ])
    expect(refusalOf(accounts.enlist('mona', 'harbour', now))).toBe(
      'harbour was ended, and can be taken back on the page of mona',
    )
    expect(accounts.takes('hubot', 'harbour')).not.toBeNull()
  })

  it('can be taken back for 30 days, counted from the first time', () => {
    const accounts = opened()
    expect(accounts.nextToGo()).toBeNull()
    expect(accounts.end('mona', 'harbour', now)).toEqual({ ended: true })
    expect(accounts.end('mona', 'harbour', now + DAY)).toEqual({
      refused: 'mona/harbour was ended already',
    })

    expect(accounts.nextToGo()).toBe(now + 30 * DAY)
    expect(accounts.toGo(now + 30 * DAY - 1)).toEqual([])
    expect(accounts.toGo(now + 30 * DAY)).toEqual([
      { account: 'mona', project: 'harbour', object: 'object-1' },
    ])

    expect(accounts.takeBack('mona', 'harbour', now + 30 * DAY - 1)).toEqual({ back: true })
    expect(accounts.takes('mona', 'harbour')).not.toBeNull()
    expect(accounts.nextToGo()).toBeNull()
  })

  it('is refused of what is not there, and cannot be undone once some of it may be gone', () => {
    const accounts = opened()

    expect(accounts.end('mona', 'tram', now)).toEqual({ refused: 'there is no mona/tram' })
    expect(accounts.takeBack('mona', 'tram', now)).toEqual({ refused: 'mona/tram was not ended' })
    expect(accounts.takeBack('mona', null, now)).toEqual({ refused: 'mona was not ended' })
    accounts.end('mona', 'harbour', now)
    expect(accounts.takeBack('mona', 'harbour', now + 30 * DAY)).toEqual({
      refused: 'mona/harbour was ended too long ago',
    })
    expect(accounts.takes('mona', 'harbour')).toBeNull()
  })

  it('leaves its name to somebody else once it is gone', () => {
    const accounts = opened()
    accounts.end('mona', 'harbour', now)

    accounts.forget('object-1')

    expect(refusalOf(accounts.enlist('mona', 'harbour', now))).toBeNull()
  })
})

describe('the end of an account', () => {
  it('closes all that is in it, and leaves its page', () => {
    const accounts = opened()
    accounts.keepKey('mona', 'makers', 'm', now)
    accounts.end('mona', null, now)
    accounts.end('mona', null, now + DAY)

    expect(accounts.seenBy(mona.number)).toEqual([
      { name: 'mona', formerly: [], projects: [], most },
    ])
    expect(accounts.openedBy('m', now)).toBeNull()
    expect(accounts.takes('mona', 'harbour')).toBeNull()
    expect(accounts.heard('object-1')).toBeNull()
    expect(accounts.whole('mona', now)).toMatchObject({
      gone: now + 30 * DAY,
      projects: [{ gone: null }],
    })
    expect(accounts.enlist('mona', 'tram', now)).toEqual({ refused: 'mona was ended' })
    expect(refusalOf(accounts.open('mona', { people: [], by: null }, now))).toMatch(/already$/)
  })

  it('can be taken back whole', () => {
    const accounts = opened()
    accounts.end('mona', null, now)
    accounts.takeBack('mona', null, now + DAY)

    expect(accounts.seenBy(mona.number)).toEqual([
      { name: 'mona', formerly: [], projects: [harbourOf('object-1')], most },
    ])
  })

  it('leaves nothing that the next account could open or read', () => {
    const accounts = opened()
    // The database gives the number of the last account to the one after it.
    accounts.keepKey('hubot', 'makers', 'm', now)
    accounts.listen('hubot', { address: 'https://relay.example/', secret: 'whsec_x' })
    accounts.letIn('hubot', 'lisa', now)
    accounts.end('hubot', null, now)
    accounts.forget('object-2')
    accounts.forgetEnded(now + 30 * DAY)
    accounts.open('lisa', { people: [], by: null }, now)

    accounts.greet({ number: 7, name: 'lisa' }, now)

    expect(accounts.openedBy('m', now)).toBeNull()
    expect(accounts.seenBy(hubot.number)).toEqual([])
    expect(accounts.seenBy(7)).toEqual([])
    expect(accounts.whole('lisa', now).listener).toBeNull()
  })

  it('leaves nothing after 30 days, once its projects are empty', () => {
    const accounts = opened()
    accounts.keepKey('mona', 'makers', 'm', now)
    accounts.listen('mona', { address: 'https://relay.example/', secret: 'whsec_x' })
    accounts.letIn('mona', 'lisa', now)
    accounts.end('mona', null, now)

    expect(accounts.forgetEnded(now + 30 * DAY)).toEqual([])
    expect(accounts.seenBy(mona.number)).toHaveLength(1)

    expect(accounts.toGo(now + 30 * DAY)).toMatchObject([{ object: 'object-1' }])
    accounts.forget('object-1')
    accounts.forgetEnded(now + 30 * DAY - 1)
    expect(accounts.seenBy(mona.number)).toHaveLength(1)
    expect(accounts.forgetEnded(now + 30 * DAY)).toEqual(['mona'])
    // What is out there goes on sending to that name, so only whoever runs this Reflex gives it anew.
    expect(accounts.open('mona', { people: [hubot], by: hubot }, now)).toEqual({
      refused: 'somebody had the name mona before',
    })

    expect(accounts.seenBy(mona.number)).toEqual([])
    expect(accounts.seenBy(hubot.number)).toHaveLength(1)
    accounts.open('mona', { people: [], by: null }, now)
    expect(accounts.openedBy('m', now)).toBeNull()
    expect(accounts.whole('mona', now)).toMatchObject({
      people: [],
      expected: [],
      listener: null,
    })
  })
})
