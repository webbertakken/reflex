import { describe, expect, it } from 'vitest'
import { HandOver } from './hand-over.ts'

const of = (execPath: string, isBun = false, pid = 4711, ppid = 4700) =>
  HandOver.of({ execPath, isBun, pid, ppid })

describe('the last message of a program', () => {
  it.each([
    ['/usr/bin/node', false],
    [String.raw`C:\Program Files\nodejs\node.exe`, false],
    ['/home/somebody/.bun/bin/bun', true],
  ])('is sent by %s', (path, isBun) => {
    expect(of(path, isBun)).toMatchObject({ env: {}, waits: null })
  })

  it('is sent by the Bun in a tool that Bun packed', () => {
    expect(of('/usr/local/bin/harbour', true)?.env).toEqual({ BUN_BE_BUN: '1' })
  })

  it('is not handed to a tool that Node was packed into, for that would start itself', () => {
    expect(of('/usr/local/bin/harbour')).toBeNull()
    expect(of('/opt/node/bin/harbour')).toBeNull()
    expect(of('/usr/local/bin/node-harbour')).toBeNull()
  })

  it('is waited for by the first process of a container, and by one that this started', () => {
    expect(of('/usr/bin/node', false, 1, 0)?.waits).toBe(2000)
    expect(of('/usr/bin/node', false, 7, 1)?.waits).toBe(2000)
  })
})
