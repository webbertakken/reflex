import type { Noted } from '@reflex/strangers'
import { describe, expect, it } from 'vitest'
import { streamOf } from './stream-of.ts'

const broken = function* () {
  yield '{'
  throw new Error('no such table')
}

const nobody = (noted: Noted) => expect(noted).toBeNull()

describe('a text that goes out in pieces', () => {
  it('is whole at the other end, each piece made once it is asked for', async () => {
    const made: string[] = []
    const pieces = function* () {
      for (const piece of ['{', '"é"', '}']) {
        made.push(piece)
        yield piece
      }
    }
    const reader = streamOf(pieces(), nobody).getReader()

    expect(new TextDecoder().decode((await reader.read()).value)).toBe('{')
    expect(made.length).toBeLessThan(3)
    reader.releaseLock()
    expect(await new Response(streamOf(pieces(), nobody)).text()).toBe('{"é"}')
  })

  it('ends as well for whoever reads into bytes of their own', async () => {
    const reader = streamOf(['a'].values(), nobody).getReader({ mode: 'byob' })

    expect((await reader.read(new Uint8Array(8))).value).toEqual(new Uint8Array([97]))
    expect((await reader.read(new Uint8Array(8))).done).toBe(true)
  })

  it('breaks off where a piece cannot be made, and that is written down', async () => {
    const logged: Noted[] = []
    const text = new Response(streamOf(broken(), (noted) => logged.push(noted))).text()

    await expect(text).rejects.toThrow('no such table')
    expect(logged).toMatchObject([{ level: 'error', what: 'a text broke off halfway' }])
    expect(logged[0]?.why).toContain('no such table')
  })
})
