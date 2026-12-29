import { Reader } from '@reflex/reading'
import { PackedSpot } from '@reflex/spots'
import * as v from 'valibot'

const A_DIGEST = 'has to be a script with the SHA-256 of its source map'

/** The packed files of a version, each with what its source map is known by. */
export const readMapList = Reader.ofJson(
  v.record(
    v.pipe(v.string(A_DIGEST), v.check(PackedSpot.isFile, A_DIGEST)),
    v.pipe(v.string(A_DIGEST), v.regex(/^[\da-f]{64}$/, A_DIGEST)),
    'has to be an object',
  ),
  () => false,
)
