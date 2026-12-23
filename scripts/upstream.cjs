// Load unchanged public API tests from a node-semver v7.8.6 checkout.
const path = require('node:path')
const Module = require('node:module')
const fs = require('node:fs')
const api = require('../index.js')
const root = path.resolve(process.argv[2] || '.bench/upstream')
const load = Module._load
Module._load = function (request, parent, ...args) {
  if (parent?.filename.startsWith(root + '/test/') && request.startsWith('.')) {
    const p = path
      .relative(root, path.resolve(path.dirname(parent.filename), request))
      .replace(/\.js$/, '')
    if (p === 'classes')
      return {
        SemVer: api.SemVer,
        Range: api.Range,
        Comparator: api.Comparator,
      }
    if (!p || p === 'index') return api
    if (/^(functions|classes|ranges)\//.test(p)) {
      const key = p
        .split('/')[1]
        .replace(/-([a-z])/g, (_, x) => x.toUpperCase())
      const name =
        {
          semver: 'SemVer',
          comparator: 'Comparator',
          range: 'Range',
          simplify: 'simplifyRange',
          index: null,
        }[key] || (p === 'ranges/valid' ? 'validRange' : key)
      if (name === 'index')
        return {
          SemVer: api.SemVer,
          Range: api.Range,
          Comparator: api.Comparator,
        }
      if (!api[name]) throw Error('Missing binding: ' + p)
      return api[name]
    }
  }
  return load.call(this, request, parent, ...args)
}
if (process.argv[3] === 'subset')
  return require(root + '/test/ranges/subset.js')
require(root + '/test/index.js')
for (const d of ['classes', 'functions', 'ranges', 'integration']) {
  for (const file of fs.readdirSync(root + '/test/' + d))
    if (file !== 'subset.js' && file.endsWith('.js'))
      require(root + '/test/' + d + '/' + file)
}
