import { describe, expect, it } from 'vitest'
import { FramedBy } from './framed-by.ts'

// docs/specs/004-interface-design/embedded.md, "Who may frame it"
describe('who may frame a page', () => {
  it.each([undefined, '', '  '])('is nobody when none is named: %j', (told) => {
    expect(FramedBy.read(told)).toEqual({ origins: [], wrong: [] })
  })

  it('is each origin that is named', () => {
    const told =
      ' https://desk.example  http://localhost:3000\nhttps://192.0.2.7:8443 http://[::1]:80'

    expect(FramedBy.read(told)).toEqual({
      origins: ['https://desk.example', 'http://localhost:3000', 'https://192.0.2.7:8443'],
      wrong: ['http://[::1]:80'],
    })
  })

  it.each([
    ['*'],
    ['https:'],
    ['https://*'],
    ['https://*.desk.example'],
    ['http://localhost:*'],
    ['desk.example'],
    ["'self'"],
    ['https://desk.example/'],
    ['https://desk.example/panel'],
    ['https://somebody@desk.example'],
    ['https://Desk.example'],
    ['https://desk.example:443'],
    ['https://desk.example;script-src'],
    ['https://999.1.1.1'],
    ['http://desk.example'],
    ['http://localhost.desk.example'],
    ['null'],
    ['data:text/html,x'],
    ['file:///home'],
  ])('is not %s, which is no whole origin, or open to whoever listens', (told) => {
    expect(FramedBy.read(`${told} https://desk.example`)).toEqual({
      origins: ['https://desk.example'],
      wrong: [told],
    })
  })
})
