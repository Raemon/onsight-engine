import { Group, Vector3 } from '../../vendor/three.js'
import { Body } from './body.js'
import { Hands } from './hands.js'
import { Feel } from './feel.js'

/** Renderer-independent pose solver. All targets and joints are in metres. */
export class Rig {
  constructor() {
    this.root = new Group()
    const uniforms = {uGlow:{value:1}}
    this.hands = new Hands(this.root, uniforms)
    this.body = new Body(this.root, uniforms)
    this.feel = new Feel()
    this.eye = new Vector3()
    this.forward = new Vector3()
    this.elapsed = 0
  }

  update(player, dt, {first=false, motion=1, alpha=1, aim}={}) {
    const {body,hands,feel,eye,forward} = this
    const {yaw,pitch,bodyYaw} = player
    this.elapsed += dt
    const F = feel.update(dt, player, body, this.elapsed, motion)
    eye.lerpVectors(player.prevEye, player.eye, alpha)
    eye.x += F.x
    eye.y += F.y + player.stepOff
    eye.z += F.z
    const cp = Math.cos(pitch)
    forward.set(-Math.sin(yaw)*cp, Math.sin(pitch), -Math.cos(yaw)*cp)
    const c = {player,eye,bodyYaw,yaw,pitch,alpha,time:this.elapsed,fwd:forward,
      visible:true,first,aim:aim || eye,body,feel}
    body.update(dt,c)
    hands.update(dt,c)
    body.falls.length = 0
    return F
  }

  bones() {
    const {body:b, hands:h} = this
    const segments = [[this.eye,b.N], [b.N,b.P]]
    for (let i=0; i<2; i++) {
      const l = b.legs[i], a = h.hands[i]
      segments.push([b.N,h.S[i]], [h.S[i],a.E], [a.E,a.pos],
        [b.P,l.hip], [l.hip,l.knee], [l.knee,l.foot.position])
    }
    return segments
  }
}
