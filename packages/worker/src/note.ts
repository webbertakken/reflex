/** Something that Reflex writes down about itself. No word of a stranger is ever in it. */
export type Noted = {
  readonly level: 'info' | 'warn' | 'error'
  readonly what: string
  readonly product?: string
  readonly why?: string
}

/** Writes it down where whoever runs this Reflex reads what it says. */
export const note = ({ level, ...noted }: Noted): void => {
  console[level](JSON.stringify(noted))
}
