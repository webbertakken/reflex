/** With a scheme, as in `ssh://git@host:22/owner/name`. A file is on no network. */
const WITH_SCHEME = /^(?:https?|git|ssh|git\+ssh):\/\/(?:[^@/]*@)?([^:/]+)(?::\d+)?\/(.+)$/i

/** As git itself writes it, `git@host:owner/name`. One letter is a disk of Windows, and no host. */
const WITHOUT_SCHEME = /^(?:[^@/\\:]*@)?([^:/\\]{2,}):([^/\\].*)$/

const forward = (path: string): string => path.replaceAll('\\', '/').replace(/\/+$/, '')

/**
 * What the shared number of a project is worked out from, on its own machine. Fixed for good: any
 * change makes projects look new. docs/specs/009-sending/tool.md, "The address of a repository".
 */
export const Repository = {
  /** `github.com/owner/name`, however git was told of it, or null when it is on no network. */
  address: (remote: string): string | null => {
    const [, host, path] =
      WITH_SCHEME.exec(remote.trim()) ?? WITHOUT_SCHEME.exec(remote.trim()) ?? []
    if (host === undefined || path === undefined) return null
    return `${host}/${path.replace(/\/+$/, '').replace(/\.git$/i, '')}`.toLowerCase()
  },

  /** That of a folder in it, or null when it lies outside. */
  folder: (address: string, root: string, at: string): string | null => {
    const [from, to] = [forward(root), forward(at)]
    if (to === from) return address
    return to.startsWith(`${from}/`) ? `${address}${to.slice(from.length)}` : null
  },
} as const
