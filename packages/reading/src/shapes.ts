import * as v from 'valibot'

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

const CLAUSE =
  'has to go on after "Somebody", as in "could not open a room": 2 to 120 characters, with no full stop'

/** What somebody could not do, which begins with a small letter and goes on in a sentence. */
export const clause = v.pipe(v.string(CLAUSE), v.regex(/^\p{Ll}[^\n]{0,118}[^\s.!?]$/u, CLAUSE))

export const wholeNumber = (from: number, to: number, needs: string) =>
  v.pipe(v.number(needs), v.integer(needs), v.minValue(from, needs), v.maxValue(to, needs))
