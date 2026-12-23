'use strict'
const { api, run, options, testGroup } = require('./version')
const { SemVer, cmp, compare, parse, gt, lt } = api
const ANY = Symbol('SemVer ANY')
class Comparator {
  static get ANY() {
    return ANY
  }
  constructor(s, o) {
    this.options = options(o)
    this.loose = !!this.options.loose
    if (s instanceof Comparator) {
      if (s.loose === this.loose) return s
      s = s.value
    }
    const m = /^(<=|>=|<|>|=)?\s*(.*)$/.exec(s.trim())
    this.operator = m[1] === '=' ? '' : m[1] || ''
    this.semver = m[2] ? parse(m[2], this.options) : s.trim() ? null : ANY
    if (!this.semver) throw TypeError('Invalid comparator: ' + s)
    this.value = this.semver === ANY ? '' : this.operator + this.semver.version
  }
  toString() {
    return this.value
  }
  test(v) {
    if (this.semver === ANY || v === ANY) return true
    if (typeof v === 'string') {
      v = parse(v, this.options)
      if (!v) return false
    }
    return cmp(v, this.operator, this.semver, this.options)
  }
  intersects(other, o) {
    if (!(other instanceof Comparator))
      throw TypeError('a Comparator is required')
    if (!this.operator)
      return !this.value || new Range(other.value, o).test(this.semver)
    if (!other.operator)
      return !other.value || new Range(this.value, o).test(other.semver)
    if (
      [this, other].some((c) =>
        options(o).includePrerelease
          ? c.value === '<0.0.0-0'
          : c.value.startsWith('<0.0.0'),
      )
    )
      return false
    if (this.operator[0] === other.operator[0]) return true
    const [l, h] = this.operator[0] === '>' ? [this, other] : [other, this]
    return (
      lt(l.semver, h.semver) ||
      (l.operator === '>=' &&
        h.operator === '<=' &&
        l.semver.version === h.semver.version)
    )
  }
}
const any = (c) => c.semver === ANY
function accepts(group, v, o) {
  const expr = group.join(' ')
  if (expr.length <= 1024)
    return testGroup(v.version, expr, o.includePrerelease)
  if (!(v instanceof SemVer)) v = new SemVer(v.version)
  if (!group.every((c) => c.test(v))) return false
  return (
    !v.prerelease.length ||
    o.includePrerelease ||
    group.some(
      (c) => !any(c) && c.semver.prerelease.length && !v.compareMain(c.semver),
    )
  )
}
function compatible(group, o) {
  return group.every((a, i) =>
    group.slice(0, i).every((b) => a.intersects(b, o)),
  )
}
const cache = new Map()
class Range {
  constructor(s, o) {
    this.options = options(o)
    this.loose = !!this.options.loose
    this.includePrerelease = !!this.options.includePrerelease
    if (s instanceof Range) {
      if (
        this.loose === s.loose &&
        this.includePrerelease === s.includePrerelease
      )
        return s
      s = s.raw
    }
    if (s instanceof Comparator) {
      this.raw = s.value
      this.set = [[s]]
      return
    }
    this.raw = s.trim().replace(/\s+/g, ' ')
    let groups = this.raw
      .split('||')
      .map((x) => this.parseRange(x.trim()))
      .filter((g) => g.length)
    if (!groups.length) throw TypeError('Invalid SemVer Range: ' + this.raw)
    const first = groups[0]
    groups = groups.filter((g) => g[0].value !== '<0.0.0-0')
    const star = groups.find((g) => g.length === 1 && any(g[0]))
    this.set = star ? [star] : groups.length ? groups : [first]
  }
  get range() {
    return this.format()
  }
  format() {
    return (this.formatted ??= this.set.map((g) => g.join(' ')).join('||'))
  }
  toString() {
    return this.range
  }
  parseRange(s) {
    const key =
      Number(this.loose) + 2 * Number(this.includePrerelease) + ':' + s
    if (cache.has(key)) return cache.get(key)
    if (this.loose)
      s = s
        .replace(/(?:^| )\S*== +/g, ' ')
        .trim()
        .replace(/^>v= +/, '')
        .replace(/^> = +/, '')
        .replace(/^=+(?=[v0-9])/, '')
    if (/^[<>] =/.test(s)) throw TypeError('Invalid comparator: ' + s)
    s = s
      .replace(/(^| )([~^]|~>|[<>]=? [0-9]+) \+[\w.-]+ /g, '$1$2 ')
      .replace(/(^|[ <>=])v+(?=\d+(?:\.\d+)?(?: |$))/g, '$1')
    const hy = /^(\S+) - (\S+)$/.exec(s)
    const words = hy
      ? ['L' + hy[1], 'R' + hy[2]]
      : s.replace(/([<>]=?|=|~>?|\^) +/g, '$1').split(' ')
    const values = new Set()
    for (const w of words) {
      let expanded = !w
        ? ''
        : (!hy && /^[LR]/.test(w)) || w.length > 1024
          ? '!'
          : run(1, w, this)
      if (expanded === '!') {
        if (this.loose) continue
        throw TypeError('Invalid comparator: ' + w)
      }
      for (let v of expanded.split(' ')) {
        if (v === '<0.0.0-0') return [new Comparator(v, this.options)]
        if (v === (this.includePrerelease ? '>=0.0.0-0' : '>=0.0.0')) v = ''
        values.add(v)
      }
    }
    if (values.size > 1) values.delete('')
    const group = [...values].map((x) => new Comparator(x, this.options))
    if (cache.size >= 1000) cache.delete(cache.keys().next().value)
    if (s.length < 4096) cache.set(key, group)
    return group
  }
  test(v) {
    if (!v) return false
    if (typeof v === 'string') {
      const value = api.valid(v, this.options)
      if (!value) return false
      v = { version: value }
    }
    return !!v && this.set.some((g) => accepts(g, v, this))
  }
  intersects(r, o) {
    if (!(r instanceof Range)) throw TypeError('a Range is required')
    return this.set.some(
      (a) =>
        compatible(a, o) &&
        r.set.some(
          (b) =>
            compatible(b, o) &&
            a.every((x) => b.every((y) => x.intersects(y, o))),
        ),
    )
  }
}
// Keep the compiled strings private so public Range mutations cannot affect a cached predicate.
const predicates = new Map()
function satisfies(v, r, o) {
  try {
    if (typeof r !== 'string' || typeof v !== 'string' || r.length > 4096)
      return new Range(r, o).test(v)
    const flags = options(o),
      value = api.valid(v, flags)
    if (!value) return false
    const key =
      Number(!!flags.loose) + 2 * Number(!!flags.includePrerelease) + ':' + r
    let groups = predicates.get(key)
    if (!groups) {
      const range = new Range(r, flags)
      groups = range.set.map((g) => g.join(' '))
      if (groups.some((g) => g.length > 1024)) return range.test(value)
      if (predicates.size >= 256)
        predicates.delete(predicates.keys().next().value)
      predicates.set(key, groups)
    }
    for (const expr of groups)
      if (testGroup(value, expr, !!flags.includePrerelease)) return true
    return false
  } catch {
    return false
  }
}
function validRange(r, o) {
  try {
    return new Range(r, o).range || '*'
  } catch {
    return null
  }
}
const toComparators = (r, o) =>
  new Range(r, o).set.map((g) => g.map((c) => c.value))
const intersects = (a, b, o) => new Range(a, o).intersects(new Range(b, o), o)
function pick(direction) {
  return (vs, r, o) => {
    let range
    try {
      range = new Range(r, o)
    } catch {
      return null
    }
    let best = null
    for (const v of vs)
      if (range.test(v) && (best === null || direction(v, best, o))) best = v
    return best
  }
}
function minVersion(r, o) {
  const range = new Range(r, o)
  for (const zero of ['0.0.0', '0.0.0-0'])
    if (range.test(zero)) return new SemVer(zero)
  let best = null
  for (const g of range.set) {
    let low
    for (const c of g) {
      if (any(c) || c.operator.startsWith('<')) continue
      const v = new SemVer(c.semver.version)
      if (c.operator === '>') {
        if (v.prerelease.length) v.prerelease.push(0)
        else v.patch++
        v.format()
      }
      if (!low || gt(v, low)) low = v
    }
    if (low && (!best || lt(low, best))) best = low
  }
  return best && range.test(best) ? best : null
}
function outside(v, r, side, o) {
  const x = new SemVer(v, o),
    range = new Range(r, o)
  if (!['<', '>'].includes(side))
    throw TypeError('Must provide a hilo val of "<" or ">"')
  if (range.test(x)) return false
  const dir = side === '>' ? 1 : -1
  return range.set.every((g) => {
    const ordered = g
      .map((c) => (any(c) ? new Comparator('>=0.0.0') : c))
      .sort((a, b) => dir * compare(a.semver, b.semver))
    const near = ordered[0],
      far = ordered.at(-1)
    if (far.operator.startsWith(side)) return false
    const distance = dir * compare(x, near.semver)
    if (!near.operator || near.operator === side) return distance > 0
    return near.operator !== side + '=' || distance >= 0
  })
}
function simplifyRange(vs, r, o) {
  const sorted = vs.sort((a, b) => compare(a, b, o)),
    out = []
  for (let i = 0; i < sorted.length; i++) {
    if (!satisfies(sorted[i], r, o)) continue
    const start = i
    while (i + 1 < sorted.length && satisfies(sorted[i + 1], r, o)) i++
    out.push(
      i === sorted.length - 1
        ? start
          ? '>=' + sorted[start]
          : '*'
        : start === i
          ? sorted[i]
          : start
            ? sorted[start] + ' - ' + sorted[i]
            : '<=' + sorted[i],
    )
  }
  const value = out.join(' || ')
  return value.length < (r.raw ?? String(r)).length ? value : r
}
function bounds(group, o) {
  let low, high, exact
  for (const c of group) {
    if (any(c)) continue
    if (!c.operator) {
      if (exact && exact.version !== c.value) return null
      exact = c.semver
    } else if (c.operator[0] === '>') {
      if (
        !low ||
        gt(c.semver, low.semver) ||
        (c.operator === '>' && compare(c.semver, low.semver) === 0)
      )
        low = c
    } else if (
      !high ||
      lt(c.semver, high.semver) ||
      (c.operator === '<' && compare(c.semver, high.semver) === 0)
    )
      high = c
  }
  if (low && high) {
    const n = compare(low.semver, high.semver)
    if (n > 0 || (!n && (low.operator === '>' || high.operator === '<')))
      return null
  }
  if (exact && !group.every((c) => c.test(exact))) return null
  return { low, high, exact }
}
function subset(a, b, o) {
  if (a === b) return true
  const target = new Range(b, o)
  return new Range(a, o).set.every((group) => {
    const q = bounds(group, o)
    if (!q) return true
    if (q.low && q.high && q.low.semver.version === q.high.semver.version)
      q.exact = q.low.semver
    if (q.exact) return target.test(q.exact)
    return target.set.some((g) => {
      if (g.length === 1 && any(g[0]))
        return (
          options(o).includePrerelease ||
          !group.some(
            (c) =>
              !any(c) &&
              c.semver.prerelease.length &&
              !(c.operator === '<' && c.semver.prerelease.join('.') === '0'),
          )
        )
      const t = bounds(g, o)
      if (!t || t.exact) return false
      for (const k of ['low', 'high']) {
        let x = q[k],
          y = t[k]
        if (k === 'low' && !x && group.length === 1 && any(group[0]))
          x = new Comparator(
            options(o).includePrerelease ? '>=0.0.0-0' : '>=0.0.0',
          )
        if (y && (!x || (!y.test(x.semver) && !(x.value === y.value))))
          return false
        if (x && x.operator.length === 2 && !g.every((c) => c.test(x.semver)))
          return false
        if (
          x &&
          !options(o).includePrerelease &&
          x.semver.prerelease.length &&
          !(x.operator === '<' && x.semver.prerelease.join('.') === '0') &&
          !g.some(
            (c) =>
              !any(c) &&
              c.semver.prerelease.length &&
              !c.semver.compareMain(x.semver),
          )
        )
          return false
      }
      return true
    })
  })
}
module.exports = {
  ...api,
  Comparator,
  Range,
  satisfies,
  validRange,
  toComparators,
  intersects,
  minVersion,
  maxSatisfying: pick(gt),
  minSatisfying: pick(lt),
  outside,
  gtr: (v, r, o) => outside(v, r, '>', o),
  ltr: (v, r, o) => outside(v, r, '<', o),
  simplifyRange,
  subset,
}
