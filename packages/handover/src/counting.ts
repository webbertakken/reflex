import type { Course } from '@reflex/counting'
import { HeldAgainst } from './held-against.ts'
import type { DaysOfPage, Stretch } from './stretch.ts'

/** How often something came in one of the spans that a page can be about. */
export type InSpan = HeldAgainst & { readonly span: DaysOfPage; readonly name: string }

/** How often something came in the time that a page is about, by the hours that are known of it. */
export type Counting = {
  readonly stretch: Stretch
  readonly counted: (course: Course, days?: DaysOfPage) => HeldAgainst
  readonly times: (course: Course) => readonly InSpan[]
}

export const Counting = {
  by: (stretch: Stretch, spans: readonly (readonly [DaysOfPage, string])[]): Counting => {
    const counted = (course: Course, days = stretch.span): HeldAgainst => {
      const many = stretch.alone(course, days)
      if (stretch.isEarly(days)) return HeldAgainst.alone(many)
      const compared = stretch.compared(course, days)
      // A kind that nobody tells any more did not come "none", for it has another word by now.
      if (compared.isNew && (many > 0 || course.kindOf !== undefined)) {
        const partly = days === 1 && many > 0 ? stretch.whyUnknown(course) : null
        return { ...HeldAgainst.alone(many), partly }
      }
      const partly = days === 1 ? stretch.partly(course) : null
      return partly === null
        ? HeldAgainst.whole(compared)
        : HeldAgainst.inPart(many, compared, partly)
    }
    return {
      stretch,
      counted,
      times: (course) =>
        spans.map(([days, name]) => ({ span: days, name, ...counted(course, days) })),
    }
  },
} as const
