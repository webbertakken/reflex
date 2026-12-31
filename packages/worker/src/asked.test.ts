import { describe, expect, it } from 'vitest'
import { accountsOf, reachedBy, reaching } from './asked.ts'

const harbour = { name: 'harbour', object: 'object-1', since: 1 }
const most = { projects: 20, messages: 7 }
const mona = { name: 'mona', formerly: [], projects: [harbour], most }
const url = new URL('https://reflex.example/mona/harbour')
const request = new Request(url)

describe('what somebody may reach', () => {
  it('is nothing for a stranger, and no project is ever asked for one', () => {
    const asked = { request, url, maker: null, site: null }
    const reach = reaching((object) => {
      throw new Error(`${object} was asked`)
    })

    expect(reachedBy(asked)).toEqual([])
    expect(accountsOf(asked)).toEqual([])
    expect(reach('mona/harbour', asked)).toBeNull()
  })

  it('is what stands in their accounts, by its whole name', () => {
    const asked = { request, url, maker: { by: 'key', accounts: [mona] }, site: null } as const

    expect(accountsOf(asked)).toEqual(['mona'])
    expect(reachedBy(asked)).toEqual([
      { name: 'mona/harbour', object: 'object-1', since: 1, most: 7 },
    ])
  })
})
