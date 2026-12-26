import type { Cartridge } from "#domain/Cartridge"
import { Program, type Scene } from "#domain/Scene"
import { Target } from "#domain/Target"
import type { Tuning } from "#domain/Tuning"
import type { Site } from "#site"
import { Color, PointLight, type Scene as World, SpotLight } from "three"
import { StageFact } from "../../services/Stage.ts"
import { pix } from "../canvas.js"
import type { Drawable } from "../drawable.ts"
import type { Frame, Part, Reachable, Report } from "../frame.ts"
import type { Kit } from "../models/kit.js"
import { fuse } from "../models/fuse.ts"
import { buildTv, SCREEN } from "../models/tv.js"
import { createBeeper } from "../screen/beep.js"
import { Boot, Broadcast, programFor, Snow } from "../screen/programs.js"
import { Tube } from "../screen/tube.js"
import { T } from "../three.ts"

/** What a cartridge can run. Write a new kind in screen/programs.js. */
interface Running {
  readonly action: string | null
  readonly draw: (ctx: CanvasRenderingContext2D, paint: ReturnType<typeof pix>, now: number) => void
  readonly press?: (now: number) => void
  readonly steer?: (paddle: Scene["paddle"]) => void
  readonly aim?: (height: number) => void
}

export interface Television extends Part {
  readonly press: () => void
  /** Average brightness of the picture, which the lens blooms by. */
  readonly level: () => number
  /** True while a game is running and the camera should hold still. */
  readonly steady: () => boolean
  readonly aimAt: (height: number) => void
  readonly screen: ReturnType<typeof buildTv>["screenMesh"]
}

export const makeTv = (kit: Kit, world: World, options: {
  readonly site: Site
  readonly tuning: () => Tuning
  readonly drawables: ReadonlyMap<string, Drawable>
  readonly reachable: Reachable
  readonly report: Report
}): Television => {
  const { drawables, reachable, report, site, tuning } = options
  const tube = new Tube(T)
  const model = buildTv(kit, tube.material)
  const light = makeGlow(world)
  fuse(model.object)
  world.add(model.object)
  reachable.set(Target.Screen(), { nodes: [model.screenMesh] })

  let still = false
  let action: string | null = null
  let channel = ""
  let slot: string | null = null
  const env = {
    still: () => still,
    now: () => performance.now(),
    owner: () => site.name,
    say: (text: string) => report(StageFact.AnnouncedOnScreen({ text })),
    beep: createBeeper()
  }
  let running: Running = new Snow(env)

  const start = (program: Program) => {
    const find = (id: Cartridge["id"], make: (cartridge: Drawable) => Running): Running => {
      const cartridge = drawables.get(id)
      return cartridge === undefined ? new Snow(env) : make(cartridge)
    }
    running = Program.match(program, {
      Snow: (): Running => new Snow(env),
      Booting: ({ id }) => find(id, (cartridge) => new Boot(cartridge, env, performance.now())),
      Showing: ({ id }) => find(id, (cartridge) => programFor(cartridge, env)),
      Broadcast: ({ best }) => new Broadcast(best, env)
    })
  }

  const drawChannel = () => {
    const number = slot === null ? null : drawables.get(slot)?.ch ?? null
    const lit = number !== null && tube.on > 0.01
    const next = `${number}${lit}`
    if (next === channel) return
    channel = next
    const g = model.chCanvas.getContext("2d")!
    g.fillStyle = "#080202"
    g.fillRect(0, 0, 64, 24)
    g.font = "14px \"Press Start 2P\", monospace"
    g.textBaseline = "top"
    g.fillStyle = lit ? "#ff3a24" : "#2a0b08"
    g.fillText(number ?? "--", 18, 5)
    model.chTex.needsUpdate = true
  }

  return {
    screen: model.screenMesh,
    level: () => tube.level,
    steady: () => running.aim !== undefined,
    aimAt: (height) => running.aim?.(height),
    press: () => {
      running.press?.(performance.now())
      tube.glitch(performance.now(), 120)
    },
    show: (scene, before) => {
      const now = performance.now()
      if (before !== null && scene.screen.on !== before.screen.on) tube.power(scene.screen.on, scene.pace.power, now)
      if (!isSame(scene.screen.program, before?.screen.program)) {
        start(scene.screen.program)
        if (scene.screen.program._tag !== "Snow") tube.glitch(now, 200)
      }
      running.steer?.(scene.paddle)
      slot = scene.slot
    },
    frame: (frame) => {
      still = frame.still
      running.draw(tube.ctx, pix(tube.ctx), frame.now)
      const noisy = running instanceof Snow
      tube.update(frame, { still, noisy, strength: tuning().picture.crt })
      light(tube, noisy, frame, tuning().lights.tv)
      drawChannel()
      model.ledMat.emissiveIntensity = tube.on > 0.01 ? 2.5 : 0.3
      if (running.action !== action) {
        action = running.action
        report(StageFact.ChangedScreenAction({ action }))
      }
    }
  }
}

const isSame = (a: Program, b: Program | undefined) =>
  a._tag === b?._tag && JSON.stringify(a) === JSON.stringify(b)

/** The room is lit by whatever is on screen. Snow flickers it far more than a picture does. */
const makeGlow = (world: World) => {
  const beam = new SpotLight(0x9fb4d8, 2.4, 3.5, 1.15, 1, 2)
  beam.position.set(SCREEN.x, SCREEN.y, -0.06)
  beam.target.position.set(SCREEN.x, 0.05, 1.4)
  beam.castShadow = true
  beam.shadow.mapSize.set(1024, 1024)
  Object.assign(beam.shadow, { bias: -0.0005, radius: 3 })
  Object.assign(beam.shadow.camera, { near: 0.12, far: 3.5 })
  const bounce = new PointLight(0x9fb4d8, 0.35, 1.2, 2)
  bounce.position.set(0.32, 0.1, 0.3)
  world.add(beam, beam.target, bounce)
  const white = new Color("#cfdcf0")

  return (tube: Tube, noisy: boolean, { now, still }: Frame, strength: number) => {
    const bar = (((-now / 1000) * 0.045) % 1) + 1
    const hum = Math.exp(-Math.pow((0.5 - (bar % 1)) * 3, 2))
    const flicker = still ? 1 : (noisy ? 0.8 + Math.random() * 0.35 : 0.97 + Math.random() * 0.05) + 0.04 * hum
    beam.color.copy(tube.color).lerp(white, 0.3)
    bounce.color.copy(beam.color)
    beam.intensity = ((0.7 + 3.4 * tube.level) * tube.on * (1 - 0.15 * Math.max(0, tube.level - 0.25)) + 2.2 * tube.flash) *
      flicker * strength
    bounce.intensity = (0.12 + 0.5 * tube.level) * tube.on * flicker * strength
  }
}
