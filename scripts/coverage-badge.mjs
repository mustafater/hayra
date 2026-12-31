import { readFileSync, writeFileSync } from 'node:fs'
const {total}=JSON.parse(readFileSync('coverage/coverage-summary.json','utf8'))
for(const key of ['lines','functions','branches','statements'])console.log(key,total[key].pct+'%')
const pct=total.lines.pct
if(!Number.isFinite(pct))throw Error('Missing line coverage')
writeFileSync('coverage/lines.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="155" height="20" role="img" aria-label="Vitest lines ${pct}%"><rect width="155" height="20" rx="4" fill="#35444a"/><path fill="#066451" d="M93 0h62v20H93z"/><g fill="white" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle"><text x="46" y="14">Vitest lines</text><text x="124" y="14">${pct}%</text></g></svg>\n`)
