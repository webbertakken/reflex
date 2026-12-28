/** The SHA-256 of a text in hexadecimal digits, as the command writes it. */
export const digestOf = async (text: string): Promise<string> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toHex()
