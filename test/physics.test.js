import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulation, World, DT, replay, validate, TUNE } from '../src/index.js'

// Isolated contact tests. Only one independent collision plane is needed.
const spawn = {x:0,y:0,z:0}
const surface = {min:[-2,-0.1,-2],max:[2,0,2]}
const grounded = () => ({spawn, boxes:[surface]})
const wait = (sim,n) => {for (let i=0;i<n;i++) sim.step()}

test('no geometry, boundaries or objective are implicit',()=>{
  const sim = new Simulation({spawn,boxes:[]})
  wait(sim,360)
  assert.equal(sim.world.ledges.length,0)
  assert.equal(sim.status,'playing')
  assert.ok(sim.player.pos.y < -80)
})

test('reject malformed dimensions, unknown fields, nonfinite inputs and overlapping spawn',()=>{
  for (const bad of [null,{}, {spawn,boxes:[{}]}, {spawn,boxes:[{...surface,faces:16}]},
    {...grounded(),killY:1},{...grounded(),goal:{min:[0,0,0],max:[0,0,0]}},
    {...grounded(),spawn:{...spawn,y:-0.05}},{...grounded(),spawn:{...spawn,y:NaN}},
    {...grounded(),boxs:[]},{spawn,boxes:[{min:[-1e5,-1e5,-1e5],max:[1e5,1e5,1e5]}]}]) {
    assert.equal(validate(bad).ok,false)
    assert.throws(()=>new Simulation(bad))
  }
  assert.throws(()=>new Simulation(grounded()).step({mx:Infinity}))
})

test('held jump follows discrete gravity; early release cuts height',()=>{
  function peak(hold) {
    const sim = new Simulation(grounded())
    wait(sim,8)
    let height = 0
    for(let i=0;i<120;i++){
      sim.step({jump:i<hold})
      height = Math.max(height,sim.player.pos.y)
    }
    assert.ok(sim.player.onGround)
    return height
  }
  const n = Math.floor(TUNE.jumpV/TUNE.gravity/DT)
  assert.ok(Math.abs(peak(60)-(n*DT*TUNE.jumpV - TUNE.gravity*DT*DT*n*(n+1)/2)) < 1e-6)
  assert.ok(peak(1) < peak(60)*0.6)
})

test('ledge dimensions and masks determine grip class',()=>{
  for (const [depth,cls] of [[0.03,0],[0.05,1],[0.12,2]]) {
    const w = new World()
    w.add(-0.3,0,-depth,0.3,0.1,0,{sides:4})
    const ls = w.buildLedges()
    assert.equal(ls.length,1)
    assert.equal(ls[0].cls,cls)
  }
  assert.equal(validate({spawn,boxes:[{...surface,faces:0}]}).ledges,0)
})

test('hand can attach, survive index rebuild and restore, then drop',()=>{
  const boxes = [{min:[-0.6,1.68,-0.6],max:[0.6,1.74,-0.4],kind:'bar'}]
  const sim = new Simulation({spawn,boxes})
  sim.step({grab:[true,false]})
  wait(sim,44)
  assert.equal(sim.player.mode,'hang')
  assert.equal(sim.player.hands[0].state,'grip')
  assert.throws(()=>sim.replaceBoxes([]),/contact/)
  const snapshot = JSON.parse(JSON.stringify(sim.snapshot()))
  sim.replaceBoxes(boxes)
  assert.ok(sim.world.ledges.includes(sim.player.hands[0].hold.L))
  sim.restore(snapshot)
  assert.equal(sim.player.hands[0].state,'grip')
  sim.step({letGo:true})
  assert.equal(sim.player.mode,'loco')
})

test('replay and snapshot preserve held input transitions',()=>{
  const steps = [{ticks:4},{ticks:20,jump:true},{ticks:50,jump:true}]
  const direct = replay(grounded(),steps)
  const sim = replay(grounded(),steps.slice(0,2))
  const saved = JSON.parse(JSON.stringify(sim.snapshot()))
  sim.reset()
  sim.restore(saved)
  for(let i=0;i<50;i++) sim.step({jump:true})
  assert.deepEqual(sim.player.pos,direct.player.pos)
  assert.equal(sim.ticks,74)
})

test('custom win test, volume success, and death are terminal',()=>{
  const won = replay(grounded(),[{ticks:100}],{won:p=>p.time>0.03})
  assert.equal(won.status,'won')
  const goal = {min:[-1,0,-1],max:[1,1,1]}
  assert.equal(replay({...grounded(),goal},[{ticks:7}]).ticks,1)
  const fall = replay({spawn,boxes:[],killY:-1},[{ticks:100}])
  assert.equal(fall.status,'dead')
  const n = fall.ticks
  fall.step()
  assert.equal(fall.ticks,n)
})
