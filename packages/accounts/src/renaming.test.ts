import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { Accounts } from './accounts.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const DAY = 86_400_000
const mona = { number: 583231, name: 'Mona' }
const hubot = { number: 480938, name: 'hubot' }
const renamed = { renamed: true }

/** Mona's account with a harbour in it, which was called port until now, and that of hubot. */
const afterwards = () => {
  const accounts = Accounts.on(memory())
  accounts.open('port', { people: [mona], by: mona }, now)
  accounts.open('hubot', { people: [hubot], by: hubot }, now + 1)
  accounts.enlist('port', 'harbour', now, 'object-1')
  accounts.keepKey('port', 'makers', 'digest', now)
  return { ...accounts, outcome: accounts.rename('port', 'mona') }
}

// docs/specs/014-accounts/accounts.md, "What an account is"
describe('an account that got another name', () => {
  it('is called by the new one from then on', () => {
    const { outcome, seenBy, openedBy, heard, whole } = afterwards()

    expect(outcome).toEqual(renamed)
    expect(seenBy(mona.number)).toMatchObject([{ name: 'mona', formerly: ['port'] }])
    expect(openedBy('digest', now)?.account.name).toBe('mona')
    expect(heard('object-1')).toMatchObject({ account: 'mona', project: 'harbour' })
    expect(whole('mona', now)).toMatchObject({ name: 'mona', formerly: ['port'] })
  })

  it('takes what is sent to either name', () => {
    const { takes } = afterwards()

    expect(takes('mona', 'harbour')).toEqual(takes('port', 'harbour'))
    expect(takes('port', 'harbour')).toMatchObject({ object: 'object-1' })
    expect(takes('hubot', 'harbour')).toBeNull()
  })

  it('is one and the same by either name', () => {
    const { whole, allow, enlist } = afterwards()

    allow('port', { projects: 1 })
    expect(whole('port', now)).toEqual(whole('mona', now))
    expect(whole('mona', now).most).toEqual({ projects: 1, messages: 1_000_000 })
    expect(enlist('port', 'tram', now, 'object-2')).toHaveProperty('refused')
  })

  it('leaves its former name to nobody else', () => {
    const { open, rename, seenBy } = afterwards()
    const taken = { refused: 'somebody has the name port already' }

    expect(open('port', { people: [], by: null }, now)).toEqual(taken)
    expect(rename('hubot', 'port')).toEqual(taken)
    expect(seenBy(hubot.number)).toMatchObject([{ name: 'hubot', formerly: [] }])
  })

  it('can take that back, and keeps all names that it had, the last one first', () => {
    const { rename, whole } = afterwards()

    expect(rename('mona', 'port')).toEqual(renamed)
    expect(whole('mona', now)).toMatchObject({ name: 'port', formerly: ['mona'] })
    expect(rename('mona', 'quay')).toEqual(renamed)
    expect(whole('port', now)).toMatchObject({ name: 'quay', formerly: ['port', 'mona'] })
  })

  it('takes both names along when it is gone', () => {
    const { end, forget, forgetEnded, open, takes } = afterwards()
    end('port', null, now)
    forget('object-1')

    expect(forgetEnded(now + 30 * DAY)).toEqual(['mona'])
    for (const name of ['mona', 'port']) {
      expect(open(name, { people: [mona], by: mona }, now)).toEqual({
        refused: `somebody had the name ${name} before`,
      })
    }
    expect(takes('port', 'harbour')).toBeNull()
  })

  it('may get the name of one that is gone, by whoever runs this Reflex', () => {
    const { end, forgetEnded, rename, open } = afterwards()
    end('hubot', null, now)
    forgetEnded(now + 30 * DAY)

    expect(rename('mona', 'hubot')).toEqual(renamed)
    expect(open('hubot', { people: [], by: null }, now)).toHaveProperty('refused')
  })

  it.each([
    ['nobody', 'team', 'there is no account nobody'],
    ['mona', 'mona', 'it has the name mona already'],
    ['mona', 'hubot', 'somebody has the name hubot already'],
    [
      'mona',
      'Mona',
      'the name has to be 1 to 40 small letters, digits and dashes, and to begin with a letter or a digit',
    ],
  ])('is none where %s is to be called %s', (name, to, refused) => {
    const { rename, whole } = afterwards()

    expect(rename(name, to)).toEqual({ refused })
    expect(whole('mona', now).formerly).toEqual(['port'])
  })
})
