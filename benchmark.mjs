import bloodver from './index.mjs'
import semver from 'semver'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
for (const mode of ['small', 'distinct', 'tags']) {
  const count = mode === 'small' ? 256 : 10000
  console.log(mode, count, 'distinct inputs')
  const versions = Array.from({ length: count }, (_, i) =>
    mode === 'tags'
      ? 'v' +
        (i % 5) +
        '.' +
        i +
        '.9' +
        (i % 3 ? '' : '-beta.1') +
        '+build.' +
        i
      : '1.' + i + '.3' + (i % 4 ? '' : '-rc.2'),
  )
  const range = '^1.12.0 || >=2.0.0'
  for (const [name, fn] of Object.entries({
    valid: (api, v) => api.valid(v).length,
    compare: (api, v) => api.compare(v, '1.100.3'),
    satisfies: (api, v) => Number(api.satisfies(v, range)),
    inc: (api, v) => api.inc(v, 'minor').length,
  })) {
    const times = [[], []]
    for (let round = 0; round < 12; round++) {
      const sums = []
      for (const j of [round % 2, 1 - (round % 2)]) {
        const api = [bloodver, semver][j]
        let sum = 0
        const start = performance.now()
        for (let i = 0; i < 10000; i++) sum += fn(api, versions[i % count])
        const ms = performance.now() - start
        if (round >= 3) times[j].push(ms)
        sums.push(sum)
      }
      assert.equal(sums[0], sums[1])
    }
    const [bv, js] = times.map((a) => a.sort((x, y) => x - y)[4])
    console.log(
      name,
      'Bloodver',
      bv.toFixed(2),
      'ms, semver',
      js.toFixed(2),
      'ms per 10,000 calls',
    )
  }
}

// Construct fresh ranges separately from testing a hot predicate.
for (const [label, call] of [
  ['parse', (api, i) => api.parse('1.' + i + '.3').minor],
  ['new Range', (api, i) => new api.Range('^1.' + i + '.3').range.length],
]) {
  const times = [[], []]
  for (let round = 0; round < 12; round++) {
    const sums = []
    for (const j of [round % 2, 1 - (round % 2)]) {
      const api = [bloodver, semver][j]
      let sum = 0
      const start = performance.now()
      for (let i = 0; i < 10000; i++) sum += call(api, i)
      const ms = performance.now() - start
      if (round >= 3) times[j].push(ms)
      sums.push(sum)
    }
    assert.equal(sums[0], sums[1])
  }
  const [bv, js] = times.map((a) => a.sort((x, y) => x - y)[4])
  console.log(
    label,
    'Bloodver',
    bv.toFixed(2),
    'ms, semver',
    js.toFixed(2),
    'ms per 10,000 calls',
  )
}
