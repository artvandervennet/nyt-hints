// Decodes what SvelteKit serves at `<page>/__data.json`.
// Each node's `data` is a flat array in devalue's format: entry 0 is the root, and objects and arrays hold indexes into the same array instead of values.

const HOLE = -2
const BAD_FORMAT = 'Unexpected data format'

function special(index: number): number | undefined {
  switch (index) {
    case -3: return Number.NaN
    case -4: return Infinity
    case -5: return -Infinity
    case -6: return -0
    default: return undefined // -1 is undefined and -2 a hole in an array
  }
}

export function unflatten(values: unknown): unknown {
  if (typeof values === 'number') return special(values)
  if (!Array.isArray(values) || values.length === 0) throw new Error(BAD_FORMAT)

  const flat: unknown[] = values
  const hydrated = new Array<unknown>(flat.length)
  const done = new Array<boolean>(flat.length).fill(false)

  function hydrate(index: unknown): unknown {
    if (typeof index !== 'number') throw new Error(BAD_FORMAT)
    if (index < 0) return special(index)
    if (index >= flat.length) throw new Error(BAD_FORMAT)
    if (done[index]) return hydrated[index]
    done[index] = true
    const value = flat[index]

    if (!value || typeof value !== 'object') {
      hydrated[index] = value
    }
    else if (Array.isArray(value)) {
      if (typeof value[0] === 'string') {
        hydrated[index] = hydrateTagged(index, value)
      }
      else {
        const list = new Array<unknown>(value.length)
        hydrated[index] = list
        for (let i = 0; i < value.length; i++) {
          if (value[i] !== HOLE) list[i] = hydrate(value[i])
        }
      }
    }
    else {
      const object: Record<string, unknown> = {}
      hydrated[index] = object
      for (const [key, at] of Object.entries(value)) {
        if (key !== '__proto__') object[key] = hydrate(at)
      }
    }
    return hydrated[index]
  }

  // An array that starts with a string is a tagged value, such as ["Date", "2026-…"].
  function hydrateTagged(index: number, value: unknown[]): unknown {
    switch (value[0]) {
      case 'Date':
      case 'BigInt':
        return value[1]
      case 'Set': {
        const list: unknown[] = []
        hydrated[index] = list
        for (let i = 1; i < value.length; i++) list.push(hydrate(value[i]))
        return list
      }
      case 'Map': {
        const object: Record<string, unknown> = {}
        hydrated[index] = object
        for (let i = 1; i < value.length; i += 2) {
          const key = String(hydrate(value[i]))
          if (key !== '__proto__') object[key] = hydrate(value[i + 1])
        }
        return object
      }
      case 'null': {
        const object: Record<string, unknown> = {}
        hydrated[index] = object
        for (let i = 1; i < value.length; i += 2) {
          const key = String(value[i])
          if (key !== '__proto__') object[key] = hydrate(value[i + 1])
        }
        return object
      }
      default:
        return null
    }
  }

  return hydrate(0)
}

/** The decoded data nodes of a `__data.json` response. */
export function parsePage(json: unknown): unknown[] {
  const nodes = (json as { nodes?: unknown } | null)?.nodes
  if (!Array.isArray(nodes)) throw new Error(BAD_FORMAT)
  const out: unknown[] = []
  for (const node of nodes) {
    if (node && node.type === 'data' && Array.isArray(node.data)) out.push(unflatten(node.data))
  }
  return out
}
