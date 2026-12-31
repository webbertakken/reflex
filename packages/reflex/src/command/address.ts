/**
 * A project, with its account where there is one, and within it a number, a month, a fault, a
 * measurement or a report. No project begins with a digit.
 */
const TASK =
  /^\/(?<project>(?:[^/]+\/)??[a-z][^/]*)\/(?<within>\d.*|(?:errors|measured|reports)\/.+)$/

/** A report, and which of its answers where that is said. */
const REPORT = /^\/(?:[^/]+\/)??[a-z][^/]*\/reports\/\d+(?:\/answers\/\d+)?$/

export const Address = {
  /** The path of the picture that somebody reported with, or that goes with an answer to them. */
  ofPicture: (path: string): string | null => (REPORT.test(path) ? `${path}/picture` : null),

  /** The path at which an agent acts on the task at this path, or null when no task is there. */
  ofAct: (path: string): string | null => {
    const { project, within } = TASK.exec(path)?.groups ?? {}
    return within === undefined ? null : `/${project}/queue/${within}`
  },
} as const
