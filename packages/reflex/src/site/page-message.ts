import { fields, Reader } from '@reflex/reading'
import * as v from 'valibot'

const page = {
  version: v.unknown(),
  by: v.unknown(),
  runs: v.exactOptional(v.unknown()),
  events: v.exactOptional(v.unknown()),
  errors: v.exactOptional(v.unknown()),
  visitor: v.exactOptional(v.literal(true, 'has to be true, or not there')),
}

/**
 * What a page tells the small address of its site: docs/specs/009-sending/site.md. Whether its words
 * are in the vocabulary is for Reflex to say.
 */
export const PageMessage = {
  read: Reader.ofJson(fields(page), (field) => Object.hasOwn(page, String(field))),
} as const
