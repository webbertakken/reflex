import { describe, expect, it } from 'vitest'
import { SharedNumber } from './shared-number.ts'

const sevenNumbers = async (project: string) =>
  Promise.all(
    Array.from({ length: 7 }, (_, index) =>
      SharedNumber.of(project, `github.com/studio/game-${index}`),
    ),
  )

describe('SharedNumber.of', () => {
  // counting.md, "The shared number": any change here makes every repository look new.
  it('gives a repository the same number for good', async () => {
    expect(await sevenNumbers('game-builder')).toEqual([14400, 1326, 5270, 9035, 7157, 4816, 11969])
  })

  it('gives one repository unrelated numbers in two projects', async () => {
    const [one, other] = [await sevenNumbers('game-builder'), await sevenNumbers('level-editor')]

    expect(one.filter((number, index) => number === other[index])).toEqual([])
  })

  it('stays between 1 and the last number', async () => {
    const numbers = await Promise.all(
      Array.from({ length: 300 }, (_, index) => SharedNumber.of('game-builder', `${index}`)),
    )

    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(1)
    expect(Math.max(...numbers)).toBeLessThanOrEqual(SharedNumber.last)
  })
})

describe('SharedNumber.fold', () => {
  it('keeps every number that fits', () => {
    expect([1, 2, 1024].map((number) => SharedNumber.fold(number, 1024))).toEqual([1, 2, 1024])
  })

  it('puts a larger number on one of the places', () => {
    expect([1025, 2048, 16_384].map((number) => SharedNumber.fold(number, 1024))).toEqual([
      1, 1024, 1024,
    ])
  })

  it('lands on the same place by way of a size in between', () => {
    const numbers = [1, 777, 5000, 12_345, 16_384]

    expect(
      numbers.map((number) => SharedNumber.fold(SharedNumber.fold(number, 4096), 512)),
    ).toEqual(numbers.map((number) => SharedNumber.fold(number, 512)))
  })
})
