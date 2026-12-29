import type { AccountPage } from './account-page.ts'
import type { Choice } from './choice.ts'
import type { EndedAccount } from './ended-account.ts'
import type { FactPage } from './fact-page.ts'
import type { FindPage } from './find-page.ts'
import type { FirstPage } from './first-page.ts'
import { HappenedText } from './happened-text.ts'
import { InHand, type Said } from './in-hand.ts'
import type { MeasuredPage } from './measured-page.ts'
import { MeasuredText } from './measured-text.ts'
import type { MeasurementPage } from './measurement-page.ts'
import type { Part } from './parts.ts'
import type { ProblemPage } from './problem-page.ts'
import type { Head, ProjectPage } from './project-page.ts'
import type { QueuePage } from './queue-page.ts'
import type { Done } from './story.ts'
import { line, measuredIn, section } from './text-parts.ts'
import type { Thing } from './thing.ts'
import type { Usage } from './usage.ts'
import { Wording } from './wording.ts'

const { text } = Wording

const words = (wording: Wording | undefined): string | undefined => wording && text(wording)

const quote = (said: Said | undefined): string | undefined =>
  said && `"${said.words}" by ${said.by}, ${said.at}`

const choicesIn = (choices: readonly Choice[] | undefined): string | undefined =>
  choices?.map(({ name }) => name).join(' | ')

const thingIn = ({ project, number, fact, mark, says, ...thing }: Thing): string[] => {
  const within = fact ?? number
  const name = within === undefined ? project : `${project}/${within}`

  return [
    `- ${mark === 'needs a person' ? name : `${name}, ${mark}`}: ${text(says)}`,
    ...line('about', words(thing.about)),
    ...line('stands', words(thing.stands)),
    ...line('agent', thing.agent),
    ...line('words', thing.words),
    ...line('kind', thing.kind),
    ...line('counted', words(thing.counted)),
    ...line('lately', words(thing.chart?.says)),
    ...line('its last rounds', thing.line?.says),
    ...line('said', quote(thing.said)),
    ...line('without you', words(thing.withoutYou)),
    ...line('choices', choicesIn(thing.choices)),
  ]
}

/** The commands that give what had no room. */
const whereMoreIs = (more: Wording): string[] =>
  more.flatMap((part) => (part.is === 'project' ? line('more', `reflex show ${part.text}`) : []))

const partIn = ({ name, things, more }: Part): string[] => [
  `## ${name}`,
  '',
  ...things.flatMap(thingIn),
  ...(more === null ? [] : [`- ${text(more)}`, ...whereMoreIs(more)]),
  '',
]

/** A time has its name behind it as an address has it, for whoever asks after a fact of it. */
const headIn = ({ name, at }: Head): string => (at === undefined ? name : `${name}, ${at}`)

const storyIn = (done: readonly Done[]): readonly string[] =>
  section(
    'What was done',
    done.flatMap(({ at, says, said }) => [
      `- ${at}: ${text(says)}`,
      ...line('said', said && `"${InHand.onOneLine(said)}"`),
    ]),
  )

/** Each project as a row, with what it measured where any of them does. */
const rowsOf = (
  heads: readonly string[],
  usage: readonly Usage[],
  cellsOf: (one: Usage) => readonly string[],
): readonly string[] => {
  const isMeasured = usage.some(({ measured }) => measured !== null)
  const rowOf = (cells: readonly string[], last: string): string =>
    `| ${[...cells, ...(isMeasured ? [last] : [])].join(' | ')} |`
  return [
    rowOf(heads, 'Measured'),
    rowOf(
      heads.map(() => '---'),
      '---',
    ),
    ...usage.map((one) => rowOf(cellsOf(one), one.measured ?? 'nothing')),
  ]
}

/** The first page as an agent reads it, in Markdown: docs/specs/004-interface-design/parts.md. */
export const PageText = {
  of: ({
    headline,
    below,
    since,
    silent,
    nearing,
    parts,
    month,
    usage,
    early,
  }: FirstPage): string =>
    [
      `# ${text(headline)}`,
      '',
      text(below),
      text(since),
      ...[...silent, ...nearing].map(text),
      '',
      ...parts.flatMap(partIn),
      ...(early === null
        ? [
            `## Who used it in ${month}`,
            '',
            ...rowsOf(
              ['Project', 'Used by', 'Came back', 'Three months in a row'],
              usage,
              ({ project, by, cameBack, threeMonths }) => [
                project,
                ...[by, cameBack, threeMonths].map(text),
              ],
            ),
          ]
        : [
            '## Who uses it',
            '',
            text(early),
            '',
            ...rowsOf(['Project', 'Last message'], usage, ({ project, last }) => [
              project,
              last ?? 'none yet',
            ]),
          ]),
      '',
    ].join('\n'),

  /** An account, for an agent that has the key of its makers. */
  ofAccount: ({ says, below, projects, most, begins, ...page }: AccountPage): string =>
    [
      `# ${text(says)}`,
      '',
      text(below),
      '',
      ...projects.map(({ project, says: last, follows }) =>
        [`- ${project}: ${text(last)}`, ...(follows === null ? [] : [text(follows)])].join(' '),
      ),
      ...(projects.length === 0
        ? []
        : [
            '',
            text(most),
            `All that is kept of a project is at /${page.account}/<name>/kept.json.`,
            '',
          ]),
      '## To begin a project',
      '',
      begins,
      '',
      '## Keys',
      '',
      ...page.keys.map(({ name, is, says: stands, older }) =>
        [`- ${name}: ${text(stands)}`, ...(older === null ? [] : [text(older)]), is].join(' '),
      ),
      '',
      '## People',
      '',
      ...[...page.people, ...page.expected].map(
        ({ name, says: since }) => `- ${name}: ${text(since)}`,
      ),
      '',
      '## Who listens',
      '',
      [page.listener.address ?? 'Nobody', text(page.listener.says)].join(': '),
      '',
      '## To set up agents',
      '',
      page.setsUpAgents,
      '',
      ...(page.ended.length === 0 ? [] : ['## Ended', '']),
      ...page.ended.map(({ project, says: gone }) => `- ${project}: ${text(gone)}`),
      ...(page.ended.length === 0 ? [] : ['']),
    ].join('\n'),

  /** An account that somebody ended. */
  ofEnded: ({ says, below }: EndedAccount): string => `# ${text(says)}\n\n${text(below)}\n`,

  /** What was found, each by the address that tells more of it. */
  ofFound: ({ says, projects, problems, events, measurements, more, silent }: FindPage): string =>
    [
      `# ${text(says)}`,
      '',
      ...projects.map(({ project, says: last }) => `- ${project}: ${text(last)}`),
      ...problems.flatMap(({ project, number, mark, says: its, stands }) =>
        thingIn({ project, number: Number(number), mark, says: its, ...(stands && { stands }) }),
      ),
      ...[...events, ...measurements].map(
        ({ at, name, says: its }) => `- ${at}: ${name}. ${text(its)}`,
      ),
      ...(more === null ? [] : [`- ${text(more)}`]),
      ...silent.map((says_) => `- ${text(says_)}`),
      '',
    ].join('\n'),

  /** What can be taken, and what others have. */
  ofQueue: ({ says, free, inHand, silent }: QueuePage): string =>
    [
      `# ${text(says)}`,
      '',
      ...silent.flatMap((one) => [text(one), '']),
      ...(free.tasks.length > 0
        ? ['Take one with: reflex take <its address> --as <a name of your own>', '']
        : []),
      ...[
        { name: 'To take', ...free },
        { name: 'In hand', ...inHand },
      ].flatMap(({ name, tasks, more }) =>
        section(name, [...tasks.flatMap(thingIn), ...(more === null ? [] : [`- ${text(more)}`])]),
      ),
    ].join('\n'),

  /** Who used a project, as an agent reads it. */
  ofProject: ({
    project,
    says,
    below,
    needs,
    parts,
    happened,
    measured,
    tables,
  }: ProjectPage): string =>
    [
      `# ${text(says)}`,
      '',
      `- project: ${project}`,
      `- ${text(below)}`,
      ...(needs === null ? [] : [`- ${text(needs)}`]),
      '',
      ...parts.flatMap(partIn),
      ...HappenedText.inShort(project, happened),
      ...measuredIn(project, measured),
      ...tables.flatMap(({ name, heads, rows, more }) =>
        section(name, [
          `| ${['', ...heads.map(headIn)].join(' | ')} |`,
          `| ${['---', ...heads.map(() => '---')].join(' | ')} |`,
          ...rows.map((row) => `| ${[headIn(row), ...row.counts.map(text)].join(' | ')} |`),
          ...(more === null ? [] : ['', text(more)]),
        ]),
      ),
    ].join('\n'),

  /** What happens in a project. Each group is one line, for with all of its names it would be too long. */
  ofHappened: HappenedText.of,

  ofHappenedEverywhere: HappenedText.everywhere,

  ofHappenedEvent: HappenedText.ofEvent,

  ofHappenedGroup: HappenedText.ofGroup,

  ofHappenedTiming: HappenedText.ofTiming,

  ofMeasured: (page: MeasuredPage): string => MeasuredText.of(page, thingIn),

  ofMeasurement: (page: MeasurementPage): string => MeasuredText.ofOne(page, thingIn),

  /** A problem as an agent reads it, which needs no other page to begin with its repair. */
  ofProblem: ({ thing, where, hours, done, whys, measured, ...page }: ProblemPage): string => {
    const [, ...about] = thingIn(thing)
    const ways = new Set(measured?.rows.flatMap(({ how }) => how ?? []))
    return [
      `# ${text(thing.says)}`,
      '',
      `- problem: ${thing.project}/${thing.number}, ${thing.mark}`,
      `- where: ${text(where)}`,
      ...about.map((one) => one.trimStart()),
      ...(measured
        ? [
            ...(measured.range === null ? [] : [`- commits: git log --oneline ${measured.range}`]),
            ...[...ways].map((how) => `- measure again: ${how}`),
            `- send a round: reflex measured ${thing.project} round.json`,
            `- repaired: reflex done ${thing.project}/${thing.number} <commit>`,
          ]
        : [`- trend: ${page.trend.says}, ${page.trend.how}`]),
      ...(page.inRuns === null ? [] : [`- often: ${page.inRuns.says} ${page.inRuns.how}`]),
      '',
      ...section(
        'What was measured',
        (measured?.rows ?? []).map(
          ({ name, was, over }) => `- ${name}: ${was}. Over in ${over} rounds.`,
        ),
      ),
      ...section(
        'What is known',
        (measured?.known ?? []).map((one) => `- ${text(one)}`),
      ),
      ...section(
        `The last rounds of ${measured?.of?.name}`,
        (measured?.of?.rounds ?? []).flatMap(MeasuredText.round),
      ),
      ...section(
        'Where in the code',
        page.spots.map(({ name, version, errors }) => `- ${name} in ${version}: ${errors}`),
      ),
      ...section('On which pages', [
        ...page.pages.map(({ name, errors }) => `- ${name}: ${errors}`),
        ...(page.morePages === null ? [] : ['', text(page.morePages)]),
      ]),
      ...section(
        'What was written',
        page.written.map(({ says, to }) => `- ${says}: read them at ${to}`),
      ),
      ...section(
        'By the hour',
        hours.map(({ at, says }) => `- ${at}: ${text(says)}`),
      ),
      ...storyIn(done),
      ...section('What was asked', whys.flatMap(thingIn)),
      ...section(
        'In which versions',
        measured
          ? []
          : [
              '| Version | Came out | Runs | Errors |',
              '| --- | --- | --- | --- |',
              ...page.versions.map(
                ({ name, cameOut, runs, errors }) =>
                  `| ${name} | ${cameOut} | ${runs} | ${errors} |`,
              ),
              ...(page.moreVersions === null ? [] : ['', text(page.moreVersions)]),
            ],
      ),
      ...section(
        'Where it ran',
        page.platforms.map(
          ({ platform, version, errors }) =>
            `- ${version === null ? platform : `${platform} ${version}`}: ${errors}`,
        ),
      ),
    ].join('\n')
  },

  /** A fact as an agent reads it. */
  ofFact: ({ address, says, about, how, stands, said, choices, done }: FactPage): string =>
    [
      `# ${text(says)}`,
      '',
      `- fact: ${address}`,
      `- about: ${text(about)}`,
      `- counted: ${how}`,
      ...(stands ? [`- why: ${text(stands)}`] : []),
      ...(said ? [`- said: ${quote({ ...said, words: InHand.onOneLine(said.words) })}`] : []),
      ...(choices.length === 0 ? [] : [`- choices: ${choicesIn(choices)}`]),
      '',
      ...storyIn(done),
    ].join('\n'),
} as const
