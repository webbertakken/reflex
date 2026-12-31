/**
 * What Reflex left out of a message that it took, or null when it took all of it. Whoever answers
 * at a wrong address may say anything, and none of that belongs in a log.
 */
export const leftOutIn = ({ status }: Pick<Response, 'status'>, words: string): string | null =>
  status === 200 && words.startsWith('Left out: ') ? words : null
