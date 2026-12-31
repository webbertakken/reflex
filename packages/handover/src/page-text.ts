import type { Face } from '@reflex/messages'
import type { AccountPage } from './account-page.ts'
import { Autofix } from './autofix.ts'
import type { Beginning } from './beginning.ts'
import { cameForIn } from './came-for-text.ts'
import { capital } from './capital.ts'
import { Count } from './count.ts'
import type { Doing, Doings } from './doings.ts'
import type { EndedAccount } from './ended-account.ts'
import type { FactPage } from './fact-page.ts'
import type { FindPage } from './find-page.ts'
import type { FirstPage } from './first-page.ts'
import { HappenedText } from './happened-text.ts'
import type { HowFast } from './how-fast.ts'
import { InHand } from './in-hand.ts'
import { Lane, type Beat, type VitalTold } from './lane.ts'
import { LeftOutTold } from './left-out-told.ts'
import type { MeasuredPage } from './measured-page.ts'
import { MeasuredText } from './measured-text.ts'
import type { MeasurementPage } from './measurement-page.ts'
import type { NowherePage } from './nowhere-page.ts'
import type { Part } from './parts.ts'
import type { ProblemPage } from './problem-page.ts'
import type { Head, ProjectPage } from './project-page.ts'
import type { QueuePage } from './queue-page.ts'
import type { Stage, Stages } from './stages.ts'
import { choicesIn, line, measuredIn, quote, section, storyIn } from './text-parts.ts'
import type { Thing } from './thing.ts'
import type { HeldUp, Waited, WentBadly } from './went-badly.ts'
import { Wording } from './wording.ts'

const { text } = Wording

const words = (wording: Wording | undefined): string | undefined => wording && text(wording)

/** The words of a stranger, on one line of their own. */
const wroteIn = (report: Thing['report']): string | undefined =>
  report?.words == null
    ? undefined
    : `"${report.words}"${report.picture === null ? '' : ', with a picture'}`

const thingIn = ({ project, number, fact, mark, says, ...thing }: Thing): string[] => {
  const within = fact ?? number
  const name = within === undefined ? project : `${project}/${within}`

  return [
    `- ${mark === 'needs a person' ? name : `${name}, ${mark}`}: ${text(says)}`,
    ...line('on', thing.on),
    ...line('how bad', words(thing.harm?.says)),
    ...line('people', thing.wrote),
    ...line('about', words(thing.about)),
    ...line('wrote', wroteIn(thing.report)),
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

const partIn = ({ name, things, more, works }: Part): string[] => [
  `## ${name}`,
  '',
  ...(works === null ? [] : [works, '']),
  ...things.flatMap(thingIn),
  ...(more === null ? [] : [`- ${text(more)}`, ...whereMoreIs(more)]),
  '',
]

/** A time has its name behind it as an address has it, for whoever asks after a fact of it. */
const headIn = ({ name, at }: Head): string => (at === undefined ? name : `${name}, ${at}`)

/** How each project is, with how much of it there is. */
const lanesIn = (
  { lanes, autofix, leftOut }: FirstPage,
  faces: ReadonlyMap<string, Face>,
): readonly string[] =>
  lanes.length === 0
    ? []
    : [
        `## Projects${lanes.length > 1 ? ', the worst first,' : ''} in the last 24 hours`,
        '',
        ...lanes.flatMap((lane) => [
          `- ${lane.project}${calledIn(faces.get(lane.project))}, ${[lane.word.toLowerCase(), text(Lane.why(lane))].filter((one) => one !== '').join(': ')}`,
          ...lane.reasons.flatMap((one) => [
            ...line('all of it', `reflex show ${[lane.project, one.at ?? []].flat().join('/')}`),
            ...line(
              'to find out why',
              one.ask === null ? undefined : `reflex why ${lane.project}/${one.ask}`,
            ),
          ]),
          ...line('counted', countedIn(lane.vital, lane.beat)),
        ]),
        '',
        ...(autofix === null ? [] : [text(autofix), '']),
        ...leftOut.flatMap((one) => [text(one), '']),
      ]

/** An agent goes by the address, and hears the name from people. */
const calledIn = (face: Face | undefined): string => (face === undefined ? '' : ` (${face.name})`)

const countedIn = (vital: VitalTold | null, beat: Beat | null): string | undefined => {
  const said = [
    // The heading says of which hours it is.
    vital && `${Lane.much(vital).replace(' in 24 hours', '')}.`,
    // That it ran in every hour, and well, is what nobody has to be told.
    beat && !beat.isPlain ? text(beat.says) : null,
  ].filter((part) => part !== null)
  return said.length === 0 ? undefined : said.join(' ')
}

/** Why it is as it is, or nothing where its first words say it all. */
const howIn = (lane: Lane): readonly string[] => {
  const why = text(Lane.why(lane))
  return why === '' ? [] : [`- how it is: ${why}`]
}

const waitedIn = ({ longest, half, timed }: Waited): string =>
  `${longest}${half === null ? '' : `, ${half}`}${timed === null ? '' : `, by ${Count.inDigits(timed)} that were timed`}`

/** For how long somebody was held up, which is the first thing to know after how it is. */
const heldIn = ({ name, before, whose, ...waited }: HeldUp): string =>
  `- the longest wait in 24 hours: ${name}, ${waitedIn(waited)}${before === null ? '' : `, ${before}`}.${whose === null ? '' : ` ${capital(whose)}.`}`

/** What should not have happened in 24 hours, and what came out meanwhile. */
const badlyIn = (
  project: string,
  { rows, more, versions, heldKnownFrom }: WentBadly,
): readonly string[] =>
  section('What went badly in 24 hours', [
    ...rows.flatMap(({ name, count, beside, madeOf, waited, when, means, at, ask, became }) => [
      `- ${name}: ${Count.inDigits(count)}${beside === null ? '' : `, ${beside}`}${waited === null ? '' : `, ${waitedIn(waited)}`}.${madeOf === null ? '' : ` ${madeOf}.`} ${when}. ${means}${became === null ? '' : ` ${became}`}`,
      ...line('event', at ?? undefined),
      ...line('to find out why', ask === null ? undefined : `reflex why ${project}/${ask}`),
    ]),
    ...(more === null ? [] : [`- ${more}`]),
    ...(heldKnownFrom === null ? [] : [`- ${heldKnownFrom}`]),
    ...versions.map(({ name, at }) => `- version: ${name}, out at ${at}`),
  ])

/** The way to the first message, with which step of it is to be done now. */
const beginningIn = ({ steps, missed, ...begins }: Beginning): string =>
  [
    '## To begin a project',
    steps.map(({ stands, name, says }) => `- ${stands}: ${text(name)}. ${text(says)}`).join('\n'),
    begins.words,
    ...(missed === null ? [] : ['## When no message comes', missed]),
  ].join('\n\n')

/** What three of four stayed within, and where that stands. */
const fastIn = ({ first, rest }: HowFast): readonly string[] =>
  section(
    'How fast it is, by what three of four stayed within',
    [...first, ...rest].map(
      ({ name, now, was, rating, verdict, bounds: [good, poor] }) =>
        `- ${name}: ${now}, ${rating}. Good up to ${good}, poor over ${poor}.${verdict === null || was === null ? '' : ` It got ${verdict}, was ${was}.`}`,
    ),
  )

/** The pages of a site within their parts, each with the address of what counts its visits. */
const byWhom = ({ by }: Doing, doers: Doings['doers']): string => {
  const each = doers.filter((doer) => by[doer] > 0)
  return each.length === 0
    ? ''
    : `, by ${each.map((doer) => `${doer} ${Count.inDigits(by[doer])}`).join(', ')}`
}

/** What is done there, by who did it where that differs. */
const doingsIn = (
  project: string,
  { title, within, groups, others, doers, unused }: Doings,
): readonly string[] =>
  section(`${title} ${within}`, [
    ...groups.flatMap((group) => [
      `- ${group.name}: ${group.often}${group.isInOrder ? '' : byWhom(group, doers)}`,
      ...(group.byFew === null ? [] : [`  - ${group.byFew}`]),
      ...(group.ended === null ? [] : [`  - ${group.ended}`]),
      ...group.late.map((one) => `  - ${one}`),
      ...group.holds.map(
        (one) => `  - ${one.name}: ${Count.inDigits(one.count)}${byWhom(one, doers)}`,
      ),
      ...(group.others > 0 ? [`  - ${Count.inDigits(group.others)} more`] : []),
    ]),
    ...(others.length > 0 ? [`- as well: ${others.join(', ')}`] : []),
    ...(unused === null
      ? []
      : [
          `- never done: ${unused.names.join(', ')}${unused.others > 0 ? ` and ${unused.others} more` : ''}`,
        ]),
    ...line('more', `reflex show ${project}/happened`),
  ])

const keyUsedBy = (project: string | null): string => project ?? 'the tasks of all projects'

const stageIn = ({ name, is, at, says, found, leads }: Stage): string => {
  const when = at === null ? '' : `, ${at}`
  const told = says.length === 0 ? '' : `: ${text(says)}`
  const wrong = found === undefined ? '' : ` What was wrong: "${InHand.onOneLine(found)}"`
  const more = leads === undefined ? '' : ` ${leads.says}: ${leads.to}`
  return `- ${name}, ${is}${when}${told}${wrong}${more}`
}

/** What is not known is not told. */
const known = (name: string, what: string | null): readonly string[] =>
  what === null ? [] : [`- ${name}: ${what}`]

const eventFound = ({ at, name, words: own, says }: FindPage['pages'][number]): string =>
  `- ${at}: ${name}${own === null ? '' : ` (${own})`}, ${text(says)}.`

const harmIn = ({ felt, doubt }: Pick<ProblemPage, 'felt' | 'doubt'>): readonly string[] => [
  ...known('harm', felt && text(felt)),
  ...known('doubt', doubt && text(doubt)),
]

const wayIn = (stages: Stages | null): readonly string[] =>
  stages === null ? [] : section(stages.name, stages.all.map(stageIn))

/** The first page as an agent reads it, in Markdown: docs/specs/004-interface-design/parts.md. */
export const PageText = {
  of: (page: FirstPage, faces: ReadonlyMap<string, Face> = new Map()): string => {
    const { headline, below, since, nearing, parts, begins } = page
    if (begins !== null) {
      return [`# ${text(headline)}`, text(below), `${beginningIn(begins)}\n`].join('\n\n')
    }

    return [
      `# ${text(headline)}`,
      '',
      text(below),
      text(since),
      ...nearing.map(text),
      '',
      ...lanesIn(page, faces),
      ...parts.flatMap(partIn),
    ].join('\n')
  },

  /** An account, for an agent that has the key of its makers. */
  ofAccount: ({ says, below, projects, room, before, ...page }: AccountPage): string =>
    [
      `# ${text(says)}`,
      '',
      text(below),
      '',
      ...(projects.length === 0 ? [] : [`## Messages in ${page.month}`, '', text(page.bound), '']),
      ...projects.map(({ project, percent, says: its, follows }) =>
        [
          `- ${project}:`,
          ...(percent === '' ? [] : [`${percent} of what it may send.`]),
          text(its),
          ...(follows === null ? [] : [text(follows)]),
        ].join(' '),
      ),
      ...(projects.length === 0
        ? []
        : [
            '',
            text(room.says),
            ...(before === null ? [] : [text(before)]),
            `All that is kept of a project is at /${page.account}/<name>/kept.json.`,
            '',
          ]),
      beginningIn(page.beginning ?? page.next),
      '',
      '## Who and what gets in',
      '',
      ...[...page.people, ...page.expected].map(({ name, says: its }) => `- ${name}: ${text(its)}`),
      ...page.keys.flatMap(({ name, says: stands, may, goesTo, uses, older }) => [
        `- ${name}: ${text(stands)} ${may} ${goesTo}`,
        ...uses.map(({ project, says: when }) => `  - ${keyUsedBy(project)}: ${text(when)}`),
        ...(older === null ? [] : [`  - ${text(older.says)}`]),
        ...(older?.still ?? []).map(
          ({ project, says: when }) =>
            `  - ${keyUsedBy(project)} used the old one ${text(when)}, and has no new one yet`,
        ),
      ]),
      ...(page.keys.some(({ isThere }) => isThere)
        ? ['- Whoever is signed in can replace a key there: at once if it leaked, or within a day.']
        : []),
      '',
      '## What starts an agent',
      '',
      [page.listener.address ?? 'Nothing', text(page.listener.says)].join(': '),
      '',
      '## To set up agents',
      '',
      page.setsUpAgents,
      '',
      ...(page.ended.length === 0 ? [] : ['## Deleted', '']),
      ...page.ended.map(({ project, says: gone }) => `- ${project}: ${text(gone)}`),
      ...(page.ended.length === 0 ? [] : ['']),
    ].join('\n'),

  /** A project before its first message. */
  ofAwaited: (page: Beginning): string =>
    `# ${text(page.says)}\n\n${text(page.below)}\n\n${beginningIn(page)}\n`,

  /** An account that somebody ended. */
  ofEnded: ({ says, below }: EndedAccount): string => `# ${text(says)}\n\n${text(below)}\n`,

  /** Where nothing is, for whoever wrote an address wrong. */
  ofNowhere: ({ says, below, near, find }: NowherePage): string =>
    [
      `# ${text(says)}`,
      '',
      text(below),
      ...(near.ways.length === 0 ? [] : ['', `${near.name}:`, '']),
      ...near.ways.map(({ at }) => `- ${at}`),
      ...(find === '' ? [] : ['', `To find it by its words: /?${new URLSearchParams({ find })}`]),
      '',
    ].join('\n'),

  /** What was found, each by the address that tells more of it. */
  ofFound: (page: FindPage): string =>
    [
      `# ${text(page.says)}`,
      '',
      ...(page.isNearly && page.projects.length > 0 ? ['Did you mean:', ''] : []),
      ...page.projects.flatMap(({ project, says: last, ways }) => [
        `- ${project}: ${text(last)}`,
        ...ways.map(({ name, to }) => `  - ${name}: ${to}`),
      ]),
      ...page.pages.map(eventFound),
      ...page.problems.flatMap(({ project, number, mark, says: its, stands, counted }) =>
        thingIn({
          project,
          number: Number(number),
          mark,
          says: its,
          ...(stands && { stands }),
          ...(counted && { counted }),
        }),
      ),
      ...[...page.events, ...page.measurements].map(eventFound),
      ...page.kinds
        .map(({ kind, all }) => ({ kind, left: all - page[kind].length }))
        .filter(({ left }) => left > 0)
        .map(({ kind, left }) => `- ${Count.inDigits(left)} more ${kind}: add &kind=${kind}`),
      ...page.silent.map((says_) => `- ${text(says_)}`),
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
    top,
    needs,
    autofix,
    leftOut,
    reported,
    parts,
    badly,
    fast,
    cameFor,
    doings,
    changed,
    measured,
    months,
    tables,
    foot,
  }: ProjectPage): string =>
    [
      `# ${text(says)}`,
      '',
      `- project: ${project}`,
      ...howIn(top.lane),
      ...(badly?.held ? [heldIn(badly.held)] : []),
      ...[top.week, top.usual, top.saysDays, words(top.lane.beat?.says)].flatMap((one) =>
        one ? [`- ${one}`] : [],
      ),
      ...foot.map((one) => `- ${text(one)}`),
      ...(needs === null ? [] : [`- ${text(needs)}`]),
      `- ${Autofix.text(autofix)}`,
      '',
      ...(leftOut === null ? [] : section('Left out', LeftOutTold.text(project, leftOut))),
      ...(reported === null
        ? []
        : [`- ${reported}`, ...line('more', `reflex show ${project}/reports`), '']),
      ...(badly === null ? [] : badlyIn(project, badly)),
      ...(fast === null ? [] : fastIn(fast)),
      ...parts.flatMap(partIn),
      ...(cameFor === null ? [] : cameForIn(cameFor)),
      ...(doings === null ? [] : doingsIn(project, doings)),
      ...HappenedText.inShort(project, changed),
      ...(months === null ? [] : section('Who comes back', [text(months.says)])),
      ...measuredIn(project, measured),
      ...tables.flatMap(({ name, heads, rows }) =>
        section(name, [
          `| ${['', ...heads.map(headIn)].join(' | ')} |`,
          `| ${['---', ...heads.map(() => '---')].join(' | ')} |`,
          ...rows.map((row) => `| ${[headIn(row), ...row.counts.map(text)].join(' | ')} |`),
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
  ofProblem: ({
    thing,
    where,
    hours,
    stages,
    done,
    whys,
    measured,
    ...page
  }: ProblemPage): string => {
    const [, ...about] = thingIn(thing)
    const ways = new Set(measured?.rows.flatMap(({ how }) => how ?? []))
    return [
      `# ${text(thing.says)}`,
      '',
      `- problem: ${thing.project}/${thing.number}, ${thing.mark}`,
      `- where: ${text(where)}`,
      ...harmIn(page),
      ...about.map((one) => one.trimStart()),
      ...(measured
        ? [
            ...(measured.range === null ? [] : [`- commits: git log --oneline ${measured.range}`]),
            ...[...ways].map((how) => `- measure again: ${how}`),
            `- send a round: reflex measured ${thing.project} round.json`,
            `- repaired: reflex done ${thing.project}/${thing.number} <commit>`,
          ]
        : [`- trend: ${page.trend.says}, ${page.trend.how}`]),
      ...known('often', page.inRuns && `${page.inRuns.says}: ${page.inRuns.how}`),
      ...known('repaired in', page.repairedIn),
      '',
      ...wayIn(stages),
      ...wayIn(page.stopped),
      ...section(
        'What was measured',
        (measured?.rows ?? []).map(
          ({ name, was, before, over }) =>
            `- ${name}: ${was}${before === null ? '' : `, was ${before} before`}. Over in ${over} rounds.`,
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
        'What people wrote',
        page.wrote.length === 0
          ? []
          : [
              ...page.wrote.map(
                ({ number, title, name }) =>
                  `- ${thing.project}/reports/${number}, by ${name}: "${InHand.onOneLine(title).replaceAll('"', "'")}"`,
              ),
              '',
              `They read what you end it with: reflex done ${thing.project}/${thing.number} <version> --tell "<what is different for them now>"`,
            ],
      ),
      ...section(
        'What was written',
        page.written.map(({ says, to }) => `- ${says}: read them at ${to}`),
      ),
      ...section(
        'By the hour',
        hours.map(({ at, says }) => `- ${at}: ${text(says)}`),
      ),
      ...(page.hasMoreDone ? storyIn(done) : []),
      ...section('What was asked', whys.flatMap(thingIn)),
      ...section(
        'In which versions',
        measured
          ? []
          : [
              '| Version | Came out | Runs | Errors |',
              '| --- | --- | --- | --- |',
              ...page.versions.map(
                ({ name, cameOut, runs, errors, hasRepair }) =>
                  `| ${name}${hasRepair ? ', the repair' : ''} | ${cameOut} | ${runs} | ${errors} |`,
              ),
              ...(page.moreVersions === null ? [] : ['', text(page.moreVersions)]),
            ],
      ),
      ...section(
        'Where it ran',
        page.onAll !== null
          ? [text(page.onAll)]
          : page.platforms.map(
              ({ platform, version, errors }) =>
                `- ${version === null ? platform : `${platform} ${version}`}: ${errors}`,
            ),
      ),
    ].join('\n')
  },

  /** A fact as an agent reads it. */
  ofFact: ({
    address,
    says,
    asks,
    about,
    how,
    left,
    stands,
    said,
    choices,
    done,
  }: FactPage): string =>
    [
      `# ${text(asks ?? says)}`,
      '',
      `- fact: ${address}`,
      ...(about.length === 0 ? [] : [`- about: ${text(about)}`]),
      `- counted: ${how}`,
      ...(left ? [`- left: ${text(left)}`] : []),
      ...(stands ? [`- why: ${text(stands)}`] : []),
      ...(said ? [`- said: ${quote({ ...said, words: InHand.onOneLine(said.words) })}`] : []),
      ...(choices.length === 0 ? [] : [`- choices: ${choicesIn(choices)}`]),
      '',
      ...storyIn(done),
    ].join('\n'),
} as const
