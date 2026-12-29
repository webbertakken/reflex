/**
 * A project, with its account where there is one, and within it a number, a month, a fault or a
 * measurement. No project begins with a digit.
 */
const TASK = /^\/(?<project>(?:[^/]+\/)??[a-z][^/]*)\/(?<within>\d.*|(?:errors|measured)\/.+)$/

export const Address = {
  /** The path at which an agent acts on the task at this path, or null when no task is there. */
  ofAct: (path: string): string | null => {
    const { project, within } = TASK.exec(path)?.groups ?? {}
    return within === undefined ? null : `/${project}/queue/${within}`
  },
} as const
