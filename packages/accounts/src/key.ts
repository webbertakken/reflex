/** Whose a key is: the makers' own opens all of an account, and a site's lets it send as much as it has. */
export type KeyOf = 'makers' | 'sites'

/**
 * What an account shows to be let in: docs/specs/014-accounts/accounts.md, "Its keys". It begins
 * with what it is, so that whoever finds one somewhere knows what to take back.
 */
export const Key = {
  make: (of: KeyOf): string => `reflex-${of}-${crypto.getRandomValues(new Uint8Array(32)).toHex()}`,

  /** All that is ever kept of it. */
  digestOf: async (key: string): Promise<string> =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))).toHex(),
} as const
