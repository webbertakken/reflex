import { describe, expect, it } from 'vitest'
import { Trust } from './trust.ts'

const HOUR = 3_600_000

/** The trust in a kind of repair, once so many more were proven. */
const proven = (times: number, trust: Trust = Trust.none): Trust =>
  Array.from({ length: times }).reduce<Trust>((sum) => Trust.proven(sum), trust)

const answered = (said: 'yes' | 'no', trust: Trust): Trust => {
  const outcome = Trust.answer(trust, said)
  if ('refused' in outcome) throw new Error(outcome.refused)
  return outcome.trust
}

const allowed = answered('yes', proven(5))

/** At which of these hours a task goes by itself. */
const goesAt = (trust: Trust, hours: number[]) => {
  let now = trust
  return hours.filter((hour) => {
    const went = Trust.letGo(now, hour * HOUR)
    now = went ?? now
    return went !== null
  })
}

describe('the question whether a kind may go by itself', () => {
  it('comes once five in a row were proven', () => {
    expect([0, 1, 4, 5, 6].map((times) => Trust.asks(proven(times)))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ])
  })

  it('starts counting again with one that does not hold', () => {
    const failed = Trust.failed(proven(4))

    expect(Trust.asks(proven(4, failed))).toBe(false)
    expect(Trust.asks(proven(5, failed))).toBe(true)
  })

  it('comes once, whatever the answer was', () => {
    expect(Trust.asks(allowed)).toBe(false)
    expect(Trust.asks(proven(9, answered('no', proven(5))))).toBe(false)
  })

  it('comes again after one that did not hold and five more', () => {
    const failed = Trust.failed(answered('no', proven(5)))

    expect(Trust.asks(proven(4, failed))).toBe(false)
    expect(Trust.asks(proven(5, failed))).toBe(true)
  })
})

describe('an answer', () => {
  it('can be taken back, and then the question stands again', () => {
    for (const said of ['yes', 'no'] as const) {
      const undone = Trust.answer(answered(said, proven(5)), 'undo')
      expect(undone).toEqual({ trust: proven(5) })
    }
    expect(Trust.answer(proven(1), 'undo')).toEqual({ trust: proven(1) })
  })

  it('cannot be yes before it was earned', () => {
    expect(Trust.answer(proven(4), 'yes')).toEqual({
      refused: 'five repairs of this kind in a row have to hold first',
    })
  })

  it('changes nothing when it is no before that, so the question still comes', () => {
    expect(Trust.asks(proven(1, answered('no', proven(4))))).toBe(true)
  })
})

describe('a task that goes by itself', () => {
  // agent-native.md, 7: "nothing went by itself that was not proven five times and allowed once"
  it('needs a yes', () => {
    expect(goesAt(Trust.none, [0])).toEqual([])
    expect(goesAt(proven(5), [0])).toEqual([])
    expect(goesAt(answered('no', proven(5)), [0])).toEqual([])
    expect(goesAt(allowed, [0])).toEqual([0])
  })

  it('is one of at most three in any 24 hours', () => {
    expect(goesAt(allowed, [20, 21, 22, 23, 25, 43, 44, 45, 46, 47])).toEqual([
      20, 21, 22, 44, 45, 46,
    ])
  })

  it('stops with the first that does not hold, until a person says yes again', () => {
    const failed = Trust.failed(allowed)

    expect(goesAt(failed, [0])).toEqual([])
    expect(goesAt(proven(5, failed), [0])).toEqual([])
    expect(goesAt(answered('yes', proven(5, failed)), [0])).toEqual([0])
  })

  it('stops when a person takes the yes back, and goes on when it is given again', () => {
    const takenBack = answered('no', allowed)

    expect(goesAt(takenBack, [0])).toEqual([])
    expect(goesAt(answered('yes', takenBack), [0])).toEqual([0])
  })

  it('counts those of the day also when the yes is a new one', () => {
    const three = [1, 2, 3].reduce(
      (trust, hour) => Trust.letGo(trust, hour * HOUR) ?? trust,
      allowed,
    )
    const again = answered('yes', proven(5, Trust.failed(three)))

    expect(goesAt(again, [4, 24, 25])).toEqual([25])
  })

  it('remembers no more of them than it needs', () => {
    const later = Array.from({ length: 1000 }).reduce<Trust>(
      (trust, _, hour) => Trust.letGo(trust, hour * HOUR) ?? trust,
      allowed,
    )

    expect(later.went.length).toBeLessThanOrEqual(3)
  })
})
