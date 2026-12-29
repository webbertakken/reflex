import { describe, expect, it } from 'vitest'
import { work, type AroundWork, type Work } from './work.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

type Answer = readonly [status: number, words: string] | null

const task = (number: number, isGivenBack = false) => ({
  task: `mona/harbour/${number}`,
  asks: 'repair',
  isGivenBack,
})
const queue = (...tasks: readonly object[]): Answer => [200, JSON.stringify(tasks)]
const yours: Answer = [200, 'It is yours.']
const open: Answer = [202, 'Nobody has chosen yet.']
const over: Answer = [409, 'Nothing changed: it has ended.']
/** What ends the work of a test. */
const noKey: Answer = [401, 'This needs a key.']

/** The work, with a Reflex that answers this in turn, and an agent that takes so long each time. */
/** How long an agent thinks when it is asked for one word, and what it ends with. */
type Trial = readonly [time: number, how: string]

const nobody = () => {}

const working = (
  answers: readonly Answer[],
  takes: readonly number[] = [],
  { trial = [0, '0'], ...own }: Partial<Work> & { readonly trial?: Trial } = {},
) => {
  const [asked, said, complained]: [string[], string[], string[]] = [[], [], []]
  const [started, stopped]: [string[][], string[]] = [[], []]
  let [time, names] = [Date.parse('2026-12-26T10:00:00Z'), 0]
  /** What waits for a moment, or for being stopped. */
  const wait = async (length: number, stop?: AbortSignal) => {
    const until = time + length
    const isOver = () => time >= until || stop?.aborted === true
    while (!isOver()) {
      time = Math.min(until, ends ?? until)
      if (time === ends) end(started.length === 0 ? trial[1] : '0')
      for (let nth = 0; nth < 5; nth += 1) await Promise.resolve()
    }
  }
  let ends: number | undefined
  let end: (how: string) => void = nobody

  const around: AroundWork = {
    ask: async (path, init, accept) => {
      asked.push([path, ...(typeof init?.body === 'string' ? [init.body] : [accept])].join(' '))
      const answer = answers[asked.length - 1]
      if (answer === undefined) throw new Error(`nobody thought of ${asked.at(-1)}`)
      return answer && { status: answer[0], words: answer[1] }
    },
    has: async (program) => program === 'claude',
    start: (words, env, stop) =>
      new Promise((resolve) => {
        const isTrial = words.at(-1)?.startsWith('Answer with the word ready') === true
        if (!isTrial) started.push([...words, JSON.stringify(env)])
        ends = time + (isTrial ? trial[0] : (takes[started.length - 1] ?? 0))
        end = (how) => {
          ends = undefined
          resolve(how)
        }
        stop.addEventListener('abort', () => {
          stopped.push(new Date(time).toISOString())
          end('SIGTERM')
        })
      }),
    steps: async () => '# Do a task',
    wait,
    now: () => time,
    nameOfItsOwn: () => `agent-${(names += 1)}`,
    say: (words) => said.push(words),
    complain: (words) => complained.push(words),
  }
  const begun = Date.parse('2026-12-26T10:00:00Z')
  const its = { project: 'mona/harbour', agent: ['claude', '-p'], aDay: 10, hours: 2, ...own }
  return {
    ends: () => work(its, around),
    asked,
    said,
    complained,
    started,
    stopped,
    passed: () => time - begun,
  }
}

const does = (number: number, name: number, act: object) =>
  `/mona/harbour/queue/${number} ${JSON.stringify({ agent: `agent-${name}`, ...act })}`
const alive = { does: 'alive' }
const looks = '/mona/harbour/queue application/json'

// docs/specs/012-command-line/commands.md, "Work that starts by itself"
describe('work that starts by itself', () => {
  it('takes a task first, and then starts the agent with all that it has to know', async () => {
    const its = working([queue(task(51)), yours, over, noKey])

    expect(await its.ends()).toBe(1)
    expect(its.asked).toEqual([looks, does(51, 1, { does: 'take' }), does(51, 1, alive), looks])
    const [[program, option, brief, env] = []] = its.started
    expect([program, option]).toEqual(['claude', '-p'])
    expect(brief).toContain('Do one task from the queue of Reflex: mona/harbour/51\n')
    expect(brief).toContain('You are stopped after 2 hours.')
    expect(brief).toMatch(/\n\n# Do a task$/)
    expect(env).toBe('{"REFLEX_AGENT":"agent-1","REFLEX_TASK":"mona/harbour/51"}')
    expect(its.said).toEqual([
      '2026-12-26T10:00:00.000Z Waits for a task of mona/harbour.',
      '2026-12-26T10:00:00.000Z mona/harbour/51: starts claude as agent-1.',
      '2026-12-26T10:00:00.000Z mona/harbour/51: claude ended with 0.',
    ])
    expect(its.complained).toEqual(['This needs a key. Set REFLEX_KEY.'])
  })

  it.each([
    [[0, '1'], '1', 0],
    [[HOUR, '0'], 'SIGTERM', 5 * MINUTE],
  ] satisfies [Trial, string, number][])(
    'takes nothing when the agent, asked for a word, does %s',
    async (trial, how, passed) => {
      const its = working([queue(task(51))], [], { trial })

      expect(await its.ends()).toBe(1)
      expect([its.asked, its.started, its.passed()]).toEqual([[looks], [], passed])
      expect(its.complained).toEqual([
        `claude does not work here: it ended with ${how} when it was asked for one word. No task was taken.`,
      ])
    },
  )

  it('starts nothing for a task that was given back, or that another agent got first', async () => {
    const taken: Answer = [409, 'Nothing changed: another agent has it.']
    const its = working([queue(task(51, true), task(52), task(53)), taken, null, noKey])

    await its.ends()
    expect(its.asked.slice(1, 3)).toEqual([
      does(52, 1, { does: 'take' }),
      does(53, 2, { does: 'take' }),
    ])
    expect(its.started).toEqual([])
  })

  it('looks every 15 seconds, also when Reflex is away or has too much to do', async () => {
    const its = working([[202, '[]'], null, [503, ''], [429, ''], noKey])

    await its.ends()
    expect(its.passed()).toBe(4 * 15_000)
  })

  it('gives a sign of life every five minutes for as long as the agent runs', async () => {
    const its = working([queue(task(51)), yours, yours, null, over, noKey], [12 * MINUTE])

    await its.ends()
    expect(its.asked.filter((one) => one === does(51, 1, alive))).toHaveLength(3)
    expect(its.passed()).toBe(12 * MINUTE)
  })

  it('stops an agent that runs for too long', async () => {
    const signs = Array.from({ length: 11 }, () => yours)
    const its = working([queue(task(51)), yours, ...signs, over, noKey], [5 * HOUR], { hours: 1 })

    await its.ends()
    expect(its.stopped).toEqual(['2026-12-26T11:00:00.000Z'])
    expect(its.said.at(-1)).toContain('claude ended with SIGTERM.')
    expect(its.started[0]?.[2]).toContain('You are stopped after 1 hour.')
  })

  it('starts the agent again under the same name once a person chose', async () => {
    const chosen: Answer = [200, 'Somebody chose "Ours".']
    const none: Answer = [202, '[]']
    const asks = [queue(task(51)), yours, open]
    const its = working([...asks, open, none, null, none, chosen, over, noKey])

    await its.ends()
    expect(its.started.map((words) => words.at(-1))).toEqual([
      '{"REFLEX_AGENT":"agent-1","REFLEX_TASK":"mona/harbour/51"}',
      '{"REFLEX_AGENT":"agent-1","REFLEX_TASK":"mona/harbour/51"}',
    ])
    expect(its.said).toContain('2026-12-26T10:00:00.000Z mona/harbour/51: Nobody has chosen yet.')
  })

  it('does another task while a person is asked, and forgets one that was taken away', async () => {
    const asks = [queue(task(51)), yours, open]
    const its = working([...asks, open, queue(task(52)), yours, over, over, noKey])

    await its.ends()
    expect(its.started).toHaveLength(2)
    expect(its.said.at(-1)).toContain('mona/harbour/51: Nothing changed: it has ended.')
  })

  it('gives a task back after three times without a word of the agent, and ends', async () => {
    const its = working([queue(task(51)), yours, yours, yours, null, yours, yours, yours, yours])

    expect(await its.ends()).toBe(1)
    expect(its.started).toHaveLength(3)
    const why = 'The agent was started 3 times, and ended each time without saying how this stands.'
    expect(its.asked.at(-1)).toBe(does(51, 1, { does: 'give back', why }))
    expect(its.complained).toEqual([
      'claude ended 3 times without saying how mona/harbour/51 stands. It was given back.',
    ])
  })

  it('starts no more agents in 24 hours than were allowed', async () => {
    const its = working([queue(task(51)), yours, over, noKey], [], { aDay: 1 })

    await its.ends()
    expect(its.passed()).toBe(24 * HOUR)
  })

  it.each([
    [
      [200, '# Two tasks can be taken.'],
      'This Reflex is older than this command, and cannot do this.',
    ],
    [[200, '{}'], 'This Reflex is older than this command, and cannot do this.'],
    [[404, 'There is no such project here.'], 'There is no such project here.'],
  ] satisfies [Answer, string][])('ends when the queue is %j', async (answer, why) => {
    const its = working([answer])

    expect(await its.ends()).toBe(1)
    expect(its.complained).toEqual([why])
  })

  it('passes over what is no task', async () => {
    const its = working([queue({}, { task: 'nothing', isGivenBack: false }), noKey])

    await its.ends()
    expect(its.started).toEqual([])
  })
})
