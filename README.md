# Bloodver

Use npm-style semantic versions and ranges from Node.js. Bloodver runs a WebAssembly core written in [Blood](https://github.com/anomalyco/blood) and has no runtime dependencies.

> [!WARNING]
> **Alpha, 0.2.0.** Blood itself is early pre-alpha. Bloodver is independent of the npm, node-semver and Blood teams. None of them endorses this project. Check your own release rules before using it in CI.
>
> Version 0.2 changes the CLI from a native Apple Silicon binary to a Node.js program. The old CLI startup benchmark applies only to [0.1.1](https://github.com/wezter96/bloodver/tree/v0.1.1).

## Usage

```js
import semver, { satisfies, inc } from 'bloodver'

satisfies('22.16.0', '^22.16 || ^23.11 || >=24.10') // true
inc('1.2.3', 'preminor', 'beta') // '1.3.0-beta.0'
semver.maxSatisfying(['1.0.0', '1.9.0', '2.0.0'], '^1') // '1.9.0'
```

CommonJS consumers can use `const semver = require('bloodver')`. TypeScript declarations are included.

```sh
bloodver -r '^1.0' 1.0.1 2.0.0
bloodver -i minor 1.2.3
bloodver newer "$RELEASE_TAG" "$PREVIOUS_TAG"
```

The newer command exits 0 for a strictly newer release, 1 for an equal or older release, and 2 for invalid input. Build metadata never breaks ties.

## Compatibility

The Blood core parses and compares versions, expands ranges, checks comparator groups and increments versions. JavaScript handles Node bindings, object construction, options, range composition, coercion and higher-level set operations. No production code imports node-semver.

Targeted at the package-root API of semver 7.8.6. Deep imports, internal regex tables (`re`, `src`, `tokens`), browser bundling and identical CLI help or warnings are outside the tested surface. Large numeric prerelease identifiers are compared exactly. This can differ from JavaScript number rounding.

## Performance

![Median of three in-process runs. Bloodver was 3.65× faster for valid, 2.01× for compare, 1.48× for satisfies, 1.27× for minor increments, 1.37× for parse and 1.48× for new Range.](https://raw.githubusercontent.com/wezter96/bloodver/v0.2.0/docs/library.svg)

Measured on one Apple Silicon Mac with Node 24.20.0 against semver 7.8.6. Each run alternated execution order, warmed up three rounds, then took the median of nine rounds. The chart shows the median times across three fresh processes. No installation, module loading or CLI startup is included.

Each round uses 10,000 distinct versions. One in four has a prerelease suffix for the first four operations. The satisfies benchmark reuses one range. The last two rows construct fresh objects from stable versions and caret ranges. [Raw runs](https://github.com/wezter96/bloodver/blob/v0.2.0/docs/measurements.txt) also include repeated inputs and tags with build metadata. Results depend on inputs, runtime and hardware.

## Verification

Run `npm ci`, `npm test` and `npm run bench`. The shipped WebAssembly module requires no compiler. Rebuilding with `npm run build` uses Blood 0.0.19, Python 3, LLVM 22 and wasm-ld. The linker wrapper supplies a missing data layout in temporary copies of Blood metadata. Run Blood tests and lint from the core directory.

To reproduce the upstream tests with Node 24, from the repository root:

```sh
mkdir -p .bench/upstream
curl -fsSL https://codeload.github.com/npm/node-semver/tar.gz/refs/tags/v7.8.6 | tar -xz -C .bench/upstream --strip-components=1
npm install --prefix .bench --ignore-scripts tap@21.8.2
npm run test:upstream
```

The harness redirects the upstream package and public module imports to Bloodver, retaining the original fixtures and constants. It runs the root index, classes, functions, ranges and integration tests. The subset file has its own TAP plan and runs separately. The internal implementation, file map and CLI snapshot suites are excluded. The native directory preserves the earlier CLI source and is excluded from npm.
