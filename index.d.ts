export interface Options {
  loose?: boolean
  includePrerelease?: boolean
  rtl?: boolean
}
type O = boolean | Options
type V = string | SemVer
type R = string | Range
type Id = string | number
type Base = Id | false
export type ReleaseType =
  | 'major'
  | 'minor'
  | 'patch'
  | 'premajor'
  | 'preminor'
  | 'prepatch'
  | 'prerelease'
type Increment = ReleaseType | 'release' | 'pre'
export const SEMVER_SPEC_VERSION: '2.0.0'
export const RELEASE_TYPES: ReleaseType[]
export class SemVer {
  constructor(version: V, options?: O)
  major: number
  minor: number
  patch: number
  version: string
  raw: string
  prerelease: Id[]
  build: string[]
  options: Options
  loose: boolean
  includePrerelease: boolean
  format(): string
  toString(): string
  compare(other: V): number
  compareMain(other: V): number
  comparePre(other: V): number
  compareBuild(other: V): number
  inc(type: Increment, identifier?: string, base?: Base): this
}
export class Comparator {
  static readonly ANY: unique symbol
  constructor(expression: string | Comparator, options?: O)
  value: string
  operator: string
  semver: SemVer | typeof Comparator.ANY
  loose: boolean
  options: Options
  toString(): string
  test(v: V): boolean
  intersects(other: Comparator, options?: O): boolean
}
export class Range {
  constructor(range: R | Comparator, options?: O)
  raw: string
  readonly range: string
  options: Options
  loose: boolean
  includePrerelease: boolean
  set: Comparator[][]
  format(): string
  toString(): string
  test(v: V): boolean
  intersects(other: Range, options?: O): boolean
  parseRange(r: string): Comparator[]
}
export function parse(
  v: unknown,
  options?: O,
  throwErrors?: boolean,
): SemVer | null
export function valid(v: unknown, options?: O): string | null
export function clean(v: string, options?: O): string | null
export function coerce(v: unknown, options?: O): SemVer | null
export function inc(
  v: V,
  type: Increment,
  options?: O,
  identifier?: string,
  base?: Base,
): string | null
export function inc(
  v: V,
  type: Increment,
  identifier?: string,
  base?: Base,
): string | null
export function truncate(v: V, type: ReleaseType, options?: O): string | null
export function diff(a: V, b: V): ReleaseType | null
export function major(v: V, options?: O): number
export const minor: typeof major, patch: typeof major
export function prerelease(v: V, options?: O): Id[] | null
export function compare(a: V, b: V, options?: O): number
export const compareLoose: typeof compare,
  compareBuild: typeof compare,
  rcompare: typeof compare
export function compareIdentifiers(a: Id, b: Id): number
export const rcompareIdentifiers: typeof compareIdentifiers
export function cmp(a: V, operator: string, b: V, options?: O): boolean
export function eq(a: V, b: V, options?: O): boolean
export const neq: typeof eq,
  lt: typeof eq,
  lte: typeof eq,
  gt: typeof eq,
  gte: typeof eq
export function sort<T extends V>(versions: T[], options?: O): T[]
export const rsort: typeof sort
export function satisfies(v: V, r: R, options?: O): boolean
export function validRange(r: R, options?: O): string | null
export function toComparators(r: R, options?: O): string[][]
export function maxSatisfying<T extends V>(
  versions: readonly T[],
  r: R,
  options?: O,
): T | null
export const minSatisfying: typeof maxSatisfying
export function minVersion(r: R, options?: O): SemVer | null
export function outside(v: V, r: R, side: '<' | '>', options?: O): boolean
export function gtr(v: V, r: R, options?: O): boolean
export const ltr: typeof gtr
export function intersects(a: R, b: R, options?: O): boolean
export const subset: typeof intersects
export function simplifyRange<T extends R>(
  versions: V[],
  r: T,
  options?: O,
): T | string
declare const api: Omit<typeof import('./index.js'), 'default'>
export default api
