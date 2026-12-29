import { describe, expect, it } from 'vitest'
import { LinesSetting } from './lines-setting.ts'

const DAY = 86_400_000
const GIGABYTE = 1024 ** 3

describe('how long lines are kept', () => {
  it('is 30 days in 50 GB, unless something else is told', () => {
    const usual = { keptFor: 30 * DAY, mostBytes: 50 * GIGABYTE, wrong: [] }

    expect(LinesSetting.read({})).toEqual(usual)
    expect(LinesSetting.read({ REFLEX_LINES_DAYS: '', REFLEX_LINES_GB: '' })).toEqual(usual)
    expect(LinesSetting.read({ REFLEX_LINES_DAYS: null, REFLEX_LINES_GB: null })).toEqual(usual)
    expect(LinesSetting.read({ REFLEX_LINES_DAYS: '60', REFLEX_LINES_GB: '200' })).toEqual({
      keptFor: 60 * DAY,
      mostBytes: 200 * GIGABYTE,
      wrong: [],
    })
  })

  it.each(['0', '366', '-1', '1.5', 'long'])('is as usual for %j, and says so', (days) => {
    expect(LinesSetting.read({ REFLEX_LINES_DAYS: days, REFLEX_LINES_GB: 'much' })).toEqual({
      keptFor: 30 * DAY,
      mostBytes: 50 * GIGABYTE,
      wrong: ['REFLEX_LINES_DAYS', 'REFLEX_LINES_GB'],
    })
  })
})
