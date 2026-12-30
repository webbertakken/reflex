import type { Noted } from '@reflex/strangers'
import { whyOf } from './why-of.ts'

/** Pieces of a text as bytes, each made once somebody reads that far, so that few are there at once. */
export const streamOf = (
  pieces: Iterator<string>,
  note: (noted: Noted) => void,
): ReadableStream<Uint8Array<ArrayBuffer>> => {
  const encoder = new TextEncoder()

  return new ReadableStream({
    type: 'bytes',
    pull: (controller) => {
      try {
        const piece = pieces.next()
        if (piece.done !== true) {
          controller.enqueue(encoder.encode(piece.value))
          return
        }
        controller.close()
        // Whoever reads into bytes of their own waits for an answer still.
        controller.byobRequest?.respond(0)
      } catch (error) {
        note({ level: 'error', what: 'a text broke off halfway', why: whyOf(error) })
        controller.error(error)
      }
    },
  })
}
