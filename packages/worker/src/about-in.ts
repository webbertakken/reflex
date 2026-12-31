import { FactAt } from '@reflex/ledger'
import type { AboutTask } from './project-inside.ts'

const NUMBER = /^[1-9]\d{0,14}$/
const REPORT = /^reports\/(?<number>[1-9]\d{0,14})$/

/** What an address within a project is about. */
export const AboutIn = {
  /** A problem, a fact or a report, each of which can have a task. */
  task: (within: string): AboutTask | null => {
    if (NUMBER.test(within)) return Number(within)
    const report = REPORT.exec(within)?.groups?.['number']
    return report === undefined ? FactAt.read(within) : { report: Number(report) }
  },

  isReport: (about: AboutTask): about is Extract<AboutTask, { readonly report: number }> =>
    typeof about === 'object' && 'report' in about,
} as const
