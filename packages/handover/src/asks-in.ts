type Asking = {
  readonly origin: string
  /** The address that does not open, as it stands behind the origin. */
  readonly path: string
  /** Who asks, by their name and their number at GitHub. */
  readonly reader: { readonly name: string; readonly number: number }
}

/** What an address is in: the name of an account, or null where it names none. */
const accountIn = (path: string): string | null => {
  const [, account = ''] = path.replace(/[?#].*/, '').split('/')
  return account === '' || account === '_' ? null : account
}

/** What somebody sends to whoever can let them in, word for word. */
export const AsksIn = {
  accountIn,

  /** To somebody in the account, who sent the address, or else to whoever runs this Reflex. */
  by: ({ origin, path, reader: { name, number } }: Asking): string => {
    const account = accountIn(path)
    return account === null
      ? `Please let me open an account at ${origin}. My name at GitHub is ${name}, and my number there is ${number}. It goes into REFLEX_PEOPLE.`
      : AsksIn.intoAccount({ origin, path, account, name })
  },

  intoAccount: (asking: {
    readonly origin: string
    readonly path: string
    readonly account: string
    readonly name: string
  }): string =>
    `I cannot open ${asking.origin}${asking.path}. Please let me in: my name at GitHub is ${asking.name}, and people are let in at ${asking.origin}/${asking.account}#people`,
} as const
