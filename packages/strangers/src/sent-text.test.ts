import { describe, expect, it } from 'vitest'
import { sentText } from './sent-text.ts'

const sent = (body: BodyInit | null) =>
  new Request('https://harbour.example', { method: 'POST', body })

/** The same bytes, one at a time. */
const inParts = (text: string) =>
  new ReadableStream<Uint8Array<ArrayBuffer>>({
    start: (parts) => {
      for (const byte of new TextEncoder().encode(text)) parts.enqueue(Uint8Array.of(byte))
      parts.close()
    },
  })

describe('the text of a request', () => {
  it('is whole when it has as many bytes as it may', async () => {
    expect(await sentText(sent('één'), 5)).toBe('één')
  })

  it('is none when it has one more', async () => {
    expect(await sentText(sent('één'), 4)).toBeNull()
  })

  it('is empty without a body', async () => {
    expect(await sentText(sent(null), 0)).toBe('')
  })

  it('is put together when it comes in parts, also within a letter', async () => {
    const request = new Request('https://harbour.example', {
      method: 'POST',
      body: inParts('één'),
      duplex: 'half',
    } as RequestInit)

    expect(await sentText(request, 5)).toBe('één')
  })
})
