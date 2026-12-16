import { readFileSync } from 'node:fs'
import { validate, replay } from '../src/index.js'
const read = file => JSON.parse(readFileSync(file,'utf8'))
const [, , file, trace] = process.argv
if (!file) {
  console.error('Usage: node tools/validate.js geometry.json [inputs.json]')
  process.exit(2)
}
try {
  const spec = read(file)
  const report = validate(spec)
  if (report.ok && trace) {
    const {status,ticks,player} = replay(spec,read(trace))
    report.replay = {status,ticks,position:player.pos,stamina:player.stamina}
    if (status==='dead' || (spec.goal && status!=='won')) process.exitCode = 1
  }
  console.log(JSON.stringify(report,null,2))
  if (!report.ok) process.exitCode = 1
} catch (e) {
  console.error(e.message)
  process.exitCode = 2
}
