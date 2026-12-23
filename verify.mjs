import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import semver from 'semver'

import api, { satisfies } from './index.mjs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
assert.equal(require('./index.js'), api)
const bin = './cli.js'
function run(file, args, status = 0) {
  const result = spawnSync(file, args, { encoding: 'utf8' })
  assert.equal(
    result.status,
    status,
    JSON.stringify({ file, args, error: result.error, stderr: result.stderr }),
  )
  return result.stdout.trim()
}
const versions = [
  '0.0.0',
  '1.0.0-Z',
  '1.0.0-a',
  '1.0.0-alpha-1',
  '1.0.0-alpha1',
  '1.0.0-9007199254740992',
  '1.0.0-9007199254740993',
  '1.0.0-rc.2',
  '1.0.0-rc.10',
  '1.0.0',
  'v1.0.0+build.2',
  '2.1.111-beta.1',
  '2.1.111',
]
{
  for (const a of versions)
    for (const b of versions) {
      // Large numeric identifiers lose precision in some JS implementations.
      const expected =
        a.includes('9007199') && b.includes('9007199')
          ? Math.sign(a.localeCompare(b))
          : semver.compare(a, b)
      assert.equal(api.compare(a, b), expected)
    }
  for (const invalid of [
    '',
    '1',
    'v',
    '01.0.0',
    '1.2.3-01',
    '1.2.3+',
    '1.2.3.4',
    '1.2.3-α',
  ]) {
    run(bin, ['valid', invalid], 2)
    run(bin, ['max', '1.0.0', invalid], 2)
  }
  run(bin, ['newer', 'v1.0.0', '1.0.0-rc.1'])
  run(bin, ['newer', '1.0.0+new', 'v1.0.0+old'], 1)
  run(bin, ['newer', '1.0.0', '2.0.0'], 1)
  run(bin, ['newer', '1.0.0'], 2)
  assert.equal(run(bin, ['max', ...versions]), '2.1.111')
  assert.equal(run(bin, ['valid', 'v1.2.3+abc']), '1.2.3+abc')
  assert.equal(run(bin, ['compare', '1.2.3', '1.2.4']), '-1')
  assert.equal(
    run(bin, ['-i', 'premajor', '--preid=beta', '1.0.0']),
    '2.0.0-beta.0',
  )
  assert.equal(run(bin, ['-r', '^1.0.0', '1.2.3', '2.0.0']), '1.2.3')
  assert.equal(run(bin, ['-c', '--rtl', '1.2.3.4']), '2.3.4')
  for (const x of ['0', '1', '9', '99', '100', '9007199254740991']) {
    for (const y of ['0', '1', '10', '99']) {
      for (const z of ['0', '1', '99']) {
        for (const suffix of ['', '-alpha.1', '-0', '+abc']) {
          const v = [x, y, z].join('.') + suffix
          for (const t of api.RELEASE_TYPES)
            assert.equal(api.inc(v, t), semver.inc(v, t), v + ' ' + t)
          for (const r of [
            '^1.0.0',
            '>1.0 <2',
            '1 - 2',
            '1.x || 9.x',
            '*',
            '~1.1.1',
            '^22.16 || ^23.11 || >=24.10',
          ])
            assert.equal(satisfies(v, r), semver.satisfies(v, r))
        }
      }
    }
  }
  console.log('Version, range, CLI and import checks passed')
}
