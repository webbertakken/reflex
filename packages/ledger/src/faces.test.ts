import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const picture = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg"/>')}`

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish('{"users":"visits"}', 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  return kept
}

// docs/specs/010-places/face.md, "How it is kept"
describe('the face of a project', () => {
  it('is none until its makers hand one over, and then the last one', () => {
    const { face, takeFace } = open()
    expect(face()).toBeNull()

    expect(takeFace(JSON.stringify({ name: 'Harbour', picture }))).toEqual({ taken: true })
    expect(face()).toEqual({ name: 'Harbour', picture })
    takeFace('{"name":"The harbour"}')
    expect(face()).toEqual({ name: 'The harbour', picture: null })
  })

  it('stays what it was when another one is refused', () => {
    const { face, takeFace } = open()
    takeFace('{"name":"Harbour"}')

    expect(takeFace('{"name":""}')).toHaveProperty('refused')
    expect(face()?.name).toBe('Harbour')
  })
})
