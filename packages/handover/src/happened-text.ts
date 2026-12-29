import type { HappenedEventPage } from './happened-event-page.ts'
import type { HappenedGroupPage } from './happened-group-page.ts'
import type { HappenedPage } from './happened-page.ts'
import type { Changed, HappenedHead, HeldAgainst, NamedCount } from './happenings.ts'
import { line, section } from './text-parts.ts'
import { Wording } from './wording.ts'

const { text } = Wording

type Counted = HeldAgainst & { readonly name: string }

const headOf = ({ says, below, until, times }: HappenedHead, together: string): string[] => [
  `# ${text(says)}`,
  '',
  text(below),
  text(until),
  '',
  ...section(together, times.map(countOf)),
]

const andMore = (more: Wording | null): string[] => (more === null ? [] : [`- ${text(more)}`])

const countOf = ({ name, says }: Counted): string => `- ${name}: ${says}`

const namedOf = (one: NamedCount): string[] => [
  `${countOf(one)}${one.verdict === null ? '' : `, ${one.verdict}`}`,
  ...line('event', one.at ?? undefined),
]

const changedOf = ({ verdict, at, says, counts, began }: Changed): string[] => [
  `- ${verdict}: ${text(says)}`,
  ...line('event', at),
  ...line('counted', counts.says),
  `  - ${text(began)}`,
]

const releasesOf = ({ releases }: Pick<HappenedEventPage, 'releases'>): readonly string[] =>
  section(
    'What came out',
    releases.map(({ daysAgo, says }) => `- ${says}: ${daysAgo} days ago`),
  )

/** What happens in a project as an agent reads it: docs/specs/004-interface-design/pages.md. */
export const HappenedText = {
  of: (page: HappenedPage): string => {
    const { changed, fresh, groups, most, wrong, who } = page
    return [
      ...headOf(page, 'All together'),
      ...section('What changed', changed.flatMap(changedOf)),
      ...(fresh === null
        ? []
        : section('What is new', [
            `- ${text(fresh.says)}`,
            ...fresh.events.flatMap(namedOf),
            ...andMore(fresh.more),
          ])),
      ...section(
        'What happens here',
        groups.map((group) =>
          [`${countOf(group)}.`, ...(group.counts === null ? [] : [text(group.counts)])].join(' '),
        ),
      ),
      ...section('What happens most', most.map(countOf)),
      ...section('What goes wrong most', wrong.map(countOf)),
      ...section('Who did it', who.map(countOf)),
    ].join('\n')
  },

  ofEvent: (page: HappenedEventPage): string => {
    const { project, at, changed, swing, ask, beside, who } = page
    return [
      ...headOf(page, 'In each time'),
      ...section('What is known', [
        `- event: ${at}`,
        ...(changed === null ? [] : [`- ${changed.verdict}: ${text(changed.began)}`]),
        ...(swing === null ? [] : [`- ${text(swing)}`]),
        ...(ask === null ? [] : [`- why: ${project}/${ask}`]),
      ]),
      ...section('Who did it', who.map(countOf)),
      ...releasesOf(page),
      ...beside.flatMap(({ group, holds, more: others }) =>
        section(group, [...holds.map(countOf), ...andMore(others)]),
      ),
    ].join('\n')
  },

  ofGroup: (page: HappenedGroupPage): string => {
    const { holds, more, silent } = page
    return [
      ...headOf(page, 'In each time'),
      ...section('What is in it', [
        ...holds.flatMap(namedOf),
        ...andMore(more),
        ...andMore(silent),
      ]),
    ].join('\n')
  },
} as const
