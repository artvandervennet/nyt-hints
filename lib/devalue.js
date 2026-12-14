// Decoder for the payload SvelteKit serves at `<page>/__data.json`.
// Each node's `data` is a flat array in devalue's format: entry 0 is the root,
// and objects and arrays hold indexes into the same array instead of values.
(function (root) {
  'use strict';

  const HOLE = -2;

  function special(index) {
    switch (index) {
      case -3: return NaN;
      case -4: return Infinity;
      case -5: return -Infinity;
      case -6: return -0;
      default: return undefined; // -1 (undefined) and -2 (array hole)
    }
  }

  function unflatten(values) {
    if (typeof values === 'number') return special(values);
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error('Unexpected data format');
    }
    const hydrated = new Array(values.length);
    const done = new Array(values.length).fill(false);

    function hydrate(index) {
      if (typeof index !== 'number') throw new Error('Unexpected data format');
      if (index < 0) return special(index);
      if (index >= values.length) throw new Error('Unexpected data format');
      if (done[index]) return hydrated[index];
      done[index] = true;
      const value = values[index];

      if (!value || typeof value !== 'object') {
        hydrated[index] = value;
      } else if (Array.isArray(value)) {
        if (typeof value[0] === 'string') {
          hydrated[index] = hydrateTyped(index, value);
        } else {
          const arr = new Array(value.length);
          hydrated[index] = arr;
          for (let i = 0; i < value.length; i++) {
            if (value[i] !== HOLE) arr[i] = hydrate(value[i]);
          }
        }
      } else {
        const obj = {};
        hydrated[index] = obj;
        for (const key of Object.keys(value)) {
          if (key !== '__proto__') obj[key] = hydrate(value[key]);
        }
      }
      return hydrated[index];
    }

    // Arrays that start with a string are tagged values, e.g. ["Date", "2026-…"].
    function hydrateTyped(index, value) {
      switch (value[0]) {
        case 'Date':
        case 'BigInt':
          return value[1];
        case 'Set': {
          const arr = [];
          hydrated[index] = arr;
          for (let i = 1; i < value.length; i++) arr.push(hydrate(value[i]));
          return arr;
        }
        case 'Map': {
          const obj = {};
          hydrated[index] = obj;
          for (let i = 1; i < value.length; i += 2) {
            const key = String(hydrate(value[i]));
            if (key !== '__proto__') obj[key] = hydrate(value[i + 1]);
          }
          return obj;
        }
        case 'null': {
          const obj = {};
          hydrated[index] = obj;
          for (let i = 1; i < value.length; i += 2) {
            if (value[i] !== '__proto__') obj[value[i]] = hydrate(value[i + 1]);
          }
          return obj;
        }
        default:
          return null;
      }
    }

    return hydrate(0);
  }

  // Returns the decoded data nodes of a `__data.json` response.
  function parsePage(json) {
    if (!json || !Array.isArray(json.nodes)) throw new Error('Unexpected data format');
    const out = [];
    for (const node of json.nodes) {
      if (node && node.type === 'data' && Array.isArray(node.data)) {
        out.push(unflatten(node.data));
      }
    }
    return out;
  }

  root.NYTHints = root.NYTHints || {};
  root.NYTHints.unflatten = unflatten;
  root.NYTHints.parsePage = parsePage;
})(typeof globalThis !== 'undefined' ? globalThis : this);
