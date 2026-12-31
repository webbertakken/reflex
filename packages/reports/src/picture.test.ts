import { describe, expect, it } from 'vitest'
import { Picture } from './picture.ts'

const inBase64 = (...bytes: readonly number[]): string => new Uint8Array(bytes).toBase64()
const ofText = (text: string): string => btoa(text)

const PNG = inBase64(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2)
const JPEG = inBase64(0xff, 0xd8, 0xff, 0xe0, 1, 2)
const WEBP = ofText('RIFF1234WEBPVP8 ')

const withBytes = (size: number): string => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff])
  return `data:image/jpeg;base64,${bytes.toBase64()}`
}

describe('a picture', () => {
  it.each([
    ['image/png', PNG],
    ['image/jpeg', JPEG],
    ['image/webp', WEBP],
  ])('is %s by its first bytes', (type, base64) => {
    const reading = Picture.read(`data:${type};base64,${base64}`)

    expect(reading).toEqual({ read: { type, bytes: Uint8Array.fromBase64(base64) } })
  })

  it('is what its bytes say, and not what its sender says', () => {
    expect(Picture.read(`data:image/png;base64,${JPEG}`)).toMatchObject({
      read: { type: 'image/jpeg' },
    })
  })

  it.each([
    ['no picture', `data:image/png;base64,${ofText('<svg onload="alert(1)"/>')}`],
    ['a sound in the same wrapping', `data:image/webp;base64,${ofText('RIFF1234WAVEfmt ')}`],
    ['no base64', 'data:image/png;base64,***'],
    ['an address elsewhere', 'https://example.com/picture.png'],
    ['nothing', ''],
  ])('is refused when it is %s', (_, data) => {
    expect(Picture.read(data)).toEqual({ refused: Picture.needs })
  })

  it('has at most 1 MB', () => {
    expect(Picture.read(withBytes(1024 * 1024))).toHaveProperty('read')
    expect(Picture.read(withBytes(1024 * 1024 + 1))).toEqual({ refused: Picture.needs })
  })
})
