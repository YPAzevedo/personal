import { type Cartridge, wordsOf } from "#domain/Cartridge"
import type { Box, Design, FontName, Layer } from "#domain/Design"
import { fitText, pix, seeded } from "../canvas.js"
import { ICON } from "./icons.js"
import { SCENES } from "./scenes.js"
import { scuff } from "./wear.js"

/** `{s}` is where the size goes. */
const FONTS: Readonly<Record<FontName, string>> = {
  poster: "700 {s}px Jost",
  "poster light": "500 {s}px Jost",
  "poster italic": "italic 700 {s}px Jost",
  "poster light italic": "italic 500 {s}px Jost",
  arcade: "{s}px Bungee",
  rounded: "800 {s}px Nunito",
  plain: "600 {s}px Inter",
  typewriter: "500 {s}px \"IBM Plex Mono\""
}
/** What must be loaded before anything is painted, the TV's font included. */
export const LETTERING = ["8px \"Press Start 2P\"", ...Object.values(FONTS).map((font) => font.replace("{s}", "20"))]
const SMALLEST = 5 // px

/** Who the label is for, which is all a layer knows beyond its own box. */
export interface Subject {
  readonly cartridge: Cartridge
  readonly words: Readonly<Record<string, string>>
  readonly seed: number
  /** 1% of the label's width, which lines are measured in. */
  readonly unit: number
}

type Brush = CanvasRenderingContext2D
type Painter<L extends Layer> = (g: Brush, layer: L, w: number, h: number, subject: Subject) => void

const inkFor = ({ cartridge }: Subject) => (color: string) => color === "accent" ? cartridge.color : color

export const fillIn = (text: string, words: Subject["words"]) =>
  text.replace(/\{([^}]+)\}/g, (whole, name: string) => words[name] ?? whole)

const CASES = {
  typed: (text: string) => text,
  upper: (text: string) => text.toUpperCase(),
  lower: (text: string) => text.toLowerCase()
}

/** The outline of a box, `inset` from its edge. Round 100 is an ellipse. */
const outline = (g: Brush, w: number, h: number, round: number, inset = 0) => {
  const [width, height] = [Math.max(0, w - inset * 2), Math.max(0, h - inset * 2)]
  g.beginPath()
  g.roundRect(inset, inset, width, height, { x: (width / 200) * round, y: (height / 200) * round })
}

/** A blend that starts and ends exactly at the edges of the box, whatever the angle. */
const blend = (g: Brush, w: number, h: number, degrees: number, colors: ReadonlyArray<string>) => {
  const angle = (degrees * Math.PI) / 180
  const [x, y] = [Math.cos(angle), Math.sin(angle)]
  const reach = (Math.abs(w * x) + Math.abs(h * y)) / 2
  const gradient = g.createLinearGradient(w / 2 - x * reach, h / 2 - y * reach, w / 2 + x * reach, h / 2 + y * reach)
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

const PAINTERS: { readonly [Tag in Layer["_tag"]]: Painter<Extract<Layer, { _tag: Tag }>> } = {
  Group: (g, { layers }, w, h, subject) => paintLayers(g, layers, w, h, subject),

  Fill: (g, { angle, colors, round }, w, h, subject) => {
    const inks = colors.map(inkFor(subject))
    if (inks[0] === undefined) return
    g.fillStyle = inks.length === 1 ? inks[0] : blend(g, w, h, angle, inks)
    outline(g, w, h, round)
    g.fill()
  },

  Stripes: (g, { colors, count, direction, gap }, w, h, subject) => {
    const step = (direction === "across" ? w : h) / count
    const thick = step * (1 - gap / 100)
    for (let i = 0; i < count && colors.length > 0; i++) {
      g.fillStyle = inkFor(subject)(colors[i % colors.length]!)
      if (direction === "across") g.fillRect(i * step, 0, thick, h)
      else g.fillRect(0, i * step, w, thick)
    }
  },

  Frame: (g, { color, round, thickness }, w, h, subject) => {
    g.lineWidth = thickness * subject.unit
    g.strokeStyle = inkFor(subject)(color)
    outline(g, w, h, round, g.lineWidth / 2)
    g.stroke()
  },

  Text: (g, { align, color, font, letters, outline, text }, w, h, subject) => {
    const words = CASES[letters](fillIn(text, subject.words))
    const ink = inkFor(subject)
    fitText(g, words, FONTS[font], w, Math.round(h), SMALLEST)
    g.textAlign = align
    g.textBaseline = "middle"
    const x = { left: 0, center: w / 2, right: w }[align]
    if (outline !== null) {
      g.lineJoin = "round"
      g.lineWidth = outline.thickness * subject.unit
      g.strokeStyle = ink(outline.color)
      g.strokeText(words, x, h / 2)
    }
    g.fillStyle = ink(color)
    g.fillText(words, x, h / 2)
  },

  Picture: (g, { scene }, w, h, { cartridge, seed }) =>
    SCENES[scene === "own" ? cartridge.picture : scene](g, 0, 0, w, h, cartridge, seed),

  Sprite: (g, { art, fill, line }, w, h, subject) => {
    const rows = typeof art === "string" ? ICON[art === "own" ? subject.cartridge.icon : art] : art
    const columns = Math.max(1, ...rows.map((row) => row.length))
    const ink = inkFor(subject)
    g.scale(w / columns, h / Math.max(1, rows.length))
    pix(g).spr(rows, 0, 0, { o: ink(line), w: ink(fill) }, 1)
  }
}

/** Paints a layer in its box. The layer only ever sees its own width and height, from its own corner. */
const paintLayer = (g: Brush, layer: Layer, w: number, h: number, subject: Subject) => {
  const [x, y, width, height] = pixels(layer.at, w, h)
  g.save()
  g.translate(x + width / 2, y + height / 2)
  g.rotate(((layer.turn ?? 0) * Math.PI) / 180)
  g.translate(-width / 2, -height / 2)
  ;(PAINTERS[layer._tag] as Painter<Layer>)(g, layer, width, height, subject)
  g.restore()
}

const paintLayers = (g: Brush, layers: ReadonlyArray<Layer>, w: number, h: number, subject: Subject) => {
  for (const layer of layers) paintLayer(g, layer, w, h, subject)
}

const pixels = ([x, y, width, height]: Box, w: number, h: number) =>
  [(x * w) / 100, (y * h) / 100, (width * w) / 100, (height * h) / 100] as const

/** A whole label, scuffed by the years. */
export const paintLabel = (g: Brush, w: number, h: number, options: {
  readonly design: Design
  readonly cartridge: Cartridge
  readonly index: number
  readonly owner: string
}) => {
  const { cartridge, design, index, owner } = options
  const seed = (index + 1) * 97
  paintLayers(g, design.layers, w, h, { cartridge, words: wordsOf(cartridge, index, owner), seed, unit: w / 100 })
  scuff(g, w, h, seeded(seed + 5))
}
