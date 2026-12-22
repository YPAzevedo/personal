import { BufferAttribute, type BufferGeometry, type Material, Matrix4, Mesh, type Object3D } from "three"
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

const KEPT = ["position", "normal", "uv"]

/** A copy that can be joined with others: indexed, with the same attributes, and placed where its mesh was. */
const placed = (geometry: BufferGeometry, matrix: Matrix4, group?: { readonly start: number; readonly count: number }) => {
  const copy = geometry.clone().applyMatrix4(matrix)
  const { count } = copy.attributes.position!
  for (const name of Object.keys(copy.attributes)) if (!KEPT.includes(name)) copy.deleteAttribute(name)
  if (copy.attributes.uv === undefined) copy.setAttribute("uv", new BufferAttribute(new Float32Array(count * 2), 2))
  const index = copy.index === null ? Array.from({ length: count }, (_, i) => i) : Array.from(copy.index.array)
  copy.setIndex(group === undefined ? index : index.slice(group.start, group.start + group.count))
  copy.clearGroups()
  copy.morphAttributes = {}
  return copy
}

/**
 * Draws everything under `root` that shares a material as one mesh: a hundred screws cost what one does.
 *
 * The pieces stay where they were, hidden, because the pointer still aims at them one by one.
 * `loose` names what moves on its own and must be left alone. Glass is left alone too, since
 * the order it is drawn in shows.
 */
export const fuse = (root: Object3D, loose: ReadonlyArray<Object3D> = []): ReadonlyArray<BufferGeometry> => {
  root.updateWorldMatrix(true, true)
  const toRoot = root.matrixWorld.clone().invert()
  const batches = new Map<string, { readonly material: Material; readonly like: Mesh; readonly pieces: Array<BufferGeometry> }>()
  const sources: Array<{ readonly mesh: Mesh; readonly keys: ReadonlyArray<string> }> = []

  const visit = (object: Object3D) => {
    if (loose.includes(object)) return
    for (const child of [...object.children]) visit(child)
    if (!(object instanceof Mesh) || object.children.length > 0 || !object.visible) return
    const mesh: Mesh = object
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    if (materials.some((material) => material.transparent)) return
    const matrix = new Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld)
    const keys = materials.map((material, i) => {
      const key = [material.id, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder].join()
      const batch = batches.get(key) ?? { material, like: mesh, pieces: [] }
      batches.set(key, batch)
      const group = Array.isArray(mesh.material) ? mesh.geometry.groups[i] : undefined
      batch.pieces.push(placed(mesh.geometry, matrix, group))
      return key
    })
    sources.push({ mesh, keys })
  }
  visit(root)

  const fused: Array<BufferGeometry> = []
  const done = new Set<string>()
  const worthIt = ({ keys }: (typeof sources)[number]) => keys.length > 1 || (batches.get(keys[0]!)?.pieces.length ?? 0) > 1
  for (const source of sources.filter(worthIt)) {
    source.mesh.visible = false
    source.mesh.matrixAutoUpdate = false
    for (const key of source.keys) {
      if (done.has(key)) continue
      done.add(key)
      const { like, material, pieces } = batches.get(key)!
      const geometry = mergeBufferGeometries(pieces)
      const mesh = new Mesh(geometry, material)
      mesh.castShadow = like.castShadow
      mesh.receiveShadow = like.receiveShadow
      mesh.renderOrder = like.renderOrder
      root.add(mesh)
      fused.push(geometry)
    }
  }
  return fused
}
