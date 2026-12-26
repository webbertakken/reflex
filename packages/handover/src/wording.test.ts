import { describe, expect, it } from 'vitest'
import { say, Wording, type Part } from './wording.ts'

const four: Part = { is: 'fact', text: '4 errors', fact: 'errors' }

describe('say', () => {
  it('keeps its parts apart, and plain words together', () => {
    expect(say`In ${'one'} hour ${four} came.`).toEqual([
      { is: 'words', text: 'In one hour ' },
      four,
      { is: 'words', text: ' came.' },
    ])
  })

  it('takes up another sentence as if it had stood there', () => {
    const inner = say`${four} came`

    expect(say`So ${inner}, and ${inner}.`).toEqual([
      { is: 'words', text: 'So ' },
      four,
      { is: 'words', text: ' came, and ' },
      four,
      { is: 'words', text: ' came.' },
    ])
  })

  it('has no part without words', () => {
    expect(say`${four}`).toEqual([four])
    expect(say`${''}${say``}`).toEqual([])
  })
})

describe('Wording.text', () => {
  it('is the whole sentence, for an agent and to be read aloud', () => {
    expect(Wording.text(say`In ${'one'} hour ${four} came.`)).toBe('In one hour 4 errors came.')
  })
})
