import type { Box, Input, Point, ReplayStep, WorldSpec } from './world-spec.js'
export type * from './world-spec.js'
export const DT: number
export { TUNE } from './tuning.js'
export interface Report {
  ok:boolean; errors:string[]; warnings:string[]; boxes:number; ledges:number
}
export function validate(spec:unknown):Report
export type Status = 'playing'|'dead'|'won'
export type Mode = 'loco'|'hang'|'mantle'|'wallrun'|'swim'|'dead'
export interface Ledge {
  y:number; nx:number; nz:number; alongZ:boolean; e:number; lo:number; hi:number
  len:number; cls:0|1|2
}
export interface Grip extends Point {
  nx:number; nz:number; cls:0|1|2; two:boolean; L:Ledge
}
export interface Hand { state:'free'|'reach'|'grip'; hold:Grip|null; side:-1|1 }
export interface EngineEvent { type:string; [key:string]:unknown }
export interface Snapshot {
  player:object; previous:Input; status:Status; ticks:number
}
export class World {
  killY:number
  water:null|{ y:number }
  readonly ledges:Ledge[]
  readonly boxes:readonly object[]
  add(x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,
      options?:{thin?:boolean;kind?:string;noLedge?:boolean;sides?:number;slab?:readonly [number, number]}):object
  buildLedges():Ledge[]
  raycast(x:number,y:number,z:number,dx:number,dy:number,dz:number):number
  blocked(x0:number,y0:number,z0:number,x1:number,y1:number,z1:number):object|null
  ledgesNear(x:number,z:number,r:number,out:Ledge[],y0?:number,y1?:number):Ledge[]
}
export class Player {
  constructor(world:World)
  world:World
  pos:Point; vel:Point; eye:Point; prevEye:Point; yaw:number; pitch:number
  onGround:boolean; mode:Mode; time:number; stamina:number; hands:[Hand,Hand]
  crouched:boolean; sliding:boolean; cold:number; events:EngineEvent[]
  gripMode:'hold'|'toggle'
  reset(spawn:WorldSpec['spawn']):void
  findGrip(hand:Hand):Grip|null
  snapshot():object
  restore(snapshot:object):void
}
export interface Options { won?:(player:Player)=>boolean }
export class Simulation {
  constructor(spec:WorldSpec, options?:Options)
  readonly world:World
  readonly spec:WorldSpec
  readonly player:Player
  readonly report:Report
  readonly status:Status
  readonly ticks:number
  readonly events:EngineEvent[]
  step(input?:Input):Status
  reset(spec?:WorldSpec):void
  replaceBoxes(boxes:readonly Box[]):void
  snapshot():Snapshot
  restore(snapshot:Snapshot):void
}
export function replay(spec:WorldSpec, steps:readonly ReplayStep[], options?:Options):Simulation
