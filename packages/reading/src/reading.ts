import * as v from 'valibot'

/** What was read, or why it is refused: which field is wrong, and what it has to be. */
export type Reading<T> = { readonly read: T } | { readonly refused: string }

const parsed = (text: string): { readonly json: unknown } | null => {
  try {
    return { json: JSON.parse(text) }
  } catch {
    return null
  }
}

/**
 * Reads by a schema whose every part says itself what it has to be. A refusal says that, and where.
 * It names a field only when it may, for a stranger can write a sentence as the name of one.
 */
const by =
  <const Schema extends v.GenericSchema>(schema: Schema, mayName: (field: unknown) => boolean) =>
  (sent: unknown): Reading<v.InferOutput<Schema>> => {
    const result = v.safeParse(schema, sent, { abortEarly: true })
    if (result.success) return { read: result.output }

    const [{ type, expected, path = [], message }] = result.issues
    const keys = path.map(({ key }) => key)
    const isUnknown = type === 'strict_object' && expected === 'never'
    const [unknown, where] = isUnknown ? [keys.slice(-1), keys.slice(0, -1)] : [[], keys]

    const named = unknown.filter(mayName).map((field) => `: ${String(field)}`)
    return {
      refused: `${where.filter(mayName).join('.') || 'it'} ${message}${named.join('')}`,
    }
  }

export const Reader = {
  by,

  /** The same, for a text that has to be JSON. */
  ofJson: <const Schema extends v.GenericSchema>(
    schema: Schema,
    mayName: (field: unknown) => boolean,
  ) => {
    const read = by(schema, mayName)

    return (text: string): Reading<v.InferOutput<Schema>> => {
      const sent = parsed(text)
      return sent === null ? { refused: 'it has to be JSON' } : read(sent.json)
    }
  },
} as const
