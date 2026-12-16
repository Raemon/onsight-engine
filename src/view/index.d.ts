import type { Player, Simulation, Point } from '../index.js'
export class Rig {
  readonly root:object
  readonly eye:Point
  readonly forward:Point
  update(player:Player, dt:number, options?:{first?:boolean; motion?:number; alpha?:number; aim?:Point}):{x:number;y:number;z:number;pitch:number;roll:number;fov:number}
  bones():[Point, Point][]
}
export class View {
  constructor(canvas:HTMLCanvasElement)
  readonly rig:Rig
  orbit:number; elevation:number; distance:number
  first:boolean; speed:number; showBones:boolean; showEdges:boolean; motion:number
  load(sim:Simulation|null):void
  refresh():void
  resetCamera():void
  draw(dt:number,alpha?:number):void
  dispose():void
}
