import * as v from 'valibot'

/** What was read, or why it is refused: which field is wrong, and what it has to be. */
export type Reading<T> = { readonly read: T } | { readonly refused: string }

const DIGITS = new Intl.NumberFormat('en-GB')

/** An object with these fields and no other. */
export const fields = <const Entries extends v.ObjectEntries>(entries: Entries) =>
  v.strictObject(entries, ({ expected }) => {
    if (expected === 'Object') return 'has to be an object'
    return expected === 'never' ? 'has an unknown field' : 'has to be there'
  })

export const listOf = <const Item extends v.GenericSchema>(item: Item, most: number) =>
  v.pipe(
    v.array(item, 'has to be a list'),
    v.maxLength(most, `has to be at most ${DIGITS.format(most)}`),
  )

const SHORT = 'has to be 1 to 200 characters'

export const shortText = v.pipe(v.string(SHORT), v.minLength(1, SHORT), v.maxLength(200, SHORT))

export const wholeNumber = (from: number, to: number, needs: string) =>
  v.pipe(v.number(needs), v.integer(needs), v.minValue(from, needs), v.maxValue(to, needs))

const parsed = (text: string): { readonly json: unknown } | null => {
  try {
    return { json: JSON.parse(text) }
  } catch {
    return null
  }
}

/**
 * Reads JSON by a schema whose every part says itself what it has to be. A refusal says that, and
 * where; it names a field only when it may, for a stranger can write a sentence as the name of one.
 */
export const reader =
  <const Schema extends v.GenericSchema>(schema: Schema, mayName: (field: unknown) => boolean) =>
  (text: string): Reading<v.InferOutput<Schema>> => {
    const sent = parsed(text)
    if (sent === null) return { refused: 'it has to be JSON' }

    const result = v.safeParse(schema, sent.json, { abortEarly: true })
    if (result.success) return { read: result.output }

    const [{ path = [], message }] = result.issues
    const where = path.map(({ key }) => key).filter(mayName)
    return { refused: `${where.join('.') || 'it'} ${message}` }
  }
