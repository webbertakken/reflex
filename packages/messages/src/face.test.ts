import { describe, expect, it } from 'vitest'
import { Face } from './face.ts'

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>'
const PNG = '\u0089PNG\r\n\u001A\n'

const svg = (text: string) => `data:image/svg+xml;base64,${btoa(text)}`
const png = (text: string) => `data:image/png;base64,${btoa(text)}`

const read = (face: object) => Face.read(JSON.stringify(face))

// docs/specs/010-places/face.md, "What it holds"
describe('the face of a project', () => {
  it('is a name, with a picture or without one', () => {
    expect(read({ name: ' Harbour ' })).toEqual({ read: { name: 'Harbour', picture: null } })
    expect(read({ name: 'Harbour', picture: null })).toHaveProperty('read.picture', null)
  })

  it.each([
    svg(SVG),
    svg(`<?xml version="1.0"?>\n<!-- drawn by hand -->\n<!DOCTYPE svg PUBLIC "x">\n${SVG}`),
    png(`${PNG}anything`),
  ])('takes an SVG and a PNG: %s', (picture) => {
    expect(read({ name: 'Harbour', picture })).toEqual({ read: { name: 'Harbour', picture } })
  })

  it.each([
    ['name', {}],
    ['name', { name: '  ' }],
    ['name', { name: 'x'.repeat(41) }],
    ['name', { name: 'Har\nbour' }],
    ['picture', { name: 'Harbour', picture: 'https://example.com/logo.png' }],
    ['picture', { name: 'Harbour', picture: `data:text/html;base64,${btoa(SVG)}` }],
    ['picture', { name: 'Harbour', picture: svg('<html><svg></svg></html>') }],
    ['picture', { name: 'Harbour', picture: png(SVG) }],
    ['picture', { name: 'Harbour', picture: 'data:image/png;base64,A' }],
  ])('is refused by its %s: %j', (field, face) => {
    expect(read(face)).toHaveProperty('refused', expect.stringContaining(`${field} has to be`))
  })

  // Each more would take twice as long if a comment could end at the end of another one.
  it('is refused at once, however many comments its picture begins with', () => {
    expect(read({ name: 'Harbour', picture: svg('<!---->'.repeat(30)) })).toHaveProperty('refused')
    expect(
      read({ name: 'Harbour', picture: svg(`${'<!-- -->'.repeat(900)}${SVG}`) }),
    ).toHaveProperty('read')
  })

  it('has a picture of at most 8 KB', () => {
    expect(read({ name: 'Harbour', picture: svg(SVG.padEnd(8192)) })).toHaveProperty('read')
    expect(read({ name: 'Harbour', picture: svg(SVG.padEnd(8200)) })).toEqual({
      refused: 'picture has to be at most 8 KB',
    })
  })
})
