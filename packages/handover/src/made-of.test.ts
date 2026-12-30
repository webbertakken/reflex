import { describe, expect, it } from 'vitest'
import { MadeOf } from './made-of.ts'

const kind = (name: string, count: number, type: string) => ({
  name,
  count,
  event: ['ship', 'late', type] as const,
})

const saysOf = (...kinds: Parameters<typeof MadeOf.of>[1]) => {
  const made = MadeOf.of('Ships that were late', kinds)
  return made && MadeOf.says(made)
}

// docs/specs/004-interface-design/parts.md, "The clock"
describe('what a number is made of', () => {
  it('is each kind by a name of its own, the most frequent first', () => {
    expect(
      saysOf(
        kind('Ships that ran aground', 17, 'Aground'),
        kind('Ships held up by a storm', 1187, 'Storm'),
        kind('Ships that sank', 0, 'Sunk'),
      ),
    ).toBe('Ships held up by a storm 1,187, Ships that ran aground 17')
  })

  it('leaves out the words that the whole has already', () => {
    expect(
      saysOf(
        kind('Ships that were late · Storm by night', 9, 'Storm by night'),
        kind('Ships that were late: beforeTheTide', 4, 'beforeTheTide'),
      ),
    ).toBe('Storm by night 9, Before the tide 4')
  })

  it('goes by the words of its event where nobody named it', () => {
    expect(
      saysOf(kind('ship late HarbourShut', 3, 'HarbourShut'), kind('ship late Cpu', 2, 'Cpu')),
    ).toBe('Harbour shut 3, Cpu 2')
  })

  it('names three and counts the others, unless there is but one more', () => {
    const each = ['Fog', 'Ice', 'Rain', 'Snow', 'Wind'].map((name, nth) =>
      kind(`Ships that were late · ${name}`, 9 - nth, name),
    )

    expect(saysOf(...each)).toBe('Fog 9, Ice 8, Rain 7 and 11 others')
    expect(saysOf(...each.slice(1))).toBe('Ice 8, Rain 7, Snow 6, Wind 5')
  })

  it('says so where all of it is of one kind', () => {
    expect(saysOf(kind('LNG that leaked', 2, 'Leaked'))).toBe('Only LNG that leaked')
  })

  it('says nothing where no word tells a kind from the whole', () => {
    expect(saysOf(kind('Ships that were late', 2, 'Fog'))).toBeNull()
    expect(MadeOf.of('Late', [{ name: 'ship late', count: 2, event: ['ship', 'late'] }])).toBeNull()
  })
})
