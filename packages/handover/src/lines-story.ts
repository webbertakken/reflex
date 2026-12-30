import type { LinesCounted, LineSeen, LogLineShown, StillWrites } from '@reflex/ledger'
import { Clock } from './clock.ts'
import { faultSeen, lineSeen } from './fault-story.ts'
import { LinePage } from './line-page.ts'
import type { PageAt } from './lines-among.ts'
import { LinesTime, type AroundLookedAt } from './lines-asked.ts'
import type { StillAt } from './lines-now.ts'
import { LinesPage, type LinesLookedFor } from './lines-page.ts'

// Lines as their pages show them, for the tests of the pages and of their texts.

export const now = Date.parse('2026-12-26T10:00:00Z')

const nothing: LinesLookedFor = {
  within: null,
  since: null,
  until: null,
  levels: [],
  from: [],
  notFrom: [],
  words: null,
  fields: [],
  olderThan: null,
  newerThan: null,
  most: 200,
}

const none = { debug: 0, info: 0, warn: 0, error: 0 }

export const linesCounted: LinesCounted = {
  strip: Array.from({ length: 96 }, () => none),
  levels: { ...none, error: 4 },
  sources: [{ name: 'harbour-api', isLasting: false, came: 4 }],
  notKept: [],
  open: 1,
  lastLine: now,
  oldestDay: null,
}

export type LinesOf = {
  readonly asked?: Partial<LinesLookedFor>
  readonly query?: string
  readonly counted?: Partial<LinesCounted>
  readonly olderThan?: number | null
  readonly project?: string | null
  readonly pages?: readonly PageAt[]
  readonly still?: Partial<StillWrites>
  /** The same of more projects than one. */
  readonly stills?: readonly StillAt[]
}

const clock = Clock.at(now, 'UTC')

export const linesPageOf = (
  lines: readonly LogLineShown[],
  {
    asked = {},
    query = '',
    counted = {},
    olderThan = null,
    project = 'harbour',
    pages,
    still = {},
    stills,
  }: LinesOf = {},
): LinesPage => {
  const all = { ...nothing, ...asked }
  return LinesPage.of(
    {
      project,
      projects: [{ name: 'harbour', open: 1 }],
      list: 'logs',
      asked: all,
      time: LinesTime.of(all, now),
      query: [...new URLSearchParams(query)],
      clock,
    },
    {
      counted: [{ project: 'harbour', counted: { ...linesCounted, ...counted } }],
      pages: pages ?? [{ project: 'harbour', page: { lines, olderThan } }],
      still: stills ?? [{ project: 'harbour', still: { longest: null, lasting: [], ...still } }],
    },
  )
}

export const linePageOf = (
  seen: Partial<LineSeen> = {},
  query = '',
  looked: Partial<AroundLookedAt> = {},
): LinePage =>
  LinePage.of(
    { project: 'harbour', query: [...new URLSearchParams(query)], clock },
    {
      line: lineSeen,
      fault: null,
      around: { number: 500, lines: [lineSeen] },
      code: faultSeen.code,
      ...seen,
    },
    { around: 'same', earlier: 10, later: 10, query: [], ...looked },
  )
