import { Player, TUNE } from './player.js'
import { inside, prepare } from './validate.js'
export { validate } from './validate.js'
export { World } from './world.js'
export { Player, TUNE }
export const DT = 1 / 120

function controls(input, p, prev) {
  const { mx=0, mz=0, yaw=p.yaw, pitch=p.pitch, run=false, jump=false, crouch=false,
    grab=[false,false], letGo=false } = input
  if (![mx,mz,yaw,pitch].every(Number.isFinite) || Math.abs(mx)>1 || Math.abs(mz)>1 ||
      !Array.isArray(grab) || grab.length!==2 || ![...grab,jump,run,crouch,letGo].every(v=>typeof v==='boolean')) {
    throw new TypeError('Invalid controller input')
  }
  return { mx, mz, yaw, pitch, run, jump, crouch, letGo, grab:[...grab],
    jumpPressed:jump && !prev.jump, crouchPressed:crouch && !prev.crouch,
    grabPressed:grab.map((v,i)=>v && !prev.grab?.[i]) }
}

export class Simulation {
  constructor(spec, {won}={}) {
    this.won = won
    this.reset(spec)
  }

  reset(spec=this.spec) {
    const {world, report} = prepare(spec)
    if (!report.ok) throw new TypeError(report.errors.join('\n'))
    this.spec = spec
    this.report = report
    this.world = world
    this.player = new Player(world)
    this.player.gripMode = 'toggle'
    this.player.reset(spec.spawn)
    this.previous = {}
    this.ticks = 0
    this.events = []
    this.status = 'playing'
  }

  step(input={}) {
    if (this.status !== 'playing') return this.status
    const p = this.player
    this.previous = controls(input, p, this.previous)
    p.tick(DT, this.previous)
    this.ticks++
    this.events = p.events.splice(0)
    if (p.mode === 'dead') this.status = 'dead'
    else if (this.won ? this.won(p) : this.spec.goal && inside(p.pos,this.spec.goal)) this.status = 'won'
    return this.status
  }

  // Callers decide spatial partitioning. Validate changes before replacing any geometry.
  // In-flight grips must survive a refresh. Keep the old index if a contact goes missing.
  replaceBoxes(boxes) {
    const p = this.player
    const spec = {...this.spec,boxes}
    const {world,report} = prepare({...spec,spawn:p.pos}, p.height)
    if (!report.ok) throw new TypeError(report.errors.join('\n'))
    const probe = new Player(world)
    const holds = p.hands.map(h=>h.hold && probe.holdAt(h.hold))
    if (p.hands.some((h,i)=>h.hold && (!holds[i] || holds[i].cls!==h.hold.cls))) {
      throw new Error('Geometry change would invalidate a hand contact')
    }
    this.spec = spec
    this.report = report
    this.world = p.world = world
    p.hands.forEach((h,i)=>{h.hold=holds[i]; h.pre=null})
    p.footBoxes.length = 0
    p.feetTick = 0
    p.mWant = null
  }

  snapshot() {
    return structuredClone({player:this.player.snapshot(), previous:this.previous, status:this.status, ticks:this.ticks})
  }

  restore(saved) {
    const p = new Player(this.world)
    p.restore(structuredClone(saved.player))
    if (saved.player.hands.some((h,i)=>h.hold && !p.hands[i].hold)) throw new Error('Saved grip missing')
    this.player = p
    this.previous = structuredClone(saved.previous)
    this.ticks = saved.ticks
    this.status = saved.status
    this.events = []
  }
}

export function replay(spec, steps, options) {
  if (!Array.isArray(steps)) throw new TypeError('Expected a replay array')
  const sim = new Simulation(spec, options)
  for (const {ticks, ...input} of steps) {
    if (!Number.isSafeInteger(ticks) || ticks<1) throw new TypeError('Each step needs a positive integer tick count')
    for (let i=0; i<ticks && sim.status==='playing'; i++) sim.step(input)
    if (sim.status!=='playing') break
  }
  return sim
}
