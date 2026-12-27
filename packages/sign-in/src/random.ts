const hexOf = (bytes: Uint8Array): string =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')

/** 32 random bytes, which nobody can guess. */
export const randomWord = (): string => hexOf(crypto.getRandomValues(new Uint8Array(32)))

export const digestOf = async (word: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(word)))

export const hexDigestOf = async (word: string): Promise<string> => hexOf(await digestOf(word))
