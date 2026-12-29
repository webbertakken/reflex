import { Wording } from './wording.ts'

/** A fact of a thing, on a line under it. */
export const line = (name: string, says: string | undefined): string[] =>
  says === undefined ? [] : [`  - ${name}: ${says}`]

/** What is measured in a project in one sentence, and where all of it is. */
export const measuredIn = (project: string, measured: Wording | null): readonly string[] =>
  measured === null
    ? []
    : section('What is measured', [
        `- ${Wording.text(measured)}`,
        ...line('more', `reflex show ${project}/measured`),
      ])

/** A part under its own name, or nothing when there is nothing in it. */
export const section = (name: string, lines: readonly string[]): readonly string[] =>
  lines.length === 0 ? [] : [`## ${name}`, '', ...lines, '']
