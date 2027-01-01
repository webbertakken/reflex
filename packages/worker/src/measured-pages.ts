import { MeasuredPage, MeasurementPage, PageText } from '@reflex/handover'
import { PageHtml } from '@reflex/page'
import type { Asked, reaching } from './asked.ts'
import type { InBothWays } from './pages.ts'
import type { WithNotes } from './with-notes.ts'

type Behind = {
  readonly reach: ReturnType<typeof reaching>
  readonly inBothWays: InBothWays
  readonly withNotes: WithNotes
}

type OfProject = (name: string, asked: Asked) => Promise<Response>

/** What is measured in a project, and behind it one measurement by its address. */
const MEASURED = /^measured(?:\/(?<path>[^/]+))?$/

/** An address as it was written, or null when it is none. */
const decoded = (path: string): string | null => {
  try {
    return decodeURIComponent(path)
  } catch {
    return null
  }
}

/** The pages of what the makers measure: docs/specs/015-measurements/measurements.md, "On the pages". */
export const MeasuredPages = {
  of: ({ reach, inBothWays, withNotes }: Behind) => {
    const all: OfProject = (name, asked) =>
      inBothWays(asked, async (_, clock) => {
        const found = await reach(name, asked)?.measured()
        if (!found) return null

        const page = MeasuredPage.of(name, found, clock)
        return {
          text: () => PageText.ofMeasured(page),
          html: (setting) => PageHtml.ofMeasured(page, setting),
        }
      })

    const one =
      (path: string | null): OfProject =>
      (name, asked) =>
        inBothWays(asked, async (_, clock) => {
          const found = path === null ? null : await reach(name, asked)?.measurement(path)
          if (!found) return null

          const page = MeasurementPage.of(name, found, clock)
          const about = { is: 'measurement', path: page.path } as const
          return withNotes({ name, asked, clock }, about, {
            text: () => PageText.ofMeasurement(page),
            html: (setting) => PageHtml.ofMeasurement(page, setting),
          })
        })

    /** Which of them is there, or null when it is none. */
    return (within: string): OfProject | null => {
      const found = MEASURED.exec(within)
      if (found === null) return null
      const path = found.groups?.['path']
      return path === undefined ? all : one(decoded(path))
    }
  },
} as const
