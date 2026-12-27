/** With a scheme, as in `ssh://git@host:22/owner/name`. A file is on no network. */
const WITH_SCHEME = /^(?:https?|git|ssh|git\+ssh):\/\/(?:[^@/]*@)?([^:/]+)(?::\d+)?\/(.+)$/i

/** As git itself writes it, `git@host:owner/name`. One letter is a disk of Windows, and no host. */
const WITHOUT_SCHEME = /^(?:[^@/\\:]*@)?([^:/\\]{2,}):(?!\/\/)([^\\].*)$/

/** A repository at one of these hosts has several addresses, which all become that of the web. */
const TO_THE_WEB: readonly (readonly [RegExp, string])[] = [
  [/^www\./, ''],
  // For whoever is kept from the port of SSH.
  [/^ssh\.(github\.com)\//, '$1/'],
  [/^altssh\.(gitlab\.com|bitbucket\.org)\//, '$1/'],
  // What somebody with several accounts calls the host in the settings of their own SSH.
  [/^(github|gitlab)(?:\.com)?(?:[-_][^./]*)?\//, '$1.com/'],
  [/^bitbucket(?:\.org)?(?:[-_][^./]*)?\//, 'bitbucket.org/'],
  [
    /^(?:ssh\.dev\.azure|vs-ssh\.visualstudio)\.com\/v3\/([^/]+)\/([^/]+)\//,
    'dev.azure.com/$1/$2/_git/',
  ],
  [/^([^./]+)\.visualstudio\.com\/(?:defaultcollection\/)?/, 'dev.azure.com/$1/'],
  // There a repository with the name of its project may leave that out.
  [/^(dev\.azure\.com\/[^/]+)\/_git\/([^/]+)$/, '$1/$2/_git/$2'],
]

const forward = (path: string): string =>
  path.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase()

/**
 * What the shared number of a repository is worked out from, on its own machine. Fixed for good: any
 * change makes repositories look new. docs/specs/009-sending/tool.md, "The address of a repository".
 */
export const Repository = {
  /** `github.com/owner/name`, however git was told of it, or null when it is on no network. */
  address: (remote: string): string | null => {
    const [, host, path] =
      WITH_SCHEME.exec(remote.trim()) ?? WITHOUT_SCHEME.exec(remote.trim()) ?? []
    const name = path?.replaceAll(/^\/+|\/+$/g, '').replace(/\.git$/i, '')
    if (!host || !name) return null
    const written = `${host}/${name}`.toLowerCase()
    return TO_THE_WEB.reduce((address, [other, web]) => address.replace(other, web), written)
  },

  /** That of a folder in it, or null when it lies outside. */
  folder: (address: string, root: string, at: string): string | null => {
    const [from, to] = [forward(root), forward(at)]
    if (to === from) return address
    return to.startsWith(`${from}/`) ? `${address}${to.slice(from.length)}` : null
  },
} as const
