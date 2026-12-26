/** What a program runs on, as Node and Bun say it. */
export type Runtime = {
  readonly platform: string
  /** The number of the system's core, as `os.release()` gives it. */
  readonly release: string
  readonly versions: { readonly node?: string | undefined; readonly bun?: string | undefined }
}

const SYSTEMS: { readonly [platform: string]: string } = {
  linux: 'linux',
  darwin: 'macos',
  win32: 'windows',
}

/** The first number of macOS, which is not that of its core: https://en.wikipedia.org/wiki/Darwin_(operating_system) */
const macos = (core: number): string => String(core < 25 ? core - 9 : core + 1)

/** Its number alone, for behind it stands who built it. */
const versionOf = (platform: string, release: string): string | null => {
  const [number] = /^\d+(?:\.\d+){0,2}/.exec(release) ?? []
  if (number === undefined) return null
  return platform === 'darwin' ? macos(Number.parseInt(number, 10)) : number
}

/** The platforms that a program knows of itself. */
export const PLATFORMS = ['linux', 'macos', 'windows', 'node', 'bun'] as const

export const RunsOn = {
  /** What an error ran on, as far as the vocabulary has it. */
  of: (
    { platform, release, versions }: Runtime,
    platforms: readonly string[],
  ): { readonly [platform: string]: string | null } => {
    const system = SYSTEMS[platform]
    const all: readonly (readonly [string | undefined, string | null])[] = [
      [system, versionOf(platform, release)],
      versions.bun === undefined ? ['node', versions.node ?? null] : ['bun', versions.bun],
    ]
    return Object.fromEntries(
      all.flatMap(([name, version]) =>
        name !== undefined && platforms.includes(name) ? [[name, version]] : [],
      ),
    )
  },
} as const
