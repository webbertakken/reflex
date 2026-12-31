import { describe, expect, it } from 'vitest'
import { Task, type Act, type Question } from './task.ts'

const MINUTE = 60_000

const question: Question = {
  words: 'Wait and try again, or pull from elsewhere?',
  choices: ['Wait', 'Elsewhere'],
  pick: 0,
}

/** What becomes of a task by these acts, each at its minute, up to the first that is refused. */
const after = (task: Task, ...acts: [minute: number, act: Act][]) => {
  let now = task
  for (const [minute, act] of acts) {
    const outcome = Task.after(now, act, minute * MINUTE)
    if ('refused' in outcome) return outcome
    now = outcome.task
  }
  return now
}

const repair = Task.put('repair', 0)
const why = Task.put('why', 0)
const take: Act = { does: 'take', agent: 'Ada' }
const takeByBen: Act = { does: 'take', agent: 'Ben' }
const alive: Act = { does: 'alive', agent: 'Ada' }
const ask: Act = { does: 'ask', agent: 'Ada', question }
const done: Act = { does: 'done', agent: 'Ada', version: '1.0.5' }
const answer: Act = { does: 'answer', agent: 'Ada', words: 'A holiday.' }
const giveBack: Act = { does: 'give back', agent: 'Ada', why: 'I cannot read the logs.' }
const choose = (choice: number | null): Act => ({ does: 'choose', choice })
const takeBack: Act = { does: 'take back' }

const inHand = {
  asks: 'repair',
  state: 'in hand',
  agent: 'Ada',
  since: MINUTE,
  lastSign: MINUTE,
  question: null,
}

const quietAt = (minute: number, ...acts: [minute: number, act: Act][]) => {
  const task = after(repair, [1, take], ...acts)
  return 'state' in task && task.state === 'in hand'
    ? Task.quietFor(task, minute * MINUTE) / MINUTE
    : null
}

describe('Task.quietFor', () => {
  it('counts from the last sign, or from the answer when that came later', () => {
    expect(quietAt(30)).toBe(29)
    expect(quietAt(30, [20, alive])).toBe(10)
    expect(quietAt(30, [2, ask], [25, choose(0)])).toBe(5)
    expect(quietAt(30, [2, ask], [25, choose(0)], [27, alive])).toBe(3)
  })

  it('is nothing while the agent waits for a person', () => {
    expect(quietAt(600, [2, ask])).toBe(0)
  })
})

describe('taking a task', () => {
  it('puts it in the hands of the agent', () => {
    expect(repair).toEqual({ asks: 'repair', state: 'waiting', since: 0 })
    expect(after(repair, [1, take])).toEqual(inHand)
  })

  it('is for the first of two agents', () => {
    expect(after(repair, [1, take], [1, takeByBen])).toEqual({ refused: 'another agent has it' })
  })

  it('is a sign of life when it is said again', () => {
    expect(after(repair, [1, take], [2, take])).toEqual({ ...inHand, lastSign: 2 * MINUTE })
  })
})

describe('an agent that is silent', () => {
  it('can lose the task to another after an hour, and not before', () => {
    expect(after(repair, [1, take], [60, takeByBen])).toEqual({ refused: 'another agent has it' })
    expect(after(repair, [1, take], [61, takeByBen])).toEqual({
      ...inHand,
      agent: 'Ben',
      since: 61 * MINUTE,
      lastSign: 61 * MINUTE,
    })
  })

  it('has an hour from every sign that it gives', () => {
    expect(after(repair, [1, take], [40, alive], [99, takeByBen])).toEqual({
      refused: 'another agent has it',
    })
  })

  it('loses nothing as long as nobody else takes it', () => {
    expect(after(repair, [1, take], [600, done])).toMatchObject({ state: 'repaired' })
  })

  it('is told so when somebody else did', () => {
    expect(after(repair, [1, take], [61, takeByBen], [62, done])).toEqual({
      refused: 'another agent has it',
    })
  })
})

describe('a question of the agent', () => {
  const asked = { ...question, at: 2 * MINUTE, chosen: null }

  it('waits for a person, while the agent keeps the task', () => {
    expect(after(repair, [1, take], [2, ask])).toEqual({
      ...inHand,
      lastSign: 2 * MINUTE,
      question: asked,
    })
  })

  it('keeps others from the task for as long as it is open', () => {
    expect(after(repair, [1, take], [2, ask], [6000, takeByBen])).toEqual({
      refused: 'another agent has it',
    })
  })

  it('is answered by a choice, which is no sign of the agent', () => {
    expect(after(repair, [1, take], [2, ask], [600, choose(1)])).toEqual({
      ...inHand,
      lastSign: 2 * MINUTE,
      question: { ...asked, chosen: { choice: 1, at: 600 * MINUTE, heard: false } },
    })
  })

  it('gives the agent an hour from that choice on', () => {
    expect(after(repair, [1, take], [2, ask], [600, choose(1)], [659, takeByBen])).toEqual({
      refused: 'another agent has it',
    })
    expect(after(repair, [1, take], [2, ask], [600, choose(1)], [660, takeByBen])).toMatchObject({
      agent: 'Ben',
      question: null,
    })
    expect(
      after(repair, [1, take], [2, ask], [3, choose(1)], [50, alive], [109, takeByBen]),
    ).toEqual({ refused: 'another agent has it' })
  })

  it('comes one at a time', () => {
    const another: Act = { does: 'ask', agent: 'Ada', question: { ...question, pick: 1 } }

    expect(after(repair, [1, take], [2, ask], [3, another])).toEqual({
      refused: 'a question is open',
    })
    expect(after(repair, [1, take], [2, ask], [3, choose(0)], [4, another])).toMatchObject({
      question: { pick: 1, at: 4 * MINUTE, chosen: null },
    })
  })

  it('stays as it is when it is asked again', () => {
    expect(after(repair, [1, take], [2, ask], [3, ask])).toEqual({
      ...inHand,
      lastSign: 3 * MINUTE,
      question: asked,
    })
    expect(after(repair, [1, take], [2, ask], [3, choose(1)], [4, ask])).toMatchObject({
      question: { chosen: { choice: 1 } },
    })
  })

  it.each([
    ['one choice', { ...question, choices: ['Wait'] }],
    ['four choices', { ...question, choices: ['Wait', 'Elsewhere', 'Both', 'Neither'] }],
    ['a pick that is no choice', { ...question, pick: 2 }],
    ['a pick before the first', { ...question, pick: -1 }],
    ['half a pick', { ...question, pick: 0.5 }],
    ['a choice without words', { ...question, choices: ['Wait', ' '] }],
    ['a choice that fits no button', { ...question, choices: ['Wait', 'x'.repeat(81)] }],
    ['no words', { ...question, words: '' }],
    ['more words than anybody reads', { ...question, words: 'x'.repeat(4001) }],
  ])('is refused with %s', (_, wrong) => {
    expect(after(repair, [1, take], [2, { does: 'ask', agent: 'Ada', question: wrong }])).toEqual({
      refused: 'a question has words, two or three short choices, and one of them as its pick',
    })
  })

  it('may be as long as somebody reads, with three choices', () => {
    const longest = {
      words: 'x'.repeat(4000),
      choices: ['Wait', 'Elsewhere', 'x'.repeat(80)],
      pick: 2,
    }

    expect(
      after(repair, [1, take], [2, { does: 'ask', agent: 'Ada', question: longest }]),
    ).toMatchObject({ question: longest })
  })

  it('takes no choice that it does not have, and none without a question', () => {
    expect(after(repair, [1, take], [2, ask], [3, choose(2)])).toEqual({
      refused: 'that is not one of its choices',
    })
    expect(after(repair, [1, take], [2, choose(1)])).toEqual({ refused: 'no question is open' })
    expect(after(repair, [2, choose(1)])).toEqual({ refused: 'no question is open' })
  })
})

describe('a choice', () => {
  it('can be changed or taken back until the agent has heard it', () => {
    expect(after(repair, [1, take], [2, ask], [3, choose(1)], [4, choose(0)])).toMatchObject({
      question: { chosen: { choice: 0, at: 4 * MINUTE } },
    })
    expect(after(repair, [1, take], [2, ask], [3, choose(1)], [4, choose(null)])).toMatchObject({
      question: { chosen: null },
    })
  })

  it('stands once the agent has heard it', () => {
    const heard = after(repair, [1, take], [2, ask], [3, choose(1)], [4, alive])

    expect(heard).toMatchObject({
      question: { chosen: { choice: 1, at: 3 * MINUTE, heard: true } },
    })
    for (const late of [choose(0), choose(null)]) {
      expect(after(repair, [1, take], [2, ask], [3, choose(1)], [4, alive], [5, late])).toEqual({
        refused: 'the agent has heard the choice',
      })
    }
  })

  it('stays as it is when it is made again', () => {
    const twice = after(repair, [1, take], [2, ask], [3, choose(1)], [4, choose(1)])
    const late = after(repair, [1, take], [2, ask], [3, choose(1)], [4, alive], [5, choose(1)])

    expect(twice).toMatchObject({ question: { chosen: { choice: 1, at: 3 * MINUTE } } })
    expect(late).toMatchObject({ question: { chosen: { choice: 1, at: 3 * MINUTE } } })
  })
})

describe('how a task ends', () => {
  it('is with the version that holds the repair', () => {
    expect(after(repair, [1, take], [9, done])).toEqual({
      asks: 'repair',
      state: 'repaired',
      agent: 'Ada',
      version: '1.0.5',
      at: 9 * MINUTE,
    })
  })

  it('may say what was wrong with it, and what somebody could not do', () => {
    const said = { found: 'A folder was never made.', noticed: 'could not open a room' }
    const told = { ...done, ...said }
    const other = { ...done, version: '1.0.6' }

    expect(after(repair, [1, take], [9, told])).toMatchObject(said)
    expect(after(repair, [1, take], [2, told], [3, done])).toMatchObject({
      ...said,
      at: 2 * MINUTE,
    })
    expect(after(repair, [1, take], [2, told], [3, other])).toMatchObject({
      ...said,
      version: '1.0.6',
    })
    expect(after(repair, [1, take], [2, done], [3, told])).toMatchObject(said)
    expect(
      after(repair, [1, take], [2, told], [3, { ...done, noticed: 'saw nothing' }]),
    ).toMatchObject({
      ...said,
      noticed: 'saw nothing',
    })
    expect(after(repair, [1, take], [9, { ...done, found: ' ' }])).toEqual({
      refused: 'it needs words, and at most 4,000 characters of them',
    })
  })

  it('is with an answer, for one that asks why', () => {
    expect(after(why, [1, take], [9, answer])).toEqual({
      asks: 'why',
      state: 'answered',
      agent: 'Ada',
      answer: 'A holiday.',
      at: 9 * MINUTE,
    })
  })

  it('is never with the one for the other', () => {
    expect(after(repair, [1, take], [2, answer])).toEqual({ refused: 'it asks for a repair' })
    expect(after(why, [1, take], [2, done])).toEqual({ refused: 'it asks for an answer' })
  })

  it('is not with a version that is none', () => {
    expect(after(repair, [1, take], [2, { ...done, version: 'the next one' }])).toEqual({
      refused: 'a version is a number like 1.0.4, or a commit',
    })
  })

  it('is not without words, nor with more than anybody reads', () => {
    const refused = { refused: 'it needs words, and at most 4,000 characters of them' }

    expect(after(why, [1, take], [2, { ...answer, words: ' \n' }])).toEqual(refused)
    expect(after(why, [1, take], [2, { ...answer, words: 'x'.repeat(4001) }])).toEqual(refused)
    expect(after(repair, [1, take], [2, { ...giveBack, why: '' }])).toEqual(refused)
  })

  it('is once: nothing happens to it any more', () => {
    const ended = { refused: 'it has ended' }
    const others = [take, alive, ask, giveBack, choose(1), takeBack]

    for (const act of [
      ...others,
      { ...done, version: '1.0.6', agent: 'Ben' },
      { ...done, agent: 'Ben' },
    ]) {
      expect(after(repair, [1, take], [2, done], [3, act])).toEqual(ended)
    }
    for (const act of [...others, { ...answer, words: 'Rain.' }, { ...answer, agent: 'Ben' }]) {
      expect(after(why, [1, take], [2, answer], [3, act])).toEqual(ended)
    }
    for (const act of [take, choose(1), done]) {
      expect(after(repair, [1, takeBack], [2, act])).toEqual(ended)
    }
  })

  // docs/specs/008-tasks/tasks.md, "How a task ends"
  it('is of another version once its agent says so', () => {
    const other = { ...done, version: '1.0.6' }

    expect(after(repair, [1, take], [2, done], [3, other])).toMatchObject({
      state: 'repaired',
      version: '1.0.6',
      at: 3 * MINUTE,
    })
    expect(after(repair, [1, take], [2, done], [3, { ...done, version: 'soon' }])).toEqual({
      refused: 'a version is a number like 1.0.4, or a commit',
    })
  })

  it('stays as it is when the same end is told again', () => {
    expect(after(repair, [1, take], [2, done], [3, done])).toMatchObject({ at: 2 * MINUTE })
    expect(after(why, [1, take], [2, answer], [3, answer])).toMatchObject({ at: 2 * MINUTE })
    expect(after(repair, [2, takeBack], [3, takeBack])).toMatchObject({ at: 2 * MINUTE })
  })
})

describe('a task that is given back', () => {
  const waiting = {
    asks: 'repair',
    state: 'waiting',
    since: 9 * MINUTE,
    givenBack: { agent: 'Ada', why: 'I cannot read the logs.' },
  }

  it('waits again, and says who gave it back and why', () => {
    expect(after(repair, [1, take], [9, giveBack])).toEqual(waiting)
  })

  it('stays as it is when that is said again', () => {
    expect(after(repair, [1, take], [9, giveBack], [10, giveBack])).toEqual(waiting)
    for (const other of [
      { ...giveBack, why: 'I am tired.' },
      { ...giveBack, agent: 'Ben' },
    ]) {
      expect(after(repair, [1, take], [9, giveBack], [10, other])).toEqual({
        refused: 'take it first',
      })
    }
  })

  it('is for anybody to take, and then forgets why', () => {
    expect(after(repair, [1, take], [9, giveBack], [10, takeByBen])).toEqual({
      ...inHand,
      agent: 'Ben',
      since: 10 * MINUTE,
      lastSign: 10 * MINUTE,
    })
  })
})

describe('a task that a person takes back', () => {
  it('ends, until an agent has it or once that agent is silent', () => {
    const takenBack = { asks: 'repair', state: 'taken back', at: 61 * MINUTE }

    expect(after(repair, [61, takeBack])).toEqual(takenBack)
    expect(after(repair, [1, take], [60, takeBack])).toEqual({ refused: 'an agent has it' })
    expect(after(repair, [1, take], [61, takeBack])).toEqual(takenBack)
  })
})

describe('an agent without the task', () => {
  it.each([alive, ask, done, giveBack])('can do nothing with it: %j', (act) => {
    expect(after(repair, [1, act])).toEqual({ refused: 'take it first' })
    expect(after(repair, [1, takeByBen], [2, act])).toEqual({ refused: 'another agent has it' })
  })

  it.each([alive, ask, done, giveBack])(
    'has to take it, also from one that is silent: %j',
    (act) => {
      expect(after(repair, [1, takeByBen], [600, act])).toEqual({ refused: 'another agent has it' })
    },
  )
})

describe('a task that somebody reported', () => {
  const report = Task.put('report', 0)
  const tell = 'It now stays on the day you chose.'
  const doneSo = { ...done, version: '1.4.3', tell } as const
  const decline = { does: 'decline', agent: 'Ada', tell: 'It is as it should be.' } as const
  const told = { asks: 'report', state: 'told', agent: 'Ada', at: 2 * MINUTE }

  it('ends with words to its reporter, and earns a point when it says nothing else', () => {
    expect(after(report, [1, take], [2, doneSo])).toEqual({
      ...told,
      version: '1.4.3',
      words: tell,
      points: 1,
    })
    expect(after(report, [1, take], [2, { ...doneSo, points: 3 }])).toMatchObject({ points: 3 })
  })

  it('may be declined, which earns nothing', () => {
    expect(after(report, [1, take], [2, decline])).toEqual({
      ...told,
      version: null,
      words: decline.tell,
      points: 0,
    })
  })

  it.each([
    [done, 'it asks for words to its reporter, with done or decline'],
    [
      { does: 'answer', agent: 'Ada', words: 'It rains.' },
      'it asks for words to its reporter, with done or decline',
    ],
    [
      { ...doneSo, tell: ' ' },
      'its reporter has to be told something, in at most 2,000 characters',
    ],
    [
      { ...decline, tell: 'a'.repeat(2001) },
      'its reporter has to be told something, in at most 2,000 characters',
    ],
    [{ ...doneSo, version: 'the next one' }, 'a version is a number like 1.0.4, or a commit'],
    [{ ...doneSo, points: 4 }, 'it earns 1, 2 or 3 points'],
  ] as const)('does not end by %j', (act, refused) => {
    expect(after(report, [1, take], [2, act])).toEqual({ refused })
  })

  it('stays as it is when the same is said again, and takes more words of its agent', () => {
    const once: [number, Act][] = [
      [1, take],
      [2, doneSo],
    ]
    const declined: [number, Act][] = [
      [1, take],
      [2, decline],
    ]
    expect(after(report, ...once, [3, doneSo])).toMatchObject({ at: 2 * MINUTE })
    expect(after(report, ...declined, [3, decline])).toMatchObject({ at: 2 * MINUTE })
    expect(after(report, ...once, [3, { ...doneSo, version: '1.4.4' }])).toMatchObject({
      version: '1.4.4',
      at: 3 * MINUTE,
    })
    expect(after(report, ...once, [3, decline])).toMatchObject({ version: null })
    expect(after(report, ...once, [3, { ...decline, agent: 'Ben' }])).toEqual({
      refused: 'it has ended',
    })
    expect(after(report, [1, takeBack], [2, doneSo])).toEqual({ refused: 'it has ended' })
  })

  it('ends as well once it goes with something else, which no other task does', () => {
    const join = { does: 'join', agent: take.agent, to: { problem: 51 }, isNew: false } as const
    expect(after(report, [1, take], [2, join])).toMatchObject({ state: 'taken back' })
    expect(after(report, [2, join])).toEqual({ refused: 'take it first' })
    expect(after(repair, [1, take], [2, join])).toEqual({
      refused: 'only what somebody reported goes with something else',
    })
  })

  it('is the only one that has somebody to tell', () => {
    const refused = 'nobody wrote it, so there is nobody to tell'
    expect(after(repair, [1, take], [2, doneSo])).toEqual({ refused })
    expect(after(repair, [1, take], [2, { ...done, points: 1 }])).toEqual({ refused })
    expect(after(repair, [1, take], [2, decline])).toEqual({ refused })
  })
})
