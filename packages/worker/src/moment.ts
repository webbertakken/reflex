import * as v from 'valibot'

const NEEDS = 'has to be a moment, such as 2026-12-26T10:00Z'

/** A moment as somebody writes it in an address, in milliseconds. */
export const moment = v.pipe(v.string(), v.transform(Date.parse), v.number(NEEDS))
