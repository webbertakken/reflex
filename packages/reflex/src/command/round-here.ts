/** Asks git something in the folder of the project, and gives null when it cannot say. */
export type Git = (...words: readonly string[]) => Promise<string | null>

type Told = Readonly<Record<string, unknown>>

/** What is known of where and when this runs. */
export type Here = {
  readonly git: Git
  readonly env: Readonly<Record<string, string | undefined>>
  readonly now: number
}

/** What the makers wrote as rounds, with all that this machine knows of them. */
export type RoundsHere = {
  readonly rounds: readonly Told[]
  /** What whoever measures should know of them. */
  readonly beware: readonly string[]
}

const isTold = (value: unknown): value is Told =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isWord = (value: unknown): value is string => typeof value === 'string'

/** The main branch as its server has it, or null when git does not know of any. */
const mainOf = async (git: Git): Promise<string | null> => {
  const named = await git('symbolic-ref', '--short', 'refs/remotes/origin/HEAD')
  if (named !== null) return named
  for (const name of ['origin/main', 'origin/master']) {
    if ((await git('rev-parse', '--verify', '--quiet', name)) !== null) return name
  }
  return null
}

/** What git knows of a commit. */
const commitsBy = (git: Git, main: string | null, isWhole: boolean) => async (commit: string) => {
  const committed = await git('show', '-s', '--format=%cI', commit)
  const nth = isWhole ? await git('rev-list', '--first-parent', '--count', commit) : null
  const isOnMain =
    main !== null && (await git('merge-base', '--is-ancestor', commit, main)) !== null
  return {
    ...(committed === null ? {} : { committed }),
    ...(nth === null ? {} : { nth: Number(nth) }),
    pushed: isOnMain,
  }
}

const linkOf = (env: Here['env']): Told => {
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repository, GITHUB_RUN_ID: run } = env
  return server && repository && run ? { link: `${server}/${repository}/actions/runs/${run}` } : {}
}

/**
 * Adds what a round has to tell besides what was measured: docs/specs/015-measurements/measurements.md.
 * What its file says stands. A list is history, so its rounds have to say which commit and when.
 */
export const roundsHere = async (
  written: unknown,
  { git, env, now }: Here,
): Promise<RoundsHere | null> => {
  const all = Array.isArray(written) ? written : [written]
  if (all.length === 0 || !all.every(isTold)) return null

  const [isShallow, main] = [
    (await git('rev-parse', '--is-shallow-repository')) === 'true',
    await mainOf(git),
  ]
  const knownOf = commitsBy(git, main, !isShallow)

  if (Array.isArray(written)) {
    const rounds = []
    for (const told of all) {
      rounds.push({ ...(isWord(told['commit']) && (await knownOf(told['commit']))), ...told })
    }
    return { rounds, beware: [] }
  }

  const [told = {}] = all
  const named = isWord(told['commit']) ? told['commit'] : null
  const commit = named ?? (await git('rev-parse', 'HEAD'))
  const known = commit === null ? {} : { commit, ...(await knownOf(commit)) }
  // A commit that the file names may have been measured long ago: what changed here since says nothing of it.
  const isChanged =
    named === null && (await git('status', '--porcelain', '--untracked-files=no')) !== ''
  const round: Told = {
    ...known,
    ...(isChanged && { pushed: false }),
    at: new Date(now).toISOString(),
    by: env['CI'] ? 'workflow' : 'hand',
    ...linkOf(env),
    ...told,
  }
  return {
    rounds: [round],
    beware: [
      ...(isShallow
        ? ['Git has only a part of the history here, so nobody can count the commits in between.']
        : []),
      ...(round['pushed'] === false
        ? [
            'This is no commit of the main branch as it is, so its round shows and counts for nothing.',
          ]
        : []),
    ],
  }
}
