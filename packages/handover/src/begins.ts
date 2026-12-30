const DOCS = 'https://github.com/webbertakken/reflex/blob/main/docs'

/** Where the steps stand that an agent follows. */
const STEPS = `${DOCS}/instructions`

/** What is not there yet, and what somebody hands to an agent so that it comes. */
export type Awaits = { readonly says: string; readonly words: string }

/** How a key gets where it belongs, without a transcript that holds it. */
const HAND_OVER =
  'Once you need it, tell me the command or the page with which I put it there myself. It never stands in this chat, nor in a file of a repository.'

/** What somebody hands to an agent. No key is in it, for it ends up in a transcript. */
export const Begins = {
  /** The steps that set up what does the tasks. */
  agents: `${STEPS}/set-up-agents.md`,

  /** So that a project begins to tell something, with what an agent has to know of the key. */
  project: (origin: string, account: string | null): string =>
    `Set up Reflex for the project in this repository, by these steps:
${STEPS}/set-up-telemetry.md

Its address at Reflex: ${[origin, ...(account === null ? [] : [account])].join('/')}/<name>
That name is short and plain, such as harbour.
REFLEX_URL: ${origin}
${
  account === null
    ? 'This Reflex runs on this machine, hears nothing else, and asks for no key.'
    : `REFLEX_KEY: the key of ${account} for agents and releases. ${HAND_OVER}`
}`,

  /** The address at which an account goes on, for whoever holds a phone while the agent works elsewhere. */
  there: (origin: string, account: string): Awaits => ({
    says: 'Do you hold a phone, and does your agent work on a computer? Open this address there, and make the key there.',
    words: `${origin}/${account}`,
  }),

  /** Where a project was set up, and no message of it comes. */
  missed: (origin: string, project: string, takesKeys: boolean): string =>
    `Reflex was set up in this repository, and no message of it has come to ${origin}/${project} yet. Find out why, and mend it:
1. Does the version that runs have Reflex in it?
2. Is REFLEX_URL ${origin} where it runs${takesKeys ? ', and does REFLEX_KEY hold the key that belongs there' : ''}?
3. Use it once. What does it send to that address, and what comes back?
Tell me what it was. The steps by which it was set up:
${STEPS}/set-up-telemetry.md`,

  /** Where no event of a project came, for it sends nothing or tells of none. */
  events: (project: string): Awaits => ({
    says: 'It looks whether anything arrives, and asks you what else is worth counting.',
    words: `See to it that Reflex hears what people do in this project, which is ${project} there.
1. Use it once. What does it send to Reflex, and what comes back? If nothing arrives, find out why and mend it.
2. Offer me as one question what else can be counted here, by "What can be counted" in these steps, and set up what I choose:
${STEPS}/set-up-telemetry.md`,
  }),

  /** Where no line of a log came, of this project or of any. */
  lines: (project: string | null): Awaits => ({
    says: 'It finds where your program writes its log, and has each line sent here.',
    words: `See to it that the log lines of this project come to Reflex${project === null ? '' : `, where it is called ${project}`}.
1. Find where it writes its log, and send each line with its messages, as \`logs\`: when it was written, how grave it is, from what, and its words.
2. Use it once, and ask Reflex for its lines. If none is there, find out why and mend it.
What a message holds, and what is kept of a line:
${DOCS}/specs/009-sending/messages.md
${DOCS}/specs/011-logs/logs.md`,
  }),

  /** Where nothing has a budget yet. */
  measurements: (project: string): Awaits => ({
    says: 'It asks you what to measure and how much of it you allow, and hands over the first numbers.',
    words: `Measure this project for Reflex, which is ${project} there.
1. Offer me as one question what is worth a budget here, such as how large it is, how fast it starts or how much memory it takes.
2. Measure what I choose, and hand over the first round: reflex measured ${project} round.json
What a round holds, and how a budget is set:
${DOCS}/specs/015-measurements/measurements.md`,
  }),

  /** So that agents do the tasks of an account. */
  tasks: (origin: string, account: string): string =>
    `Set up agents that do the tasks of ${account} at Reflex, by these steps:
${STEPS}/set-up-agents.md

REFLEX_URL: ${origin}
REFLEX_KEY: the key of ${account} for agents and releases. ${HAND_OVER}`,
} as const
