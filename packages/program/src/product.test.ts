import { describe, expect, it } from 'vitest'
import { fileOfAnswer, productIn } from './product.ts'

describe('the product that an address is of', () => {
  it.each([
    ['https://reflex.example/harbour', 'harbour'],
    ['https://reflex.example/harbour/', 'harbour'],
    ['https://example.com/reflex/harbour', 'harbour'],
    ['https://reflex.example', null],
    ['harbour', null],
    ['', null],
  ])('%s: %s', (address, product) => {
    expect(productIn(address)).toBe(product)
  })
})

describe('the file that remembers an answer', () => {
  it.each([
    [{}, 'linux', '/home/me/.config/reflex/harbour'],
    [{ XDG_CONFIG_HOME: '/settings' }, 'darwin', '/settings/reflex/harbour'],
    [{ XDG_CONFIG_HOME: '' }, 'linux', '/home/me/.config/reflex/harbour'],
    [
      { APPDATA: 'C:/Users/me/AppData/Roaming' },
      'win32',
      'C:/Users/me/AppData/Roaming/reflex/harbour',
    ],
  ])('lies with %j on %s in %s', (env, platform, file) => {
    expect(fileOfAnswer('harbour', { env, platform, home: '/home/me' })).toBe(file)
  })

  it('never leaves that folder', () => {
    const place = { env: {}, platform: 'linux', home: '/home/me' }

    expect(fileOfAnswer('../harbour', place)).toBe('/home/me/.config/reflex/..%2Fharbour')
  })
})
