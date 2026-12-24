import { keyOf, type Target } from "#domain/Target"
import { type Object3D, type PerspectiveCamera, Raycaster, Vector3 } from "three"
import type { PinOptions } from "../services/Stage.ts"
import type { Reach, Reachable } from "./frame.ts"

const REST = 6 // frames between looks under a pointer that isn't moving
const MIN_SIZE = 28 // px: small objects still get a comfortable area

interface Rect {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

const grow = ({ h, w, x, y }: Rect): Rect => {
  const width = Math.max(w, MIN_SIZE)
  const height = Math.max(h, MIN_SIZE)
  return { x: x + (w - width) / 2, y: y + (h - height) / 2, w: width, h: height }
}

/**
 * Joins targets, objects and elements. The view pins one button per target, and that same list
 * decides what a pointer can press, so touch, mouse, keyboard and screen readers never disagree.
 */
export class Reaching implements Reachable {
  readonly pointer = { inside: false, clientX: 0, clientY: 0, x: 0, y: 0 }
  private readonly reaches = new Map<string, Reach>()
  private readonly ray = new Raycaster()
  private readonly written = new WeakMap<HTMLElement, string>()
  private hot: string | null = null
  private touched: Target | null = null
  private wait = 0
  private view = { left: 0, top: 0, width: 1, height: 1 }

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: PerspectiveCamera,
    private readonly pins: ReadonlyMap<HTMLElement, PinOptions>
  ) {}

  set(target: Target, reach: Reach) {
    this.reaches.set(keyOf(target), reach)
  }
  get(target: Target) {
    return this.reaches.get(keyOf(target))
  }
  isHot(target: Target) {
    return this.hot === keyOf(target)
  }

  aim(clientX: number, clientY: number) {
    const r = this.view = this.canvas.getBoundingClientRect()
    this.wait = 0
    Object.assign(this.pointer, {
      inside: true,
      clientX,
      clientY,
      x: ((clientX - r.left) / r.width) * 2 - 1,
      y: 1 - ((clientY - r.top) / r.height) * 2
    })
  }

  /** What is under the pointer: the object itself, or a small one right beside it. */
  under(): Target | null {
    const { clientX, clientY, x, y } = this.pointer
    const pressable = [...this.pins.values()].filter((pin) => pin.strip === null && !pin.disabled)
    const owners = new Map<Object3D, Target>()
    for (const { target } of pressable) for (const node of this.get(target)?.nodes ?? []) owners.set(node, target)
    this.ray.setFromCamera({ x, y }, this.camera)
    const hit = this.ray.intersectObjects([...owners.keys()], false)[0]
    if (hit !== undefined) return owners.get(hit.object) ?? null
    const beside = pressable.find(({ target }) => {
      const r = this.bounds(target)
      if (r === null || (r.w > MIN_SIZE && r.h > MIN_SIZE)) return false
      const area = grow(r)
      return clientX >= area.x && clientX <= area.x + area.w && clientY >= area.y && clientY <= area.y + area.h
    })
    return beside?.target ?? null
  }

  /** Whether the pointer is over a target, pressable or not. */
  touches(target: Target): boolean {
    this.ray.setFromCamera({ x: this.pointer.x, y: this.pointer.y }, this.camera)
    return this.ray.intersectObjects([...this.get(target)?.nodes ?? []], false).length > 0
  }

  /** Where on the picture tube the pointer is, or `null` when it is elsewhere. */
  heightOn(screen: Object3D): number | null {
    this.ray.setFromCamera({ x: this.pointer.x, y: this.pointer.y }, this.camera)
    const uv = this.ray.intersectObject(screen, false)[0]?.uv
    return uv === undefined ? null : ((0.5 - uv.y) / 0.94 + 0.5) * 240
  }

  /** The rectangle a target covers on screen, in page pixels. */
  bounds(target: Target): Rect | null {
    const reach = this.get(target)
    if (reach === undefined) return null
    const r = this.view
    const corner = new Vector3()
    const edge = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
    for (const node of reach.frame ?? reach.nodes) {
      const { geometry } = node as Object3D & { geometry: import("three").BufferGeometry }
      if (geometry.boundingBox === null) geometry.computeBoundingBox()
      const { max, min } = geometry.boundingBox!
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z)
          .applyMatrix4(node.matrixWorld).project(this.camera)
        const x = r.left + ((corner.x + 1) / 2) * r.width
        const y = r.top + ((1 - corner.y) / 2) * r.height
        edge.left = Math.min(edge.left, x)
        edge.right = Math.max(edge.right, x)
        edge.top = Math.min(edge.top, y)
        edge.bottom = Math.max(edge.bottom, y)
      }
    }
    return { x: edge.left, y: edge.top, w: edge.right - edge.left, h: edge.bottom - edge.top }
  }

  /** Lays every pinned element over its object, and works out what is hot. */
  frame(dragging: boolean, usingKeys: boolean) {
    const view = this.view = this.canvas.getBoundingClientRect() // read once, before anything is written
    if (!this.pointer.inside || dragging) this.touched = null
    else if (this.wait-- <= 0) {
      this.touched = this.under()
      this.wait = REST
    }
    this.canvas.style.cursor = this.touched === null ? "default" : "pointer"
    this.hot = this.touched === null ? null : keyOf(this.touched)
    for (const [element, { strip, target }] of this.pins) {
      if (this.hot === null && usingKeys && element === document.activeElement) this.hot = keyOf(target)
      const bounds = this.bounds(target)
      if (bounds === null) continue
      const whole = grow(bounds)
      const [from, to] = strip ?? [0, 1]
      const left = Math.max(0, whole.x - view.left)
      const top = Math.max(0, whole.y - view.top + whole.h * from)
      const right = Math.min(view.width, whole.x - view.left + whole.w)
      const bottom = Math.min(view.height, whole.y - view.top + whole.h * to)
      this.place(element, left, top, Math.max(MIN_SIZE, right - left), Math.max(MIN_SIZE, bottom - top))
    }
  }

  private place(element: HTMLElement, x: number, y: number, w: number, h: number) {
    const style = `transform:translate(${x.toFixed(0)}px, ${y.toFixed(0)}px);width:${w.toFixed(0)}px;height:${h.toFixed(0)}px`
    if (this.written.get(element) === style) return
    this.written.set(element, style)
    element.style.cssText = style
  }
}
