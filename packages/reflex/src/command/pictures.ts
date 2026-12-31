/** What a picture is that people report with, by how its file ends. Reflex itself looks at its bytes. */
const TYPES = [
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
] as const

const typeOf = (file: string): string | undefined =>
  TYPES.find(([ending]) => file.toLowerCase().endsWith(ending))?.[1]

export type Files = {
  /** All of a file, in base64. */
  readonly bytesIn: (file: string) => Promise<string>
  /** Writes these bytes to a file, in the place of what is there. */
  readonly write: (file: string, bytes: Uint8Array) => Promise<void>
}

/** The pictures of reports, between Reflex and the files of an agent. */
export const Pictures = {
  /** What stands in a file, in an address of its own, or why it cannot be shown to anybody. */
  read: async (
    file: string,
    { bytesIn }: Files,
  ): Promise<{ readonly data: string } | { readonly wrong: string }> => {
    const type = typeOf(file)
    if (type === undefined) return { wrong: `${file} has to end in .png, .jpg or .webp.` }
    try {
      return { data: `data:${type};base64,${await bytesIn(file)}` }
    } catch (error) {
      return { wrong: `${file} cannot be read: ${String(error)}` }
    }
  },

  /** Puts what Reflex answered into a file, which gets the ending of its kind when it has none. */
  keep: async (
    into: string,
    answer: Response,
    { write }: Files,
  ): Promise<{ readonly said: string } | { readonly wrong: string }> => {
    const [ending = ''] =
      TYPES.find(([, type]) => type === answer.headers.get('content-type')) ?? []
    const file = typeOf(into) === undefined ? `${into}${ending}` : into
    try {
      await write(file, new Uint8Array(await answer.arrayBuffer()))
      return { said: `The picture is in ${file}.` }
    } catch (error) {
      return { wrong: `${file} cannot be written: ${String(error)}` }
    }
  },
} as const
