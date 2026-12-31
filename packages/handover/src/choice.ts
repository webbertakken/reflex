import type {
  AnswerOfPerson,
  AutofixTurn,
  FactCounted,
  FactOfMeasurement,
  FaultChoice,
  Joining,
  MeasuredDecision,
  ReportDecision,
} from '@reflex/ledger'

/** Null takes the choice back. */
type Chosen = { readonly does: 'choose'; readonly choice: number | null }

type AtFact = { readonly about: FactCounted } & (
  | { readonly does: 'why' | 'leave' | 'undo' }
  | Chosen
)

/** A fault by its number, for problems have numbers of their own. */
export type AtFault = { readonly fault: number }

type OfFault = { readonly about: AtFault } & (
  | { readonly does: FaultChoice | 'investigate' | 'undo' }
  | Chosen
)

type OfMeasurement = { readonly about: FactOfMeasurement } & (
  | { readonly does: MeasuredDecision }
  | Chosen
)

/** What somebody reported, by its number. */
export type AtReport = { readonly report: number }

export type DecidedOfReport = { readonly about: AtReport } & (
  | { readonly does: ReportDecision }
  | ({ readonly does: 'answer' } & AnswerOfPerson)
  | ({ readonly does: 'join' } & Joining)
  | Chosen
)

/** What a person decided: about a problem by its number, a report, at a fact, of a fault, of a measurement, about a kind of repair, or about autofix. */
export type Decided =
  | ({ readonly about: number } & (
      | { readonly does: 'repair' | 'only count' | 'close' | 'undo' }
      | Chosen
    ))
  | AtFact
  | OfFault
  | OfMeasurement
  | DecidedOfReport
  | { readonly about: 'trust'; readonly does: 'yes' | 'no' | 'undo'; readonly kind: string }
  | { readonly about: 'autofix'; readonly does: AutofixTurn }

/** What follows from what was decided, in the place where that was asked. */
const FOLLOWS = {
  repair: 'It is on the queue, for the next agent that is free.',
  'only count': 'It is only counted from now on.',
  close: 'It is closed. If an error comes again, Reflex asks you again.',
  why: 'It is on the queue, for the next agent that is free.',
  leave: 'It is left as it is. Reflex asks you again once it comes twice as often.',
  answer: 'Its reporter reads that once this version came out.',
  join: 'It goes with that now. Whoever ends that answers its reporter too.',
  budget: 'It is on the queue, for the next agent that is free.',
  later: 'Reflex asks again once it was over its budget more often.',
  investigate: 'It is on the queue, for the next agent that is free.',
  yes: 'The next of its kind go without you, at most 3 a day.',
  no: 'The next of its kind wait for you.',
  on: 'Each problem goes to an agent by itself from now on.',
  off: 'Each new problem waits for you again.',
  undo: 'It waits for you again.',
  resolve: 'It is over, until a line of it comes again.',
  unresolve: 'It is open again.',
  ignore: 'It is set aside for 24 hours, or until 100 more lines of it came.',
  unignore: 'It is open again.',
} as const

/** What the door is asked when a person decides: the fields of a form. */
export type Asked = Readonly<Record<string, string>>

/** Something that a person can do about a thing. */
export type Choice = {
  /** Its name in the text. */
  readonly name: string
  /** What stands on its button. */
  readonly says: string
  /** Null for Later, which asks nothing of anybody. */
  readonly asks: Asked | null
  /** Whether the agent that asks would choose this itself. */
  readonly isPick: boolean
  /** What comes of it, where its words do not say so. */
  readonly brings?: string
  /** The same in one line, for where it stands on its button. */
  readonly brief?: string
  /** Where somebody makes it, for one that needs more than a press. */
  readonly at?: string
  /** Why it is the best one, as in `it goes on`. Of the others nothing is said. */
  readonly because?: string
}

const choice = (name: string, says: string, asks: Asked | null): Choice => ({
  name,
  says,
  asks,
  isPick: false,
})

const OPEN_AGAIN = 'It stands among the open ones again.'

export const Choice = {
  isOfFault: (decided: Decided): decided is OfFault =>
    typeof decided.about === 'object' && 'fault' in decided.about,

  isAtFact: (decided: Decided): decided is AtFact =>
    typeof decided.about === 'object' &&
    !('fault' in decided.about) &&
    !('report' in decided.about) &&
    !('measurement' in decided.about),

  isOfReport: (decided: Decided): decided is DecidedOfReport =>
    typeof decided.about === 'object' && 'report' in decided.about,

  isOfMeasurement: (decided: Decided): decided is OfMeasurement =>
    typeof decided.about === 'object' && 'measurement' in decided.about,

  follows: (decided: Decided): string => {
    if (decided.does === 'choose') {
      return decided.choice === null
        ? 'The question is open again.'
        : 'The agent reads your choice at its next sign.'
    }
    if (Choice.isOfReport(decided) && decided.does === 'leave') {
      return 'It is left as it is. Its reporter still reads that it was received.'
    }
    if (decided.does === 'answer' && decided.version === null) return 'Its reporter can read that.'
    // Of what happens it takes back a question, or that somebody left it.
    const isAsBefore =
      Choice.isOfMeasurement(decided) || (Choice.isAtFact(decided) && 'event' in decided.about)
    if (decided.does === 'undo' && isAsBefore) return 'It is as it was before.'
    return decided.does === 'undo' && (Choice.isAtFact(decided) || Choice.isOfFault(decided))
      ? 'Nobody looks for it any more.'
      : FOLLOWS[decided.does]
  },

  repair: {
    ...choice('repair', 'Let an agent repair it', { does: 'repair' }),
    brings: 'The next agent that is free takes it, and Reflex watches whether it holds.',
  },
  close: {
    ...choice('close', 'Close it', { does: 'close' }),
    brings: 'It is over. If an error comes again, Reflex asks you again.',
  },
  onlyCount: {
    ...choice('only count', 'Only count it', { does: 'only count' }),
    brings: 'Nobody repairs it, and Reflex does not ask you again. Its errors are still counted.',
    brief: 'Nobody repairs or asks again.',
  },
  /** The same of a budget, at which nothing fails. */
  onlyCountOver: {
    ...choice('only count', 'Only count it', { does: 'only count' }),
    brings: 'Nobody repairs it, and Reflex does not ask you again. It is measured all the same.',
  },
  later: { ...choice('later', 'Later', null), brief: 'It stays here until you choose.' },

  /** Until when Later leaves it as it is, which follows on how that is. */
  untilThen: {
    pressing: 'It stands here until you choose.',
    waiting: 'It moves up by itself once it goes on.',
    asked: 'It goes on once you answer.',
  },

  widen: choice('wider budget', 'Let an agent widen the budget', { does: 'budget' }),
  faster: {
    ...choice('make it faster', 'Let an agent make it faster', { does: 'repair' }),
    brings: 'The next agent that is free looks for what takes long. The budget stays as it is.',
  },
  /** The same for what is no time. */
  further: {
    ...choice('improve it', 'Let an agent improve it', { does: 'repair' }),
    brings:
      'The next agent that is free brings it further within its budget, which stays as it is.',
  },
  /** Later is kept where something asks again by itself. */
  laterHere: choice('later', 'Later', { does: 'later' }),

  why: {
    ...choice('why', 'Find out why', { does: 'why' }),
    brings: 'An agent looks for the reason, and its answer stands here.',
  },
  investigate: {
    ...choice('investigate', 'Investigate', { does: 'investigate' }),
    brings: 'An agent finds out what it is, and repairs it or says why not.',
  },
  investigateAgain: {
    ...choice('investigate', 'Investigate again', { does: 'investigate' }),
    brings: 'An agent finds out what it is, and repairs it or says why not.',
  },
  whyAgain: choice('why', 'Ask again', { does: 'why' }),
  /** The same of what the makers call bad, beside what an agent answered. */
  lookAgain: {
    ...choice('why', 'Ask again', { does: 'why' }),
    brings: 'Another agent looks for the reason, and its answer stands here.',
    brief: 'Another agent looks for the reason.',
  },

  /** Of what the makers call bad, at which nothing fails that could be repaired. */
  leave: {
    ...choice('leave it', 'It is known, leave it', { does: 'leave' }),
    brings:
      'Nobody looks into it. It is still counted, and Reflex asks you again once it comes twice as often.',
    brief: 'Reflex asks again once it comes twice as often.',
  },

  /** Lets a problem that is only counted need a person again. */
  askAgain: choice('undo', 'Let it ask me again', { does: 'undo' }),

  /** The same for one that somebody closed. */
  reopen: choice('undo', 'Open it again', { does: 'undo' }),

  /** Takes a task off the queue again. */
  undo: choice('undo', 'Take it back', { does: 'undo' }),
  /** Takes the answer to an agent back. */
  unchoose: choice('undo', 'Take your choice back', { does: 'choose', choice: '' }),

  /** One of those that an agent offers, counted from 0. */
  offered: (words: string, nth: number, isPick: boolean): Choice => ({
    name: isPick ? `${words} (its own pick)` : words,
    says: words,
    asks: { does: 'choose', choice: String(nth) },
    isPick,
  }),

  /** What can be done about what somebody reported, by the name of whoever did. */
  ofReport: {
    hand: (kind: 'bug' | 'idea', name: string): Choice => ({
      ...choice('repair', kind === 'bug' ? 'Let an agent repair it' : 'Let an agent build it', {
        does: 'repair',
      }),
      brings: `The next agent that is free takes it, and tells ${name} what came of it.`,
      brief: `An agent takes it, and tells ${name}.`,
    }),
    /** The same of what was answered before. */
    handAgain: (name: string): Choice => ({
      ...choice('repair', 'Let an agent take it up again', { does: 'repair' }),
      brings: `The next agent that is free reads all of it, and tells ${name} what came of that.`,
    }),
    answer: (name: string, at: string): Choice => ({
      ...choice('answer', 'Answer it yourself', { does: 'answer' }),
      at,
      brings: `${name} reads your words, and no agent has to do anything.`,
      brief: `${name} reads your words.`,
    }),
    /** Its page met an error of that problem, so one repair ends both. */
    join: (problem: number, name: string): Choice => ({
      ...choice('join', `Join it to problem ${problem}`, { does: 'join', to: String(problem) }),
      brings: `Its page met that error. Whoever repairs the problem answers ${name} too.`,
    }),
    part: choice('undo', 'Let it stand alone again', { does: 'undo' }),
    leave: (name: string): Choice => ({
      ...choice('leave it', 'Leave it', { does: 'leave' }),
      brings: `Nobody does anything, and ${name} hears nothing more.`,
      brief: `${name} hears nothing more.`,
    }),
  },

  resolve: {
    ...choice('resolve', 'Resolve', { does: 'resolve' }),
    brings: 'You say that it is over. If it comes again, it is back in the list.',
  },
  unresolve: { ...choice('unresolve', 'Unresolve', { does: 'unresolve' }), brings: OPEN_AGAIN },
  ignore: {
    ...choice('ignore', 'Ignore', { does: 'ignore' }),
    brings: 'It leaves the list for 24 hours, or until 100 more of it came.',
  },
  unignore: { ...choice('unignore', 'Unignore', { does: 'unignore' }), brings: OPEN_AGAIN },

  /** The answers to whether the next repair of a kind may go without a person. */
  trust: (kind: string): readonly Choice[] => [
    choice('yes, at most 3 a day', 'Yes, at most 3 a day', { does: 'yes', kind }),
    choice('no', 'No, ask me each time', { does: 'no', kind }),
  ],
} as const
