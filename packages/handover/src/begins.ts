/** Where the steps stand that an agent follows. */
const STEPS = 'https://github.com/webbertakken/reflex/blob/main/docs/instructions'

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
    : `REFLEX_KEY: the key of ${account} for agents and releases. Ask me for it once you need it, and write it in no file here.`
}`,

  /** Where a project was set up, and no message of it comes. */
  missed: (origin: string, project: string, takesKeys: boolean): string =>
    `Reflex was set up in this repository, and no message of it has come to ${origin}/${project} yet. Find out why, and mend it:
1. Does the version that runs have Reflex in it?
2. Is REFLEX_URL ${origin} where it runs${takesKeys ? ', and does REFLEX_KEY hold the key that belongs there' : ''}?
3. Use it once. What does it send to that address, and what comes back?
Tell me what it was. The steps by which it was set up:
${STEPS}/set-up-telemetry.md`,

  /** So that agents do the tasks of an account. */
  tasks: (origin: string, account: string): string =>
    `Set up agents that do the tasks of ${account} at Reflex, by these steps:
${STEPS}/set-up-agents.md

REFLEX_URL: ${origin}
REFLEX_KEY: the key of ${account} for agents and releases. Ask me for it once you need it, and write it in no file of a repository.`,
} as const
