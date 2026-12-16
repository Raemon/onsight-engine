import { World, CELL } from './world.js'
import { TUNE } from './player.js'

const record = v => v && typeof v === 'object' && !Array.isArray(v)
const number = v => Number.isFinite(v) && Math.abs(v) <= 1e6
const vector = (v, n) => Array.isArray(v) && v.length === n && Array.from(v).every(number)
export const inside = (p, b) => [p.x,p.y,p.z].every((x,i) => x >= b.min[i] && x <= b.max[i])

// Count occupied hash cells before allocating. Reject pathological imports early.
function checkBounds(b, path, errors) {
  if (!record(b) || !vector(b.min,3) || !vector(b.max,3)) {
    errors.push(path + ' needs finite min and max triples within ±1,000,000 m')
    return 0
  }
  if (b.min.some((x,i) => x >= b.max[i])) {
    errors.push(path + ' requires min < max on every axis')
    return 0
  }
  return b.min.reduce((n,x,i) => n * (1 + Math.floor(b.max[i]/CELL) - Math.floor(x/CELL)),1)
}

function fields(obj, keys, path, errors) {
  for (const k of Object.keys(obj)) if (!keys.includes(k)) errors.push(path + ': unknown key ' + k)
}

export function prepare(spec, bodyHeight=TUNE.standH) {
  const errors = [], warnings = []
  const report = { ok:false, errors, warnings, boxes:0, ledges:0 }
  if (!record(spec)) {
    errors.push('Expected a JSON object')
    return {report}
  }
  fields(spec, ['spawn','boxes','killY','waterY','goal'], 'spec', errors)
  const {spawn:p, boxes, killY, waterY, goal} = spec
  if (!record(p) || ![p.x,p.y,p.z].every(number) ||
      (p.yaw !== undefined && !Number.isFinite(p.yaw))) errors.push('Invalid spawn coordinates or yaw')
  else fields(p,['x','y','z','yaw'],'spawn',errors)
  if (killY !== undefined && !number(killY)) errors.push('Invalid killY')
  if (waterY !== undefined && !number(waterY)) errors.push('Invalid waterY')
  if (goal !== undefined) {
    checkBounds(goal,'goal',errors)
    if (record(goal)) fields(goal,['min','max'],'goal',errors)
  }
  if (!Array.isArray(boxes) || boxes.length > 50000) {
    errors.push('Expected boxes array with at most 50,000 loaded boxes')
    return {report}
  }
  report.boxes = boxes.length
  let cells = 0
  for (let i=0; i<boxes.length && errors.length<20; i++) {
    const b = boxes[i], path = 'boxes['+i+']'
    cells += checkBounds(b,path,errors)
    if (!record(b)) continue
    fields(b,['min','max','kind','faces','slide'],path,errors)
    if (b.kind !== undefined && !['solid','contact','bar'].includes(b.kind)) errors.push(path+' has invalid kind')
    if (b.faces !== undefined && (!Number.isInteger(b.faces) || b.faces<0 || b.faces>15)) errors.push(path+' has invalid face mask')
    if (b.slide !== undefined && (!vector(b.slide,2) || Math.abs(Math.hypot(...b.slide)-1)>1e-5 || (b.kind && b.kind!=='solid'))) errors.push(path+' requires a unit slide vector on a solid')
  }
  if (cells>500000) errors.push('Load fewer boxes at once (500,000 spatial cell entries maximum)')
  if (errors.length) return {report}
  const world = new World()
  world.killY = killY ?? -Infinity
  if (waterY !== undefined) world.water = { y:waterY }
  for (const b of boxes) {
    world.add(...b.min, ...b.max, {
      kind:b.kind==='bar' ? 'bar' : 'wall', thin:!!b.kind && b.kind!=='solid',
      sides:b.faces, noLedge:b.faces===0, slab:b.slide
    })
  }
  const w = TUNE.halfW
  if (world.blocked(p.x-w,p.y+1e-6,p.z-w,p.x+w,p.y+bodyHeight,p.z+w)) errors.push('Spawn intersects solid geometry')
  if (p.y < world.killY) errors.push('Spawn is below killY')
  if (goal && goal.max[1] < world.killY) errors.push('Goal is entirely below killY')
  if (goal && inside(p,goal)) warnings.push('Spawn is inside the goal')
  if (!world.blocked(p.x-w,p.y-0.05,p.z-w,p.x+w,p.y,p.z+w)) warnings.push('No support immediately below spawn')
  if (errors.length) return {report}
  report.ledges = world.buildLedges().length
  report.ok = true
  return {report,world}
}

export function validate(spec) { return prepare(spec).report }
