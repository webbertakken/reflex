import { describe, expect, it } from 'vitest'
import { Address } from './address.ts'

const longest = 'a'.repeat(40)

// docs/specs/014-accounts/accounts.md, "Where it is"
describe('an address', () => {
  it.each([
    ['/mona', { account: 'mona', project: null, within: null }],
    ['/mona/harbour', { account: 'mona', project: 'harbour', within: null }],
    ['/mona/harbour/51/errors', { account: 'mona', project: 'harbour', within: '51/errors' }],
    [`/4-${'a'.repeat(38)}/${longest}`, { account: `4-${'a'.repeat(38)}`, project: longest }],
  ])('names the account first where a Reflex is hosted: %s', (path, names) => {
    expect(Address.read(path, false)).toMatchObject(names)
  })

  it.each([
    ['/harbour', { account: '', project: 'harbour', within: null }],
    ['/harbour/51/errors', { account: '', project: 'harbour', within: '51/errors' }],
  ])('names no account at home: %s', (path, names) => {
    expect(Address.read(path, true)).toEqual(names)
  })

  it.each([
    '/',
    '/queue',
    '/queue/harbour',
    '/Mona',
    '/-mona',
    '/mona/',
    '/mona/Harbour',
    '/mona/51',
    `/mona/${longest}a`,
    `/${longest}a/harbour`,
    '/_/page.js',
    '/.env',
    '/mona%2Fharbour',
  ])('of nothing is %s', (path) => {
    expect(Address.read(path, false)).toBeNull()
  })

  it('is what every page and text calls a project by', () => {
    const projects = [{ name: 'harbour', object: 'object-1', since: 1 }]

    const most = { projects: 20, messages: 7 }
    const its = { object: 'object-1', since: 1, most: 7 }
    expect(Address.reached([{ name: 'mona', formerly: [], projects, most }])).toEqual([
      { name: 'mona/harbour', ...its },
    ])
    expect(Address.reached([{ name: '', formerly: [], projects, most }])).toEqual([
      { name: 'harbour', ...its },
    ])
  })
})
