/**
 * How the room looks and moves, as numbers that can change while it runs. The values are in site.ts.
 * Where nothing else is said, 1 is as designed, 0 is off and 2 is twice as much.
 */
export interface Tuning {
  readonly picture: {
    /** Dithered pixel art, or the smooth picture. */
    readonly pixels: boolean
    /** How many pixels fit the short side of the window. Fewer are chunkier. */
    readonly across: number
    /** How far apart the colours that mix may be, from 0 to about 0.2. */
    readonly dither: number
    /** Strength of the picture tube effect, 0 to 1. */
    readonly crt: number
    readonly bloom: number
    readonly exposure: number
  }
  readonly lights: {
    readonly moon: number
    readonly lamp: number
    readonly tv: number
    readonly poster: number
    readonly desk: number
    readonly sky: number
  }
  readonly motion: {
    readonly wax: number
    readonly pinball: number
    /** How quickly the camera gets where it is going. */
    readonly camera: number
    /** How much the camera drifts and follows the pointer. */
    readonly drift: number
  }
}
