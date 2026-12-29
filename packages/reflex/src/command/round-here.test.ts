import { describe, expect, it } from 'vitest'
import { roundsHere } from './round-here.ts'

const HEAD = '499aaea1c07d2be54f9f0d1a8c36e7b2d4905f13'

const KNOWN: Readonly<Record<string, string>> = {
  'rev-parse HEAD': HEAD,
  'rev-parse --is-shallow-repository': 'false',
  'symbolic-ref --short refs/remotes/origin/HEAD': 'origin/trunk',
  [`show -s --format=%cI ${HEAD}`]: '2026-12-08T21:14:03Z',
  [`rev-list --first-parent --count ${HEAD}`]: '4117',
  [`merge-base --is-ancestor ${HEAD} origin/trunk`]: '',
  'status --porcelain --untracked-files=no': '',
}

/** What this machine makes of a round, when git says this besides. An empty one says no. */
const here = async (
  git: Readonly<Record<string, string | null>> = {},
  env: Readonly<Record<string, string>> = {},
  written: unknown = { measurements: [] },
) => {
  const known = { ...KNOWN, ...git }
  const found = await roundsHere(written, {
    git: async (...words) => known[words.join(' ')] ?? null,
    env,
    now: 0,
  })
  return { round: found?.rounds[0], beware: found?.beware, found }
}

const NO_HEAD = { 'symbolic-ref --short refs/remotes/origin/HEAD': null }

// docs/specs/015-measurements/measurements.md, "How it comes in"
describe('a round that is measured here', () => {
  it('is of the commit that is checked out, on the main branch', async () => {
    const { round, beware } = await here()

    expect(round).toMatchObject({ commit: HEAD, nth: 4117, pushed: true, by: 'hand' })
    expect(beware).toEqual([])
  })

  it('says what its workflow is, and where that can be seen', async () => {
    const env = {
      CI: 'true',
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_REPOSITORY: 'mona/tram',
      GITHUB_RUN_ID: '48150162342',
    }

    expect((await here({}, env)).round).toMatchObject({
      by: 'workflow',
      link: 'https://github.com/mona/tram/actions/runs/48150162342',
    })
  })

  it('has no number where git has only a part of its history', async () => {
    const { round, beware } = await here({ 'rev-parse --is-shallow-repository': 'true' })

    expect(round).not.toHaveProperty('nth')
    expect(beware).toEqual([expect.stringContaining('only a part of the history')])
  })

  it.each([
    ['is on another branch', { [`merge-base --is-ancestor ${HEAD} origin/trunk`]: null }],
    ['has files that were changed', { 'status --porcelain --untracked-files=no': ' M a.ts' }],
    ['has no main branch that git knows of', NO_HEAD],
  ])('counts for nothing when it %s', async (_, git) => {
    const { round, beware } = await here(git)

    expect(round).toMatchObject({ pushed: false })
    expect(beware).toEqual([expect.stringContaining('counts for nothing')])
  })

  it.each(['origin/main', 'origin/master'])('may have %s as its main branch', async (main) => {
    const { round } = await here({
      ...NO_HEAD,
      [`rev-parse --verify --quiet ${main}`]: HEAD,
      [`merge-base --is-ancestor ${HEAD} ${main}`]: '',
    })

    expect(round).toMatchObject({ pushed: true })
  })

  it('tells what its file says before all else', async () => {
    const told = { commit: HEAD, at: '2026-12-09T03:09:00Z', pushed: true, nth: 7, by: 'workflow' }
    const { round } = await here({ 'status --porcelain --untracked-files=no': ' M a.ts' }, {}, told)

    expect(round).toMatchObject(told)
  })

  it('counts whatever changed here since, when its file says which commit was measured', async () => {
    const { round, beware } = await here(
      { 'status --porcelain --untracked-files=no': ' M a.ts' },
      {},
      { commit: HEAD, measurements: [] },
    )

    expect(round).toMatchObject({ commit: HEAD, pushed: true })
    expect(beware).toEqual([])
  })

  it('is no round without git, which Reflex then says', async () => {
    const found = await roundsHere({ measurements: [] }, { git: async () => null, env: {}, now: 0 })

    expect(found?.rounds[0]).not.toHaveProperty('commit')
  })
})

describe('a history of rounds', () => {
  it('has what git knows of each commit, and nothing of this machine', async () => {
    const { found } = await here({}, { CI: 'true' }, [{ commit: HEAD }, { commit: 'gone123' }, {}])

    expect(found?.rounds).toEqual([
      { commit: HEAD, committed: '2026-12-08T21:14:03Z', nth: 4117, pushed: true },
      { commit: 'gone123', pushed: false },
      {},
    ])
  })

  it('is no list of nothing, nor of anything else', async () => {
    expect((await here({}, {}, [])).found).toBeNull()
    expect((await here({}, {}, [4])).found).toBeNull()
    expect((await here({}, {}, null)).found).toBeNull()
  })
})
