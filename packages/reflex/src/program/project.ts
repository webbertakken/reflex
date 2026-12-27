/** The name of the project in its address at Reflex, or null when that is no address of one. */
export const projectIn = (reflex: string): string | null => {
  const name = URL.parse(reflex)
    ?.pathname.split('/')
    .findLast((word) => word !== '')
  return name === undefined ? null : decodeURIComponent(name)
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
