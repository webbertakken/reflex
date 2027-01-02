import type { Decided } from '@reflex/handover'
import type { AtReport } from '@reflex/handover'
import type {
  Acted,
  AllMeasured,
  Counted,
  DayAsked,
  DayWhole,
  Done,
  FactAt,
  FactNow,
  FoundHere,
  HappenedThere,
  AroundAsked,
  LineSeen,
  LinesFound,
  Chosen,
  FaultLookedAt,
  FaultSeen,
  FaultsFound,
  FaultsAsked,
  LinesCounted,
  Stretches,
  LogQuestion,
  News,
  NoteAnswered,
  NoteKept,
  OneMeasured,
  ProblemWhole,
  ProjectWhole,
  RoundsTaken,
  Named,
  Queue,
  Refused,
  ReportActed,
  ReportsSeen,
  ReportTaken,
  ReportLookedAt,
  ReportsAsked,
  ReportsListed,
  MapOfFile,
  TooMany,
  TooManyOfOne,
  Uses,
  WhatHappened,
} from '@reflex/ledger'
import type { Round } from '@reflex/measuring'
import type { Face } from '@reflex/messages'
import type { NoteKind, Signal } from '@reflex/notes'
import type { Picture } from '@reflex/reports'
import type { AgentSays } from './agent-act.ts'

/** What a task is about: a problem by its number, the fact at which somebody asked why, or a report. */
export type AboutTask = number | FactAt | AtReport

/** What the door asks of a project. The answer is null for as long as that has no vocabulary. */
export type ProjectInside = {
  readonly publish: (text: string) => Promise<{ readonly published: true } | Refused>
  /** Takes what the makers call the events, in the place of what they were called. */
  readonly takeNames: (text: string) => Promise<Named | Refused | null>
  /** Takes what people know it by, in the place of what that was. */
  readonly takeFace: (text: string) => Promise<{ readonly taken: true } | Refused | null>
  readonly face: () => Promise<Face | null>
  /** Counts a message, of which it takes at most so many a month: with a key, and as many without one. */
  readonly take: (
    text: string,
    most: number,
    hasKey: boolean,
  ) => Promise<Counted | Refused | TooMany | null>
  /** Keeps what the makers measured, which counts among the messages of a month. */
  readonly takeRounds: (
    rounds: readonly Round[],
    most: number,
  ) => Promise<RoundsTaken | Refused | TooMany | null>
  readonly uses: () => Promise<Uses | null>
  /** All that is kept of it but the source maps, as JSON. */
  readonly asJson: () => Promise<ReadableStream<Uint8Array<ArrayBuffer>> | null>
  readonly announceMaps: (
    version: string,
    files: Readonly<Record<string, string>>,
    most: number,
  ) => Promise<{ readonly wanted: readonly string[] } | TooMany | null>
  readonly keepMap: (
    version: string,
    file: string,
    map: MapOfFile,
    most: number,
  ) => Promise<{ readonly kept: true } | Refused | TooMany | null>
  readonly tellSources: (text: string) => Promise<{ readonly told: true } | Refused | null>
  readonly errors: (
    chosen: Chosen,
    time: Stretches,
    asked: FaultsAsked,
  ) => Promise<{ readonly counted: LinesCounted; readonly found: FaultsFound } | null>
  /** How many things go wrong in it that came since. */
  readonly openSince: (since: number) => Promise<number | null>
  readonly fault: (number: number, looked: FaultLookedAt) => Promise<FaultSeen | null>
  readonly lines: (
    chosen: Chosen,
    time: Stretches,
    asked: LogQuestion,
  ) => Promise<LinesFound | null>
  readonly line: (number: number, around: AroundAsked) => Promise<LineSeen | null>
  readonly news: (since: number) => Promise<News | null>
  readonly fact: (fact: FactAt) => Promise<FactNow | null>
  readonly find: (words: readonly string[], most: number) => Promise<FoundHere | null>
  /** What its own page tells of what happened there. It is asked first, for that is the most work for the page. */
  readonly whatHappened: () => Promise<WhatHappened | null>
  /** All else that its own page tells. */
  readonly whole: () => Promise<ProjectWhole | null>
  /** With `isByWeek` the year goes by its weeks. */
  readonly happenedThere: (isByWeek: boolean) => Promise<HappenedThere | null>
  readonly measured: () => Promise<AllMeasured | null>
  /** One measurement, by its address behind that of all of them. */
  readonly measurement: (path: string) => Promise<OneMeasured | null>
  readonly problem: (number: number) => Promise<ProblemWhole | null>
  readonly decide: (decided: Decided) => Promise<Done | Refused | null>
  readonly queue: () => Promise<Queue | null>
  readonly act: (about: AboutTask, says: AgentSays) => Promise<Acted | ReportActed | Refused | null>

  /** Keeps what somebody reported, which counts among the messages of a month. */
  readonly takeReport: (
    text: string,
    most: number,
  ) => Promise<ReportTaken | Refused | TooMany | TooManyOfOne | null>
  /** All that one reporter wrote, and what they were told. The project is called by this name. */
  readonly reportsOf: (reporter: string, project: string) => Promise<ReportsSeen | null>
  /** How many of theirs were answered since. */
  readonly reportNews: (reporter: string, since: number) => Promise<number | null>
  /** Of a report, or of an answer by which that is. With a reporter only what they may see. */
  readonly reportPicture: (
    number: number,
    nth: number,
    reporter: string | null,
  ) => Promise<Picture | null>
  readonly starReport: (number: number, text: string) => Promise<Done | Refused | null>
  /** Leaves nothing of what one reporter wrote. */
  readonly forgetReporter: (reporter: string) => Promise<Done | null>
  readonly report: (number: number) => Promise<ReportLookedAt | null>
  readonly reports: (asked: ReportsAsked) => Promise<ReportsListed | null>

  /** Keeps what somebody wrote about their work, which counts among the messages of a month. */
  readonly takeNote: (
    text: string,
    most: number,
  ) => Promise<NoteAnswered | Refused | TooMany | null>
  readonly nameInNote: (number: number, text: string) => Promise<Done | Refused | null>
  readonly takeBackNote: (number: number) => Promise<Done | Refused | null>
  readonly note: (number: number) => Promise<NoteKept | null>
  /** What names this signal, the last first. */
  readonly notesAbout: (about: Signal) => Promise<readonly NoteKept[] | null>
  readonly lastNote: () => Promise<number | null>
  readonly dayOfNotes: (asked: DayAsked) => Promise<DayWhole | null>
  readonly notesOfKind: (
    kind: NoteKind,
    before: number,
    most: number,
  ) => Promise<readonly NoteKept[] | null>
}
