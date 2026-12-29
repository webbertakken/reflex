import { describe, expect, it } from 'vitest'
import { Recogniser } from './recogniser.ts'

const sentence = (words: string) => ({ words, owner: 'project' }) as const

describe('sentences that are looked for again and again', () => {
  it('are found as they are found once', () => {
    const recognise = Recogniser.of([sentence('no room for [ship]'), sentence('[file]')])

    expect(recognise('[berths] no room for Ada')?.words).toBe('no room for [ship]')
    expect(recognise('there is no room for')).toBeNull()
    expect(recognise('the tide table is gone')).toBeNull()
    expect(recognise('no room for Eve')?.words).toBe('no room for [ship]')
  })

  it('are never found where none says anything', () => {
    expect(Recogniser.of([])('no room')).toBeNull()
    expect(Recogniser.of([sentence('[file]')])('no room')).toBeNull()
  })
})
