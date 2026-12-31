import { describe, expect, it } from 'vitest'
import { TaskTold } from './new-task.ts'
import { clock, now, problem, whys } from './night.ts'

const task = { id: 7, put: now, users: 'visits' } as const

// docs/specs/008-tasks/tasks.md, "Whoever listens"
describe('what is told of a new task', () => {
  it('is what is asked, and where', () => {
    const { place, step, called, harm, file, sentence } = problem(51)
    const about = { place, step, called, harm, file, sentence }

    expect(TaskTold.of('harbour', { ...task, problem: 51, about }, clock)).toEqual({
      task: 'harbour/51',
      asks: 'repair',
      says: 'Downloads run out of disk while they unpack.',
    })
    expect(TaskTold.of('harbour', { ...task, why: whys.waiting }, clock)).toEqual({
      task: 'harbour/51/errors',
      asks: 'why',
      says: 'Why 66 errors?',
    })

    expect(TaskTold.of('harbour', { ...task, report: 12 }, clock)).toEqual({
      task: 'harbour/reports/12',
      asks: 'report',
      says: 'Somebody reports something, and waits for an answer.',
    })

    const fact = { fault: 4, name: 'lines' } as const
    const why = { ...whys.waiting, fact, value: 3, about: { words: 'no room' } }
    expect(TaskTold.of('harbour', { ...task, why }, clock)).toEqual({
      task: 'harbour/errors/4',
      asks: 'why',
      says: 'Why 3 lines?',
    })
  })
})
