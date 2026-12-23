#!/usr/bin/env node
'use strict'
const s = require('./index.js')
function main(args) {
  const [command, ...rest] = args
  if (!command || ['--help', '-h', '-?'].includes(command)) {
    console.log(
      'bloodver valid VERSION | compare A B | newer CANDIDATE PREVIOUS | max VERSION...\n' +
        'bloodver [-r RANGE] [-l] [-p] [-c] [--rtl] [--reverse] VERSION...\n' +
        'bloodver -i [TYPE] [--preid LABEL] [-n 0|1|false] VERSION',
    )
    return 0
  }
  if (['valid', 'newer', 'compare', 'max'].includes(command)) {
    if (
      command === 'max'
        ? !rest.length
        : rest.length !== (command === 'valid' ? 1 : 2)
    )
      return 2
    const vs = rest.map((v) => {
      if (v.trim() !== v) throw Error('Invalid version: ' + v)
      return new s.SemVer(v)
    })
    if (command === 'newer') return s.gt(...vs) ? 0 : 1
    if (command === 'compare') console.log(s.compare(...vs))
    else
      console.log(
        vs.reduce((x, y) => (s.gt(y, x) ? y : x)).raw.replace(/^v/, ''),
      )
    return 0
  }
  const opts = {},
    ranges = [],
    versions = []
  let reverse = false,
    coerce = false,
    bump,
    id,
    base
  const words = args.flatMap((x) =>
    x.startsWith('-') && x.includes('=')
      ? [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]
      : [x],
  )
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    switch (w) {
      case '-rv':
      case '-rev':
      case '--reverse':
      case '--rev':
        reverse = true
        break
      case '-l':
      case '--loose':
        opts.loose = true
        break
      case '-p':
      case '--include-prerelease':
        opts.includePrerelease = true
        break
      case '--rtl':
      case '--ltr':
        opts.rtl = w === '--rtl'
        break
      case '--coerce':
      case '-c':
        coerce = true
        break
      case '--version':
      case '-v':
        versions.push(words[++i])
        break
      case '--preid':
        id = words[++i]
        break
      case '-n':
        base = words[++i]
        if (base === 'false') base = false
        break
      case '-i':
      case '--inc':
      case '--increment':
        bump = [...s.RELEASE_TYPES, 'release'].includes(words[i + 1])
          ? words[++i]
          : 'patch'
        break
      case '-r':
      case '--range':
        ranges.push(words[++i])
        break
      default:
        versions.push(w)
    }
  }
  let values = versions
    .map((v) => (coerce ? s.coerce(v, opts) : s.parse(v, opts)))
    .filter(Boolean)
  if (!values.length) return 1
  if (bump && (ranges.length || values.length !== 1)) {
    console.error('--inc can only be used on a single version with no range')
    return 1
  }
  values = values
    .filter((v) => ranges.every((r) => s.satisfies(v, r, opts)))
    .sort((a, b) => a.compare(b))
  if (reverse) values.reverse()
  for (const v of values)
    console.log(bump ? v.inc(bump, id, base).version : v.version)
  return values.length ? 0 : 1
}
try {
  process.exitCode = main(process.argv.slice(2))
} catch (e) {
  console.error(e.message)
  process.exitCode = 2
}
