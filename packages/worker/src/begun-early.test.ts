import { Ledger } from '@reflex/ledger'
import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { mona, now, open, visit, vocabulary } from './try-door.ts'

/** What the ledger of a project with one visit says for its page. */
const told = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), now)
  const kept = ledger.kept()
  kept?.take(JSON.stringify({ ...visit, events: [['page', 'open']] }), now)
  return { there: kept?.whatHappened(now) ?? null, whole: kept?.project(now, 12) ?? null }
}

// docs/specs/004-interface-design/pages.md, "How fast"
describe('the page of a project', () => {
  it('is begun by what happened there, while the project still says how it stands', async () => {
    const { there, whole } = told()
    const asked: string[] = []
    const begun = Promise.withResolvers<void>()
    const { ask, enlist } = open({
      broken: {
        whatHappened: async () => {
          asked.push('what happened')
          return (
            there && {
              ...there,
              get daily() {
                begun.resolve()
                return there.daily
              },
            }
          )
        },
        whole: async () => {
          asked.push('how it stands')
          // A page that waited for both would wait for ever.
          await begun.promise
          return whole
        },
      },
    })
    enlist('harbour')

    const [status, page] = await ask('/mona/harbour', { headers: mona })

    expect(asked).toEqual(['what happened', 'how it stands'])
    expect(status).toBe(200)
    expect(page).toContain('# mona/harbour is well.')
  })

  it.each([
    ['whatHappened', { whatHappened: async () => null }],
    ['whole', { whole: async () => null }],
  ])('is none where nothing is kept, by %s', async (_, broken) => {
    const { ask, enlist } = open({ broken })
    enlist('harbour')

    expect((await ask('/mona/harbour', { headers: mona }))[0]).toBe(404)
  })
})
