import test from 'node:test'
import assert from 'node:assert/strict'
import { Rig } from '../src/view/rig.js'
import { World, Player } from '../src/index.js'
test('pose remains finite and limb lengths stay fixed in both views',()=>{
  const rig = new Rig(), player = new Player(new World())
  player.onGround = true
  for (let i=0;i<90;i++) {
    player.pitch = Math.sin(i/24)
    rig.update(player,1/60,{first:i>45})
    for (const [a,b] of rig.bones()) assert.ok(Number.isFinite(a.distanceTo(b)))
    for (const leg of rig.body.legs) assert.ok(Math.abs(leg.knee.distanceTo(leg.hip)-0.38)<1e-5)
    for (const arm of rig.hands.hands) assert.ok(Math.abs(arm.E.distanceTo(arm.pos)-0.29)<1e-5)
  }
})
