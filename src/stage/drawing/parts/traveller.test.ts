import { expect, test } from "bun:test"
import { Object3D, Quaternion, Vector3 } from "three"
import { Traveller } from "./traveller.ts"

test("a trip passes through the middle, which is how it moves even when the room is paused", () => {
  const object = new Object3D()
  const traveller = new Traveller(object)
  const goal = { p: new Vector3(1, 0, 0), q: new Quaternion() }
  traveller.go(() => goal, { ms: 100 }, 0)
  const at = (now: number) => {
    traveller.frame({ now, dt: 0.016 })
    return object.position.x
  }
  expect(at(0)).toBe(0)
  expect(at(50)).toBeGreaterThan(0.1)
  expect(at(50)).toBeLessThan(0.9)
  expect(at(100)).toBe(1)
  // it stays with its pose, which may move
  goal.p.x = 2
  expect(at(120)).toBe(2)
})
