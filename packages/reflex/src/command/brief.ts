const STEPS = 'https://github.com/webbertakken/reflex/blob/main/docs/instructions/do-a-task.md'

type Told = {
  readonly task: string
  readonly name: string
  readonly hours: number
  /** How an agent does a task. */
  readonly steps: string
}

/** What an agent is told that was started for a task. It may be all that it can read, so the steps are in it. */
export const Brief = {
  of: ({ task, name, hours, steps }: Told): string => `Do one task from the queue of Reflex: ${task}

- It is taken for you already, by the name of ${name}. \`reflex take ${task}\` shows all that is known of it.
- REFLEX_URL, REFLEX_KEY and REFLEX_AGENT are set. Where there is no \`reflex\`, it is \`npx --yes @webbertakken/reflex\`.
- Signs of life are given for you for as long as you run, so leave out \`reflex alive\`.
- When you ask a person something, leave out \`--wait\`, push your work and end.
  You are started again once they chose, and \`reflex take ${task}\` then says what.
- You are stopped after ${hours} ${hours === 1 ? 'hour' : 'hours'}.
- Nobody reads what you write here: whatever a person has to know goes to Reflex.

Do it by the steps below. Where they say something else than the lines above, follow the lines above.
A link in them begins at
${STEPS}

${steps}`,
} as const
