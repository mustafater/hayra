import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const read = path => readFileSync(path, 'utf8')
const json = path => JSON.parse(read(path))
const [mode, ...args] = process.argv.slice(2)

if (mode === 'rust') {
  // Cargo reports a separate summary for each test binary and doc tests.
  const summaries = read(args[0]).matchAll(/^test result: ok\. (\d+) passed; 0 failed;/gm)
  const passed = Array.from(summaries, m => Number(m[1])).reduce((a,b) => a+b, 0)
  assert(passed > 0, 'Missing successful Rust tests')
  console.log('passed=' + passed)
} else if (mode === 'web') {
  const vitest = json(args[0])
  const {stats} = json(args[1])
  assert.equal(vitest.numFailedTests, 0)
  assert.equal(stats.unexpected, 0)
  const {lines, functions, branches} = json('coverage/coverage-summary.json').total
  console.log('results=' + JSON.stringify({
    unit:vitest.numPassedTests, browser:stats.expected + stats.flaky,
    lines, functions, branches
  }))
} else if (mode === 'update') {
  const {unit,browser,lines,functions,branches} = JSON.parse(process.env.WEB_RESULTS)
  const rust = Number(process.env.RUST_PASSED)
  for (const n of [unit,browser,rust]) assert(Number.isSafeInteger(n) && n > 0)
  assert(Number.isSafeInteger(lines.total) && lines.total > 0)
  assert(Number.isSafeInteger(lines.covered) && lines.covered >= 0 && lines.covered <= lines.total)
  const percent = ({pct}) => {
    assert(Number.isFinite(pct) && pct >= 0 && pct <= 100)
    return pct.toFixed(2) + '%'
  }
  const ci = unit + browser + rust
  // One independently verified transfer linked in the Testnet section, never run by CI.
  const testnet = 1
  const fmt = n => n.toLocaleString('en-US')
  const table = `<!-- ci-results:start -->
| Test grubu / Suite | Önceki / Previous | Son doğrulama / Latest verified |
|---|---:|---:|
| Vitest · API, services, PostgreSQL | 58 | ${unit} |
| Playwright · local | 47 | ${browser} |
| Rust · Soroban | 14 | ${rust} |
| **CI toplamı / CI subtotal** | **119** | **${ci}** |
| Playwright · Stellar Testnet (ayrı / separate) | 1 | ${testnet} |
| **Toplam / Total** | **120** | **${ci+testnet}** |

| V8 · CI | Kapsam / Coverage |
|---|---:|
| Satırlar / Lines | **${percent(lines)}** (${fmt(lines.covered)} / ${fmt(lines.total)}) |
| Fonksiyonlar / Functions | ${percent(functions)} |
| Karar dalları / Branches | ${percent(branches)} |
<!-- ci-results:end -->`
  const readme = read('README.md')
  const block = /<!-- ci-results:start -->[\s\S]*?<!-- ci-results:end -->/g
  assert.equal(readme.match(block)?.length, 1)
  const badgePath = 'docs/images/coverage.svg'
  const badge = read(badgePath)
  const pattern = /[\d.]+%/g
  assert.equal(badge.match(pattern)?.length, 2)
  writeFileSync('README.md',readme.replace(block,table))
  writeFileSync(badgePath,badge.replace(pattern,`${lines.pct}%`))
} else {
  throw Error('Expected rust, web or update')
}
