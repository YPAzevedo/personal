import { expect, test } from "bun:test"
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three"
import { fuse } from "./fuse.ts"

const shown = (root: Group) => {
  const meshes: Array<Mesh> = []
  root.traverseVisible((object) => object instanceof Mesh && meshes.push(object))
  return meshes
}
const box = (material: MeshStandardMaterial, x: number) => {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), material)
  mesh.position.x = x
  return mesh
}

test("what shares a material becomes one mesh, in the same place", () => {
  const root = new Group()
  root.position.set(5, 0, 0)
  const metal = new MeshStandardMaterial()
  const paint = new MeshStandardMaterial()
  root.add(box(metal, 0), box(metal, 4), box(paint, 9), box(paint, 11))
  fuse(root)
  expect(shown(root).map(({ material }) => material)).toEqual([metal, paint])
  const bounds = new Box3().setFromBufferAttribute(shown(root)[0]!.geometry.attributes.position as never)
  expect(bounds.min.toArray()).toEqual([-0.5, -0.5, -0.5])
  expect(bounds.max.toArray()).toEqual([4.5, 0.5, 0.5])
})

test("moving parts and glass are left alone", () => {
  const root = new Group()
  const metal = new MeshStandardMaterial()
  const glass = new MeshStandardMaterial({ transparent: true })
  const lever = new Group()
  lever.add(box(metal, 0))
  const panes = [box(glass, 1), box(glass, 2)]
  root.add(lever, box(metal, 3), box(metal, 4), ...panes)
  fuse(root, [lever])
  expect(lever.children[0]!.visible).toBe(true)
  expect(panes.every(({ visible }) => visible)).toBe(true)
  expect(shown(root)).toHaveLength(4)
})

test("a mesh with a material for each side is split between them", () => {
  const root = new Group()
  const sides = Array.from({ length: 6 }, () => new MeshStandardMaterial())
  root.add(new Mesh(new BoxGeometry(1, 1, 1), sides), new Mesh(new BoxGeometry(1, 1, 1), sides))
  fuse(root)
  expect(shown(root)).toHaveLength(6)
  for (const { geometry } of shown(root)) expect(geometry.index!.count).toBe(12)
})
