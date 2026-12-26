import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { Reader } from './reading.ts'
import { fields, listOf, shortText, wholeNumber } from './shapes.ts'

const boat = fields({
  name: shortText,
  crew: v.optional(listOf(fields({ age: wholeNumber(16, 99, 'has to be 16 to 99') }), 2), []),
})

const read = Reader.ofJson(boat, () => true)
const readFromStrangers = Reader.ofJson(boat, (field) => field !== 'theirs')

describe('what comes from outside', () => {
  it('is read by its schema, with what it left out', () => {
    expect(read('{"name":"Ada"}')).toEqual({ read: { name: 'Ada', crew: [] } })
  })

  it.each([
    ['{', 'it has to be JSON'],
    ['7', 'it has to be an object'],
    ['{}', 'name has to be there'],
    ['{"name":""}', 'name has to be 1 to 200 characters'],
    ['{"name":"Ada","crew":7}', 'crew has to be a list'],
    ['{"name":"Ada","crew":[{"age":20},{"age":7}]}', 'crew.1.age has to be 16 to 99'],
    ['{"name":"Ada","crew":[{"age":20},{"age":20},{"age":20}]}', 'crew has to be at most 2'],
    ['{"name":"Ada","mast":1}', 'it has an unknown field: mast'],
    ['{"name":"Ada","crew":[{"age":20,"hat":1}]}', 'crew.0 has an unknown field: hat'],
  ])('is refused as %s, with where and why', (text, refused) => {
    expect(read(text)).toEqual({ refused })
  })

  it('has no name of a stranger in its refusal', () => {
    expect(readFromStrangers('{"name":"Ada","theirs":1}')).toEqual({
      refused: 'it has an unknown field',
    })
    expect(readFromStrangers('{"name":"Ada","crew":[{"age":20,"theirs":1}]}')).toEqual({
      refused: 'crew.0 has an unknown field',
    })
  })

  it('can be something else than JSON', () => {
    expect(Reader.by(boat, () => true)({ name: 'Ada' })).toEqual({
      read: { name: 'Ada', crew: [] },
    })
  })
})
