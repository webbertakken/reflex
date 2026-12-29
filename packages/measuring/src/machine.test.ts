import { describe, expect, it } from 'vitest'
import { Machine, type OnMachine } from './machine.ts'

const on = (speed: number | null, drawn: string): readonly OnMachine[] =>
  drawn.split('').map((one) => ({ isOver: one === 'x', speed }))

// docs/specs/015-measurements/measurements.md, "Its machine"
describe('a machine that explains a budget', () => {
  it('is one of the slower ones, on which it is over more often than chance has it', () => {
    expect(Machine.explains([...on(0.4, 'xxxx.x'), ...on(0.8, '......')])).toEqual({
      slower: { over: 5, of: 6 },
      faster: { over: 0, of: 6 },
    })
  })

  it('is none where chance does it as well', () => {
    expect(Machine.explains([...on(0.4, 'xx.x..'), ...on(0.8, '.x...x')])).toBeNull()
    expect(Machine.explains([...on(0.4, 'xxx'), ...on(0.8, '...')])).toEqual({
      slower: { over: 3, of: 3 },
      faster: { over: 0, of: 3 },
    })
    expect(Machine.explains([...on(0.4, 'xx'), ...on(0.8, '................')])).toBeNull()
  })

  it('is none of the faster ones', () => {
    expect(Machine.explains([...on(0.4, '......'), ...on(0.8, 'xxxxxx')])).toBeNull()
  })

  it('is none where all are as fast, or nobody told how fast they are', () => {
    expect(Machine.explains(on(0.4, 'xxxxxxx......'))).toBeNull()
    expect(Machine.explains(on(null, 'xxxxxxx......'))).toBeNull()
    expect(Machine.explains([])).toBeNull()
  })
})
