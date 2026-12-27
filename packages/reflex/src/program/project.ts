export type ProjectAt = {
  /** What a person knows it by, such as `harbour`. */
  readonly name: string
  /** What tells it from every other one, such as `mona/harbour`: its account may be one of many. */
  readonly whole: string
}

/** The project that an address at Reflex is of, or null when that is no address of one. */
export const projectIn = (reflex: string): ProjectAt | null => {
  const words = (URL.parse(reflex)?.pathname ?? '').split('/').filter((word) => word !== '')
  const name = words.at(-1)
  return name === undefined ? null : { name, whole: words.join('/') }
}

/** The file that remembers what somebody answered for this project. */
export const fileOfAnswer = (
  project: string,
  {
    env,
    platform,
    home,
  }: {
    readonly env: { readonly [name: string]: string | undefined }
    readonly platform: string
    readonly home: string
  },
): string => {
  const ofSystem = platform === 'win32' ? env['APPDATA'] : env['XDG_CONFIG_HOME']
  return `${ofSystem ? ofSystem : `${home}/.config`}/reflex/${encodeURIComponent(project)}`
}
