import { ProjectEvent } from '@reflex/counting'
import type { AboutProblem } from '@reflex/ledger'
import type { EventNames } from '@reflex/messages'
import { Count } from './count.ts'
import type { Happenings } from './happenings.ts'
import { inALine } from './in-a-line.ts'
import { PageName } from './page-name.ts'
import { ProblemName } from './problem-name.ts'

/** One visit to a page says nothing of what people come for, so with others beside it only two have a row. */
const TWICE = 2

/** So many pages of a part have a row, and so many parts. */
const MOST = { pages: 4, parts: 8 } as const

/** The problem that hurts most of those on a page, by its number and what went wrong. */
export type Broken = { readonly number: number; readonly says: string }

/** What is broken, by the path of the page on which it came. */
export const Broken = {
  by: (
    /** Those that nobody repaired yet, that which hurts most first. */
    problems: readonly (AboutProblem & {
      readonly number: number
      readonly pages: readonly string[]
    })[],
  ): ReadonlyMap<string, Broken> =>
    new Map(
      problems
        .flatMap(({ number, pages, ...about }) =>
          pages.map((page) => [page, { number, says: ProblemName.what(about) }] as const),
        )
        // Of two on one page the last one written stays.
        .toReversed(),
    ),
} as const

/** A page of a site, by the name that people have for it. */
export type PageSeen = {
  readonly name: string
  /** Where in its part it is, as in `home assistant, devices`, or null right below that. */
  readonly within: string | null
  /** Its address behind that of the page of what happens. */
  readonly at: string
  readonly visits: number
  /** What came on it and is not repaired yet, or null. */
  readonly broken: Broken | null
}

/** A part of a site, with its pages. A visit to one of those is the same visit, and stands within it. */
export type PartSeen = PageSeen & {
  /** The most visited first, or none where the part is a page by itself. */
  readonly pages: readonly PageSeen[]
  /** As in `6 other pages`, or null when these are all. */
  readonly more: string | null
}

export type CameFor = {
  /** The most visited in a line, as in `Tools 44, Home 34, Blog 18 and 3 more.` */
  readonly says: string
  /** As in `since 27 December`. */
  readonly within: string
  /** The most visited first. */
  readonly parts: readonly PartSeen[]
  readonly more: string | null
  /** Why the pages of a part come to more than the part, or null where they do not. */
  readonly several: string | null
}

type Seen = PageSeen & { readonly path: string }

const told = ({ path: _path, ...page }: Seen): PageSeen => page

const byVisits = (one: PageSeen, other: PageSeen): number => other.visits - one.visits

/** The most visited ones, and any that is broken: where to look is the first thing to know of a part. */
const shownOf = (pages: readonly Seen[]): readonly Seen[] => {
  const often = pages.filter(({ visits }) => visits >= TWICE).slice(0, MOST.pages)
  const broken = pages
    .filter((page) => page.broken !== null && !often.includes(page))
    .slice(0, MOST.pages)
  return [...often.slice(0, MOST.pages - broken.length), ...broken]
}

const partOf = (path: string): string => path.split('/').find(Boolean) ?? ''

const others = (count: number, what: string): string | null =>
  count > 0 ? Count.of(count, `other ${what}`) : null

/** What people came for: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const CameFor = {
  /** Null where no page was visited in these days. */
  of: (
    there: Happenings,
    names: EventNames,
    /** What is not repaired yet, by the path of the page on which it came. */
    broken: ReadonlyMap<string, Broken> = new Map(),
  ): CameFor | null => {
    const nameOf = PageName.by(names)
    const seen = (kind: 'part' | 'page'): readonly Seen[] =>
      there.bySelf
        .filter(({ event }) => ProjectEvent.visited(event) === kind)
        .map(({ event: [, , path = ''], at, course }) => ({
          name: nameOf(kind, path),
          path,
          within: PageName.within(path),
          at,
          visits: there.counted(course).now,
          broken: (kind === 'page' && broken.get(path)) || null,
        }))
        .filter(({ visits }) => visits > 0)
        .toSorted(byVisits)

    const pagesOf = Map.groupBy(seen('page'), ({ path }) => partOf(path))
    const isMoreThan = ({ path, visits }: Seen): boolean =>
      (pagesOf.get(partOf(path)) ?? []).reduce((sum, page) => sum + page.visits, 0) > visits
    const parts = seen('part').map((part): PartSeen => {
      const its = pagesOf.get(partOf(part.path)) ?? []
      // One page right at the part, or of which each has a word of its own, says no more than the part.
      const isAlone = its.length < 2 && its.every(({ path }) => PageName.isItself(path))
      const shown = isAlone ? [] : shownOf(its)
      // A page that has no row of its own is told at its part.
      const hidden = its.find((page) => page.broken !== null && !shown.includes(page))
      return {
        ...told(part),
        broken: hidden?.broken ?? null,
        pages: shown.map(told),
        more: isAlone ? null : others(its.length - shown.length, 'page'),
      }
    })
    if (parts.length === 0) return null
    const often = parts.filter(
      ({ visits, broken: its, pages }) =>
        visits >= TWICE || its !== null || pages.some((page) => page.broken !== null),
    )
    const shown = (often.length === 0 ? parts : often).slice(0, MOST.parts)
    return {
      says: inALine(parts.map(({ name, visits }) => `${name} ${Count.inDigits(visits)}`)),
      within: there.within,
      parts: shown,
      more: others(parts.length - shown.length, 'part'),
      several: seen('part').some(isMoreThan)
        ? 'A visit that opened several pages of a part is counted at each of them, and once at the part.'
        : null,
    }
  },
} as const
