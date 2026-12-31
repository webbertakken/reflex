import type { Reading } from '@reflex/reading'
import * as v from 'valibot'

const MOST_BYTES = 1024 * 1024

const NEEDS = 'has to be a PNG, a JPEG or a WebP of at most 1 MB, as data:image/…;base64,…'

/** Whether these letters stand there, one byte each. */
const isAt = (bytes: Uint8Array, at: number, letters: string): boolean =>
  String.fromCharCode(...bytes.subarray(at, at + letters.length)) === letters

/** What a picture is, by the bytes that each of its kind begins with. */
const TYPES = [
  ['image/png', (bytes) => isAt(bytes, 0, '\u{89}PNG\r\n\u{1a}\n')],
  ['image/jpeg', (bytes) => isAt(bytes, 0, '\u{ff}\u{d8}\u{ff}')],
  ['image/webp', (bytes) => isAt(bytes, 0, 'RIFF') && isAt(bytes, 8, 'WEBP')],
] as const satisfies readonly (readonly [string, (bytes: Uint8Array) => boolean])[]

export type PictureType = (typeof TYPES)[number][0]

/** A picture that somebody sent, which is what its bytes say and nothing else. */
export type Picture = { readonly type: PictureType; readonly bytes: Uint8Array }

const DATA = /^data:image\/[a-z]{1,10};base64,/

const bytesIn = (base64: string): Uint8Array | null => {
  try {
    return Uint8Array.fromBase64(base64)
  } catch {
    return null
  }
}

export const Picture = {
  needs: NEEDS,

  /** How long the address of the largest one is. */
  mostCharacters: 'data:image/jpeg;base64,'.length + Math.ceil(MOST_BYTES / 3) * 4,

  /** Reads one from an address of its own, `data:image/…`. */
  read: (data: string): Reading<Picture> => {
    const [begins] = DATA.exec(data) ?? []
    if (begins === undefined || data.length > Picture.mostCharacters) return { refused: NEEDS }

    const bytes = bytesIn(data.slice(begins.length))
    const type = bytes && TYPES.find(([, is]) => is(bytes))?.[0]
    if (!bytes || !type || bytes.length > MOST_BYTES) return { refused: NEEDS }
    return { read: { type, bytes } }
  },
} as const

/** One that stands in what somebody sent. */
export const sentPicture = v.pipe(
  v.string(NEEDS),
  v.rawTransform(({ dataset, addIssue, NEVER }) => {
    const reading = Picture.read(dataset.value)
    if ('read' in reading) return reading.read
    addIssue({ message: reading.refused })
    return NEVER
  }),
)
