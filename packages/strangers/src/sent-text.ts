/** The words of a request, or null when there are too many: what it says of its own size is not believed. */
export const sentText = async ({ body }: Request, mostBytes: number): Promise<string | null> => {
  const decoder = new TextDecoder()
  let [words, size] = ['', 0]

  for await (const bytes of body ?? []) {
    size += bytes.length
    if (size > mostBytes) return null
    words += decoder.decode(bytes, { stream: true })
  }
  return words + decoder.decode()
}
