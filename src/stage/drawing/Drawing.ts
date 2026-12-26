import type { Scene } from "#domain/Scene"
import { Target } from "#domain/Target"
import type { Tuning } from "#domain/Tuning"
import type { Site } from "#site"
import { ACESFilmicToneMapping, PCFSoftShadowMap, PerspectiveCamera, Scene as World, WebGLRenderer } from "three"
import { type PinOptions, StageFact } from "../services/Stage.ts"
import { LETTERING } from "./art/paint.ts"
import { drawableOf } from "./drawable.ts"
import type { Frame, Part, Report } from "./frame.ts"
import { createKit } from "./models/kit.js"
import { makeCamera } from "./parts/camera.ts"
import { type Cartridges, makeCartridges } from "./parts/cartridges.ts"
import { makeConsole } from "./parts/console.ts"
import { makeLamp } from "./parts/lamp.ts"
import { makeLens } from "./parts/lens.ts"
import { makePinball, type Pinball } from "./parts/pinball.ts"
import { makeRoom } from "./parts/room.ts"
import { makeSwatches } from "./parts/swatches.ts"
import { makeTv, type Television } from "./parts/tv.ts"
import { Reaching } from "./Reaching.ts"
import { Shadows } from "./Shadows.ts"
import { SHARP, Sharpness } from "./Sharpness.ts"
import { T } from "./three.ts"

const WARM_UP = 3000 // ms before frames are timed: the first ones compile shaders
const TAP_SLOP = 6 // px of movement before a press becomes a drag

/** Labels, the playfield and the badge are painted on canvases, so they need their fonts first. */
export const loadLettering = (): Promise<unknown> =>
  Promise.all(LETTERING.map((font) => document.fonts.load(font)))

/**
 * The imperative edge of the app: Three.js, pointer events and the frame loop.
 * It shows the scene it is given and reports facts. It decides nothing.
 */
export class Drawing {
  private readonly renderer: WebGLRenderer
  private readonly camera = new PerspectiveCamera(30, 1, 0.03, 30)
  private readonly reaching: Reaching
  private readonly tv: Television
  private readonly cartridges: Cartridges
  readonly pinball: Pinball
  private readonly lens: Part
  private readonly shadows: Shadows
  private sharpness = new Sharpness(1)
  private pixels: boolean | null = null
  private readonly started = performance.now()
  private readonly parts: ReadonlyArray<Part>
  private readonly listeners = new AbortController()
  private readonly size = { w: 1, h: 1 }
  private scene: Scene | null = null
  private press: { readonly x: number; readonly y: number; readonly at: number; moved: boolean } | null = null
  private last = performance.now()
  private request = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    site: Site,
    private readonly tuning: () => Tuning,
    pins: ReadonlyMap<HTMLElement, PinOptions>,
    private readonly report: Report,
    /** Settles when the fonts arrive, if they weren't here in time. */
    lateLettering: Promise<unknown> | null
  ) {
    const renderer = this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })
    renderer.debug.checkShaderErrors = false // asking makes the browser wait for each shader
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFSoftShadowMap
    this.followPicture()
    this.measure()

    const world = new World()
    const kit = createKit(T, renderer)
    const drawables = new Map(site.cartridges.map((cartridge, index) => [cartridge.id, drawableOf(cartridge, index, site.designs[cartridge.design]!)]))
    const reachable = this.reaching = new Reaching(canvas, this.camera, pins)
    const size = () => this.size
    const pointer = () => reachable.pointer.inside ? reachable.pointer : { x: 0, y: 0 }

    const console = makeConsole(kit, world, reachable)
    this.tv = makeTv(kit, world, { site, tuning, drawables, reachable, report })
    this.cartridges = makeCartridges(kit, world, { site, drawables, reachable, report, lean: () => pointer().x })
    this.pinball = makePinball(kit, world, { tuning, reachable, report })
    this.parts = [
      makeRoom(kit, world, site, tuning),
      this.tv,
      console,
      this.cartridges,
      this.pinball,
      makeLamp(kit, world, { site, tuning, reachable }),
      makeSwatches(kit, world, { camera: this.camera, reachable, size }),
      makeCamera(this.camera, { tuning, pointer, steady: this.tv.steady })
    ]
    this.lens = makeLens(renderer, world, this.camera, { size, level: this.tv.level, tuning })
    this.shadows = new Shadows(world)

    this.listen()
    void lateLettering?.then(() => {
      if (this.listeners.signal.aborted) return
      console.repaint()
      this.cartridges.repaint()
      this.pinball.repaint()
    }, () => {})
    this.request = requestAnimationFrame(this.frame)
  }

  show(scene: Scene) {
    for (const part of [...this.parts, this.lens]) part.show?.(scene, this.scene)
    this.scene = scene
  }

  pressScreen() {
    this.tv.press()
  }

  dispose() {
    this.listeners.abort()
    cancelAnimationFrame(this.request)
    this.renderer.dispose()
  }

  private readonly frame = (now: number) => {
    this.request = requestAnimationFrame(this.frame)
    const elapsed = Math.max(0, now - this.last)
    this.last = now
    if (this.scene?.reading) return // the text version covers the room
    this.followPicture()
    this.sharpen(now, elapsed)
    this.measure()
    const still = this.scene === null || this.scene.paused || this.scene.reducedMotion
    const frame: Frame = {
      now: performance.now(),
      dt: Math.min(50, elapsed) / 1000,
      still,
      castMoved: this.shadows.disturb
    }
    for (const part of this.parts) part.frame?.(frame)
    this.shadows.frame()
    this.lens.frame?.(frame)
    this.reaching.frame(this.press?.moved ?? false, this.scene?.usingKeys ?? false)
  }

  private followPicture() {
    const { exposure, pixels } = this.tuning().picture
    this.renderer.toneMappingExposure = 1.05 * exposure
    if (pixels === this.pixels) return
    this.pixels = pixels
    // pixel art is drawn small and printed on the screen's own pixels, so there is nothing to soften
    const density = window.devicePixelRatio || 1
    this.sharpness = pixels ? new Sharpness(density, density) : new Sharpness(Math.min(density, SHARP))
    this.canvas.style.imageRendering = pixels ? "pixelated" : "auto"
    this.renderer.setPixelRatio(this.sharpness.ratio)
  }

  private sharpen(now: number, elapsed: number) {
    if (now - this.started < WARM_UP || !this.sharpness.measure(elapsed)) return
    this.renderer.setPixelRatio(this.sharpness.ratio)
  }

  private measure() {
    const w = this.canvas.clientWidth || 1
    const h = this.canvas.clientHeight || 1
    if (w === this.size.w && h === this.size.h) return
    Object.assign(this.size, { w, h })
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private listen() {
    const { canvas } = this
    const { signal } = this.listeners
    canvas.addEventListener("pointerdown", (event) => {
      canvas.setPointerCapture(event.pointerId)
      if (this.playPinball(event)) return
      this.press = { x: event.clientX, y: event.clientY, at: event.timeStamp, moved: false }
      this.reaching.aim(event.clientX, event.clientY)
      this.aimAtScreen()
    }, { signal })
    canvas.addEventListener("pointermove", (event) => {
      this.reaching.aim(event.clientX, event.clientY)
      this.aimAtScreen()
      if (this.press === null) return
      const dx = event.clientX - this.press.x
      const dy = event.clientY - this.press.y
      if (Math.hypot(dx, dy) > TAP_SLOP) this.press.moved = true
      if (this.press.moved) this.cartridges.drag(dx, dy, Math.max(60, this.size.w * (this.camera.aspect < 1 ? 0.4 : 0.16)))
    }, { signal })
    canvas.addEventListener("pointerup", (event) => {
      this.pinball.lift(event.pointerId)
      const { press } = this
      this.press = null
      if (press === null) return
      this.reaching.aim(event.clientX, event.clientY)
      const dx = event.clientX - press.x
      if (press.moved) this.cartridges.release(dx, event.clientY - press.y, dx / Math.max(16, event.timeStamp - press.at))
      else this.tap()
    }, { signal })
    canvas.addEventListener("pointercancel", (event) => {
      this.pinball.lift(event.pointerId)
      if (this.press?.moved) this.cartridges.release(0, 0, 0)
      this.press = null
    }, { signal })
    canvas.addEventListener("pointerleave", () => {
      this.reaching.pointer.inside = false
    }, { signal })
    this.listenToWheel(signal)
  }

  /**
   * While a ball is moving every press is a flipper, except along the top, which is always a way out.
   * Before that, pressing the machine pulls the plunger.
   */
  private playPinball(event: PointerEvent): boolean {
    if (this.scene?.shot !== "pinball") return false
    this.reaching.aim(event.clientX, event.clientY)
    const onMachine = this.reaching.touches(Target.Pinball())
    if (!onMachine && (!this.pinball.busy() || this.reaching.pointer.y > 0.78)) return false
    this.pinball.press(event.pointerId, this.reaching.pointer.x < 0 ? "left" : "right")
    return true
  }

  private listenToWheel(signal: AbortSignal) {
    let sum = 0
    let at = 0
    this.canvas.addEventListener("wheel", (event) => {
      if (this.scene === null || this.scene.ring === null) return
      event.preventDefault()
      sum += Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (Math.abs(sum) < 50 || event.timeStamp - at < 160) return
      this.report(StageFact.TappedBesideFront({ step: Math.sign(sum) }))
      sum = 0
      at = event.timeStamp
    }, { signal, passive: false })
  }

  private aimAtScreen() {
    if (!this.tv.steady()) return
    const height = this.reaching.heightOn(this.tv.screen)
    if (height !== null) this.tv.aimAt(height)
  }

  /** Beside the front cartridge is a page-turn, on a cartridge or not. Above and below are nothing. */
  private tap() {
    const target = this.reaching.under()
    const ring = this.scene?.ring ?? null
    if (ring === null) return this.report(target === null ? StageFact.TappedNothing() : StageFact.TappedTarget({ target }))
    const front = Object.entries(this.scene?.places ?? {})
      .find(([, place]) => place._tag === "Ringed" && place.index === ring.front)?.[0]
    if (front === undefined) return
    if (target?._tag === "Cartridge" && target.id === front) return this.report(StageFact.TappedTarget({ target }))
    const bounds = this.reaching.bounds(Target.Cartridge({ id: front }))
    if (bounds === null) return
    const { clientX, clientY } = this.reaching.pointer
    const step = clientX < bounds.x ? -1 : clientX > bounds.x + bounds.w ? 1 : 0
    const reach = bounds.h * 0.45
    const level = clientY > bounds.y - reach && clientY < bounds.y + bounds.h + reach
    const turns = step !== 0 && ring.front + step >= 0 && ring.front + step < ring.count
    this.report(level && turns ? StageFact.TappedBesideFront({ step }) : StageFact.TappedNothing())
  }
}
