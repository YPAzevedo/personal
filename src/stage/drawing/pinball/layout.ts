/**
 * The table, in centimetres of the real toy: x to the right, y up the slope,
 * from the corner nearest the player. The physics and the model are both built
 * from this, so what you see is exactly what the ball hits.
 */
export type Point = readonly [x: number, y: number]
export type Side = "left" | "right"

export const FIELD = { width: 21, height: 30 }
export const BALL = 0.55
/** Middle of the part the ball plays in. The launch lane is to the right of it. */
export const CENTRE = 9.65
const mirror = ([x, y]: Point): Point => [2 * CENTRE - x, y]

export const ARCH = { x: 10.5, y: 19.5, radius: 10.5 }
export const LANE = { left: 19.3, x: 20.2, floor: 2.2, top: 19.5 }

const arc = (from: number, to: number, steps: number): ReadonlyArray<Point> =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps
    return [ARCH.x + Math.cos(angle) * ARCH.radius, ARCH.y + Math.sin(angle) * ARCH.radius]
  })

/** Rails the ball rolls along and bounces off softly. */
export const RAILS: ReadonlyArray<ReadonlyArray<Point>> = [
  [[0, -3], [0, ARCH.y]],
  arc(Math.PI, 0, 48),
  [[FIELD.width, ARCH.y], [FIELD.width, -3]],
  [[LANE.left, -3], [LANE.left, LANE.top]],
  [[LANE.left, LANE.floor], [FIELD.width, LANE.floor]]
]

/** Lets the ball out of the launch lane, and never back in. */
export const GATE: readonly [Point, Point] = [[LANE.left, LANE.top], [20.56, 22.5]]

/** Clear plastic guides, thicker than the rails. */
export const GUIDES: ReadonlyArray<ReadonlyArray<Point>> = [
  [[1.75, 8.6], [1.75, 6.9], [5.0, 4.5]],
  [[1.75, 8.6], [1.75, 6.9], [5.0, 4.5]].map((point) => mirror(point as [number, number])),
  ...[5.6, 8.8, 12, 15.2].map((x): ReadonlyArray<Point> => [[x, 24.0], [x, 25.9]])
]
export const GUIDE = 0.2

export const LETTERS = ["S", "O", "S"] as const
export const ROLLOVERS: ReadonlyArray<Point> = [[7.2, 24.9], [10.4, 24.9], [13.6, 24.9]]

export const BUMPERS: ReadonlyArray<Point> = [[6.1, 19.6], [13.2, 19.6], [CENTRE, 15.1]]
export const BUMPER = 1.45

/** Rubber that throws the ball back: tall kickers half way up, slingshots above the flippers. */
export const KICKERS: ReadonlyArray<{ readonly from: Point; readonly to: Point; readonly kind: "kicker" | "sling" }> = [
  { from: [1.5, 12.2], to: [2.3, 16.2], kind: "kicker" },
  { from: mirror([2.3, 16.2]), to: mirror([1.5, 12.2]), kind: "kicker" },
  { from: [4.35, 9.9], to: [5.9, 7.1], kind: "sling" },
  { from: mirror([5.9, 7.1]), to: mirror([4.35, 9.9]), kind: "sling" }
]
/** What holds the rubber: plain plastic. */
export const BACKS: ReadonlyArray<ReadonlyArray<Point>> = [
  [[1.5, 12.2], [0, 11]],
  [[2.3, 16.2], [0, 18]],
  [mirror([1.5, 12.2]), mirror([0, 11])],
  [mirror([2.3, 16.2]), mirror([0, 18])],
  [[4.35, 9.9], [4.35, 7.9], [5.9, 7.1]],
  [mirror([4.35, 9.9]), mirror([4.35, 7.9]), mirror([5.9, 7.1])]
]

export const FLIPPER = { length: 3.6, thick: 0.52, thin: 0.34, rest: -0.48, up: 0.5 }
export const PIVOTS: Record<Side, Point> = { left: [5.35, 3.95], right: mirror([5.35, 3.95]) }
