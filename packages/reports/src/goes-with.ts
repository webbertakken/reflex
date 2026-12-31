import * as v from 'valibot'

/** What a report goes with: whoever ends that answers its reporter too. */
export type GoesWith = { readonly problem: number } | { readonly report: number }

/** As somebody writes it: `51`, `harbour/51` or `problem 51`, and `reports/12` or `report 12`. */
const REPORT = /^(?:[^/]+\/)*reports?[ /](?<number>[1-9]\d{0,14})$/i
const PROBLEM = /^(?:(?!errors\/|measured\/)[^/]+\/)*(?:problem )?(?<number>[1-9]\d{0,14})$/i

const numberIn = (pattern: RegExp, text: string): number | null => {
  const number = pattern.exec(text)?.groups?.['number']
  return number === undefined ? null : Number(number)
}

const WHICH = 'has to be the number of a problem, or reports/ and the number of a report'

export const GoesWith = {
  read: (text: string): GoesWith | null => {
    const report = numberIn(REPORT, text.trim())
    if (report !== null) return { report }
    const problem = numberIn(PROBLEM, text.trim())
    return problem === null ? null : { problem }
  },

  /** Where it lies within its project. */
  address: (to: GoesWith): string => ('problem' in to ? `${to.problem}` : `reports/${to.report}`),
} as const

/** The same in a message or a form. */
export const goesWith = v.pipe(
  v.string(WHICH),
  v.transform(GoesWith.read),
  v.nonNullable(v.nullable(v.custom<GoesWith>((to) => to !== null)), WHICH),
)
