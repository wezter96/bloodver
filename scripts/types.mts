import semver, { Range, SemVer, satisfies, inc, subset } from 'bloodver'
const v: SemVer = new semver.SemVer('1.2.3')
const r = new Range('^1')
const bumped: string | null = inc(v, 'prerelease', 'beta')
if (!bumped || !satisfies(v, r) || !subset(r, '*')) throw Error('bad exports')
