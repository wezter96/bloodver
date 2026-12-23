# Bloodver

Check a release tag in one native command. No runtime dependencies.

> [!WARNING]
> **Alpha, version 0.1.1.** Blood itself is early pre-alpha. The npm binary requires macOS 15 or later on Apple Silicon. Bloodver is independent of the npm, node-semver and Blood teams. None of them endorses this project.
>
> Bloodver accepts complete versions only. It does not support npm ranges or provide a JavaScript API. Check it against your release tags before relying on it in CI.

![CLI benchmark on Apple Silicon. Bloodver took 3.90 ms to validate a version and 3.05 ms to check a release, versus 60.93 and 52.40 ms for semver.](https://raw.githubusercontent.com/wezter96/bloodver/v0.1.1/docs/speed.svg)

The chart shows the second run, including process startup. [See both runs and the benchmark method](#command-line-benchmark).

```sh
npm install --save-dev bloodver
# In an npm script or after adding node_modules/.bin to PATH
bloodver newer v1.5.0 v1.5.0-rc.2
bloodver compare 1.0.0-rc.2 1.0.0-rc.10  # -1
bloodver max v1.2.0 1.10.0 1.9.9        # 1.10.0
bloodver valid v1.0.0+build.2            # 1.0.0+build.2
```

For CI, pass the candidate first. An equal or older candidate exits 1. Bad inputs, incorrect usage and output errors exit 2. Success exits 0.

```sh
./node_modules/.bin/bloodver newer "$RELEASE_TAG" "$PREVIOUS_TAG"
```

Versions require major.minor.patch with optional prerelease and build identifiers. One lowercase v prefix is accepted. Core numbers must fit unsigned 64-bit integers. Build metadata never breaks ties. The max command keeps the first tied version and rejects any invalid input. Compare prints -1, 0 or 1. No npm ranges, shorthand versions or JS API.

## Command-line benchmark

On one Apple Silicon Mac with Node 24.20.0 and semver 7.8.6, two runs gave these median elapsed times.

| Command | Bloodver | semver |
|---|---:|---:|
| Validate 1.2.3 | 3.90–4.43 ms | 60.93–76.50 ms |
| Check 1.2.4 is newer than 1.2.3 | 3.05–6.49 ms | 52.40–112.30 ms |

Each run alternates order, warms each command five times and measures 31 fresh processes per command. The release check uses semver -r '>1.2.3' 1.2.4 and checks success. These timings include startup and exclude npm installation and npx. They tell you nothing about in-process JS library speed.

## Build and verify

With Blood 0.0.19 and a compatible SDK (tested with macOS SDK 26.5), run:

```sh
blood pkg fetch
blood build -o bloodver
blood test
blood lint
npm ci
npm test
npm run bench
```

Blood and its semver dependency are covered by the included upstream notices.
