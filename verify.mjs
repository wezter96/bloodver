import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import semver from 'semver'

const bin = './bloodver'
function run(file, args, status = 0) {
  const result = spawnSync(file, args, {encoding: 'utf8'})
  assert.equal(result.status, status, JSON.stringify({file,args,error:result.error,stderr:result.stderr}))
  return result.stdout.trim()
}
const versions = [
  '0.0.0','1.0.0-Z','1.0.0-a','1.0.0-alpha-1','1.0.0-alpha1',
  '1.0.0-9007199254740992','1.0.0-9007199254740993',
  '1.0.0-rc.2','1.0.0-rc.10','1.0.0','v1.0.0+build.2','2.1.111-beta.1','2.1.111'
]
if (!process.argv.includes('--bench')) {
  for (const a of versions) for (const b of versions) {
    // Large numeric identifiers lose precision in some JS implementations.
    const expected = a.includes('9007199') && b.includes('9007199')
      ? Math.sign(a.localeCompare(b)) : semver.compare(a,b)
    assert.equal(run(bin,['compare',a,b]),String(expected))
  }
  for (const invalid of ['','1','v','01.0.0','1.2.3-01','1.2.3+','1.2.3.4','1.2.3-α']) {
    run(bin,['valid',invalid],2)
    run(bin,['max','1.0.0',invalid],2)
  }
  run(bin,['newer','v1.0.0','1.0.0-rc.1'])
  run(bin,['newer','1.0.0+new','v1.0.0+old'],1)
  run(bin,['newer','1.0.0','2.0.0'],1)
  run(bin,['newer','1.0.0'],2)
  assert.equal(run(bin,['max',...versions]),'2.1.111')
  assert.equal(run(bin,['valid','v1.2.3+abc']),'1.2.3+abc')
  console.log('Passed 169 comparisons and 22 CLI checks')
} else {
  for (const [label, native, js] of [
    ['valid',['valid','1.2.3'],['1.2.3']],
    ['release gate',['newer','1.2.4','1.2.3'],['-r','>1.2.3','1.2.4']]
  ]) {
    const commands = [[bin,native],['./node_modules/.bin/semver',js]]
    const times = [[],[]]
    for (let i=0;i<36;i++) for (const j of [i%2,1-i%2]) {
      const start = performance.now()
      const out = run(...commands[j])
      const elapsed = performance.now()-start
      assert.equal(out,label==='valid'?'1.2.3':j?'1.2.4':'')
      if (i>=5) times[j].push(elapsed)
    }
    const [a,b] = times.map(t=>t.sort((x,y)=>x-y)[15])
    console.log(label, a.toFixed(2), b.toFixed(2), 'ms', (b/a).toFixed(1)+'x')
  }
}
