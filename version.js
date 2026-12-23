'use strict'
const fs = require('node:fs')
const wasm = new WebAssembly.Instance(
  new WebAssembly.Module(fs.readFileSync(__dirname + '/bloodver.wasm')),
).exports
wasm.__wasm_call_ctors?.()
const ptr = wasm.blood_alloc(4096, 16) >>> 0
if (!ptr) throw Error('Blood allocation failed')
let scratch = new Uint8Array(wasm.memory.buffer, ptr, 4096)
function write(s, offset = 0) {
  if (!scratch.byteLength)
    scratch = new Uint8Array(wasm.memory.buffer, ptr, 4096)
  if (s.length <= 1024) {
    let i = 0
    for (; i < s.length; i++) {
      const c = s.charCodeAt(i)
      if (c > 127) break
      scratch[offset + i] = c
    }
    if (i === s.length) return i
  }
  const size = Buffer.byteLength(s)
  if (size > 1024) throw TypeError('Version too long')
  Buffer.from(wasm.memory.buffer, ptr + offset, size).write(s)
  return size
}
// Cache immutable canonical strings only. SemVer instances and their arrays are mutable.
const normalized = [new Map(), new Map()]
function canonical(raw, o) {
  if (typeof raw !== 'string' || raw.length > 256) return ''
  const length = wasm.bv_tag(ptr, write(raw))
  if (length) return length === raw.length ? raw : raw.slice(1)
  const cache = normalized[+!!o?.loose]
  const hit = cache.get(raw)
  if (hit !== undefined) return hit
  const value = run(0, raw.trim(), o)
  if (cache.size >= 512) cache.delete(cache.keys().next().value)
  cache.set(raw, value)
  return value
}
function required(v, o) {
  if (v instanceof SemVer) return v.version
  const result = canonical(v, o)
  if (!result) throw TypeError('Invalid Version: ' + v)
  const i = result.indexOf('+')
  return i < 0 ? result : result.slice(0, i)
}
function precedence(a, b) {
  return wasm.bv_compare(ptr, write(a), ptr + 1024, write(b, 1024))
}
function run(op, s, o) {
  const n = wasm.bv_run(
    op,
    ptr,
    write(s),
    +!!o.loose + 2 * !!o.includePrerelease,
    ptr + 1024,
    3072,
  )
  if (n > 3072) throw RangeError('SemVer output overflow')
  return Buffer.from(wasm.memory.buffer, ptr + 1024, n).toString()
}
const options = (o) =>
  o && typeof o === 'object' ? o : o ? { loose: true } : {}
const compareIdentifiers = (a, b) => {
  const x = /^\d+$/.test(a),
    y = /^\d+$/.test(b)
  if (x !== y) return x ? -1 : 1
  if (x) {
    a = Number(a)
    b = Number(b)
  }
  return a === b ? 0 : a < b ? -1 : 1
}
const rcompareIdentifiers = (a, b) => compareIdentifiers(b, a)
function list(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const c = compareIdentifiers(a[i], b[i])
    if (c) return c
  }
  return Math.sign(a.length - b.length)
}
const main = (v) => [v.major, v.minor, v.patch]
class SemVer {
  constructor(raw, o) {
    this.options = options(o)
    this.loose = !!this.options.loose
    this.includePrerelease = !!this.options.includePrerelease
    if (raw instanceof SemVer) {
      if (
        this.loose === raw.loose &&
        this.includePrerelease === raw.includePrerelease
      )
        return raw
      raw = raw.version
    }
    if (typeof raw !== 'string')
      throw TypeError(
        'Invalid version. Must be a string. Got type "' + typeof raw + '".',
      )
    if (raw.length > 256)
      throw TypeError('version is longer than 256 characters')
    const value = canonical(raw, this)
    if (!value) throw TypeError('Invalid Version: ' + raw)
    this.raw = raw
    const plus = value.indexOf('+')
    const v = plus < 0 ? value : value.slice(0, plus)
    this.build = plus < 0 ? [] : value.slice(plus + 1).split('.')
    const dash = v.indexOf('-')
    const first = v.indexOf('.'),
      second = v.indexOf('.', first + 1)
    this.major = Number(v.slice(0, first))
    this.minor = Number(v.slice(first + 1, second))
    this.patch = Number(v.slice(second + 1, dash < 0 ? v.length : dash))
    this.prerelease =
      dash < 0
        ? []
        : v
            .slice(dash + 1)
            .split('.')
            .map((id) =>
              /^\d+$/.test(id) && +id < Number.MAX_SAFE_INTEGER ? +id : id,
            )
    this.version = v
  }
  format() {
    return (this.version =
      main(this).join('.') +
      (this.prerelease.length ? '-' + this.prerelease.join('.') : ''))
  }
  toString() {
    return this.version
  }
  compare(v) {
    const other = v instanceof SemVer ? v : new SemVer(v, this.options)
    return wasm.bv_compare(
      ptr,
      write(this.version),
      ptr + 1024,
      write(other.version, 1024),
    )
  }
  compareMain(v) {
    return list(main(this), main(new SemVer(v, this.options)))
  }
  comparePre(v) {
    const a = this.prerelease,
      b = new SemVer(v, this.options).prerelease
    return a.length && b.length ? list(a, b) : Math.sign(b.length - a.length)
  }
  compareBuild(v) {
    return list(
      this.build,
      (v instanceof SemVer ? v : new SemVer(v, this.options)).build,
    )
  }
  inc(type, id, base) {
    if (type.startsWith('pre')) {
      if (!id && base === false)
        throw Error('invalid increment argument: identifier is empty')
      if (
        id &&
        !run(0, '0.0.0-' + id, this)
          .split('+')[0]
          .endsWith('-' + id)
      )
        throw Error('invalid identifier: ' + id)
    }
    const value = run(
      2,
      [
        this.version,
        type,
        id || '',
        base === false ? '' : Number(base) ? '1' : '0',
      ].join('|'),
      this,
    )
    if (!value) {
      if (type === 'release')
        throw Error('version ' + this.raw + ' is not a prerelease')
      if (base === false && id === this.prerelease.join('.'))
        throw Error('invalid increment argument: identifier already exists')
      throw Error('invalid increment argument: ' + type)
    }
    const updated = new SemVer(value, this.options)
    this.major = updated.major
    this.minor = updated.minor
    this.patch = updated.patch
    this.prerelease = updated.prerelease
    this.raw =
      this.format() + (this.build.length ? '+' + this.build.join('.') : '')
    return this
  }
}
function parse(v, o, strict) {
  if (v instanceof SemVer) return v
  try {
    return new SemVer(v, o)
  } catch (e) {
    if (strict) throw e
    return null
  }
}
function valid(v, o) {
  if (v instanceof SemVer) return v.version
  const value = canonical(v, options(o))
  if (!value) return null
  const i = value.indexOf('+')
  return i < 0 ? value : value.slice(0, i)
}
const clean = (v, o) => valid(v.trim().replace(/^[=v]+/, ''), o)
const prerelease = (v, o) => {
  const a = parse(v, o)?.prerelease
  return a?.length ? a : null
}
function inc(v, t, o, id, base) {
  if (typeof o === 'string') {
    base = id
    id = o
    o = undefined
  }
  if (
    ![
      'major',
      'minor',
      'patch',
      'premajor',
      'preminor',
      'prepatch',
      'prerelease',
      'release',
      'pre',
    ].includes(t)
  )
    return null
  const flags = options(o)
  const input = valid(v, flags)
  if (!input) return null
  if (
    t.startsWith('pre') &&
    ((!id && base === false) ||
      (id &&
        (!/^[a-zA-Z0-9.-]+$/.test(id) || !canonical('0.0.0-' + id, flags))))
  )
    return null
  const level = t === 'major' ? 0 : t === 'minor' ? 1 : t === 'patch' ? 2 : -1
  if (level >= 0) {
    const n = wasm.bv_release(ptr, write(input), level, ptr + 1024, 1024)
    if (n) return Buffer.from(wasm.memory.buffer, ptr + 1024, n).toString()
  }
  return (
    run(
      2,
      [input, t, id || '', base === false ? '' : Number(base) ? '1' : '0'].join(
        '|',
      ),
      flags,
    ) || null
  )
}
const RELEASE_TYPES = [
  'major',
  'premajor',
  'minor',
  'preminor',
  'patch',
  'prepatch',
  'prerelease',
]
function truncate(v, t, o) {
  if (!RELEASE_TYPES.includes(t)) return null
  const a = parse(v instanceof SemVer ? v.version : v, o)
  if (!a) return null
  if (t.startsWith('pre')) return a.version
  a.prerelease = []
  if (t === 'major') a.minor = 0
  if (t !== 'patch') a.patch = 0
  return a.format()
}
function diff(x, y) {
  let a = parse(x, null, true),
    b = parse(y, null, true)
  const c = a.compare(b)
  if (!c) return null
  if (c > 0) [a, b] = [b, a]
  const prefix = b.prerelease.length ? 'pre' : ''
  if (!prefix && a.prerelease.length) {
    if (!a.minor && !a.patch) return 'major'
    if (!a.compareMain(b)) return a.patch ? 'patch' : 'minor'
  }
  for (const k of ['major', 'minor', 'patch'])
    if (a[k] !== b[k]) return prefix + k
  return 'prerelease'
}
function coerce(v, o = {}) {
  if (v instanceof SemVer) return v
  if (typeof v === 'number') v = String(v)
  if (typeof v !== 'string') return null
  const suffix = o?.includePrerelease
    ? '(-[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?(\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?'
    : ''
  const re = new RegExp(
    '(?<!\\d)(\\d{1,16})(?:\\.(\\d{1,16}))?(?:\\.(\\d{1,16}))?' +
      suffix +
      '(?!\\d)',
    'g',
  )
  let best, m
  while ((m = re.exec(v))) {
    if (!best || re.lastIndex > best.index + best[0].length) best = m
    if (!o?.rtl || re.lastIndex === v.length) break
    re.lastIndex = m.index + m[1].length
  }
  return best
    ? parse(
        [best[1], best[2] || 0, best[3] || 0].join('.') +
          (best[4] || '') +
          (best[5] || ''),
        o,
      )
    : null
}
function compare(a, b, o) {
  const flags = options(o)
  return precedence(required(a, flags), required(b, flags))
}
const compareBuild = (a, b, o) =>
  compare(a, b, o) || new SemVer(a, o).compareBuild(b)
const api = {
  SemVer,
  parse,
  valid,
  clean,
  prerelease,
  inc,
  diff,
  truncate,
  coerce,
  compare,
  compareBuild,
  compareIdentifiers,
  rcompareIdentifiers,
  RELEASE_TYPES,
  SEMVER_SPEC_VERSION: '2.0.0',
  rcompare: (a, b, o) => compare(b, a, o),
  compareLoose: (a, b) => compare(a, b, true),
  sort: (a, o) => a.sort((x, y) => compareBuild(x, y, o)),
  rsort: (a, o) => a.sort((x, y) => compareBuild(y, x, o)),
}
for (const k of ['major', 'minor', 'patch'])
  api[k] = (v, o) => new SemVer(v, o)[k]
const ops = {
  '': (c) => !c,
  '=': (c) => !c,
  '==': (c) => !c,
  '!=': (c) => !!c,
  '>': (c) => c > 0,
  '>=': (c) => c >= 0,
  '<': (c) => c < 0,
  '<=': (c) => c <= 0,
}
api.cmp = (a, op, b, o) => {
  if (op === '===' || op === '!==')
    return (
      ((typeof a === 'object' ? a.version : a) ===
        (typeof b === 'object' ? b.version : b)) ===
      (op === '===')
    )
  if (!Object.hasOwn(ops, op)) throw TypeError('Invalid operator: ' + op)
  return ops[op](compare(a, b, o))
}
for (const [k, op] of Object.entries({
  gt: '>',
  lt: '<',
  gte: '>=',
  lte: '<=',
  eq: '=',
  neq: '!=',
}))
  api[k] = (a, b, o) => api.cmp(a, op, b, o)
function testGroup(v, expr, include) {
  return !!wasm.bv_test(ptr, write(v), ptr + 1024, write(expr, 1024), +include)
}
module.exports = { api, run, options, testGroup }
