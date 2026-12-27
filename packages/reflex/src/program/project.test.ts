import { describe, expect, it } from 'vitest'
import { fileOfAnswer, projectIn } from './project.ts'

describe('the project that an address is of', () => {
  it.each([
    ['http://localhost:8787/harbour', { name: 'harbour', whole: 'harbour' }],
    ['https://reflex.example/mona/harbour', { name: 'harbour', whole: 'mona/harbour' }],
    ['https://reflex.example/mona/harbour/', { name: 'harbour', whole: 'mona/harbour' }],
    ['https://reflex.example', null],
    ['harbour', null],
    ['', null],
  ])('%s: %s', (address, project) => {
    expect(projectIn(address)).toEqual(project)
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

  it('never leaves that folder, and is another one for each account', () => {
    const place = { env: {}, platform: 'linux', home: '/home/me' }

    expect(fileOfAnswer('mona/harbour', place)).toBe('/home/me/.config/reflex/mona%2Fharbour')
    expect(fileOfAnswer('../harbour', place)).toBe('/home/me/.config/reflex/..%2Fharbour')
  })
})
