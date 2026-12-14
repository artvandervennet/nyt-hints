import { expect, test } from 'vitest'
import { parsePage, unflatten } from '@/utils/devalue'

test('unflatten resolves indexes, shared values and tagged dates', () => {
  const flat = [{ a: 1, b: 2, when: 4 }, 'hello', [1, 3, -1], 7, ['Date', '2026-12-14T00:00:00.000Z']]
  expect(unflatten(flat)).toEqual({ a: 'hello', b: ['hello', 7, undefined], when: '2026-12-14T00:00:00.000Z' })
})

test('unflatten leaves a hole where the array had one', () => {
  const list = unflatten([[1, -2, 1], 'x']) as unknown[]
  expect(list).toHaveLength(3)
  expect(1 in list).toBe(false)
})

test('unflatten never sets __proto__ from the page', () => {
  const object = unflatten([JSON.parse('{"__proto__":1,"kept":1}'), 'value']) as Record<string, unknown>
  expect(object).toEqual({ kept: 'value' })
  expect(Object.getPrototypeOf(object)).toBe(Object.prototype)
})

test('unflatten refuses what is not devalue', () => {
  expect(() => unflatten([])).toThrow('Unexpected data format')
  expect(() => unflatten({})).toThrow('Unexpected data format')
  expect(() => unflatten([[5]])).toThrow('Unexpected data format')
})

test('parsePage skips nodes without data', () => {
  expect(parsePage({ nodes: [null, { type: 'skip' }, { type: 'data', data: [{ x: 1 }, 5] }] })).toEqual([{ x: 5 }])
  expect(() => parsePage({})).toThrow('Unexpected data format')
})
