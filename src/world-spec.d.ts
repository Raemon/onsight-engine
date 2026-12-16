/** Metres, Y up. Rotation in radians. No implied layout or resolution. */
export type XYZ = readonly [number, number, number]
export interface Bounds { min: XYZ; max: XYZ }
export interface Box extends Bounds {
  /** Solid by default. Contact and bar permit body passage. */
  kind?: 'solid' | 'contact' | 'bar'
  /** Mask for grippable sides. +X 1, -X 2, +Z 4, -Z 8. Defaults to 15. */
  faces?: number
  /** Horizontal outward unit vector for non-standable solid tops. */
  slide?: readonly [number, number]
}
export interface Point { x: number; y: number; z: number }
export interface WorldSpec {
  /** Foot centre. Yaw zero faces negative Z. */
  spawn: Point & { yaw?: number }
  boxes: readonly Box[]
  /** Feet below this altitude end play. Omit to leave unbounded. */
  killY?: number
  waterY?: number
  /** Optional. Entering this volume with the feet ends play. */
  goal?: Bounds
}
export interface Input {
  /** Right and forward components, each between -1 and 1. */
  mx?: number; mz?: number
  yaw?: number; pitch?: number
  jump?: boolean; crouch?: boolean; run?: boolean; letGo?: boolean
  grab?: readonly [boolean, boolean]
}
export interface ReplayStep extends Input { ticks: number }
