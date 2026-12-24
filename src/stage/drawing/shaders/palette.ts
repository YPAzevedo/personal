/** Every colour the pixel art may use, as ramps from dark to light. Add to a ramp to make it smoother. */
const RAMPS = {
  night: ["#07070b", "#0f1018", "#191b28", "#272a3d", "#3a3f5a", "#565d80", "#8089ad", "#b4bdd8"],
  wood: ["#120d0b", "#211612", "#38231a", "#583621", "#85522b", "#b87d3f", "#e2b070"],
  metal: ["#1f1f22", "#343436", "#504f4e", "#74716c", "#9e998e", "#cbc5b4", "#f7f2e0"],
  lamplight: ["#1d1b12", "#353022", "#4f492f", "#746a3a", "#9c8a36", "#cdb02c", "#ffdf3f", "#e0d08c", "#fff5a0"],
  red: ["#3c141c", "#7d2229", "#c83c2f", "#f0803a"],
  pink: ["#351a30", "#77305e", "#cc4f8b", "#f7a3c4"],
  purple: ["#211640", "#46307e", "#8560cc", "#9a62f2", "#bda2ee"],
  blue: ["#10284a", "#235a9e", "#4b9be0", "#4fb8f5", "#a0dcf6"],
  green: ["#0f2b2b", "#1c594f", "#37987a", "#8bd06a", "#a4f552"]
}

type Triple = readonly [number, number, number]

const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16) / 255
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

/** Oklab: a colour space where equal distances look equally different, so "nearest" means what it says. */
const oklab = (hex: string): Triple => {
  const [r, g, b] = [linear(channel(hex, 1)), linear(channel(hex, 3)), linear(channel(hex, 5))] as const
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

export const PALETTE: ReadonlyArray<string> = Object.values(RAMPS).flat()

/** The colours as the screen takes them, 0 to 1. */
export const PALETTE_RGB = PALETTE.map((hex): Triple => [channel(hex, 1), channel(hex, 3), channel(hex, 5)])

/** The same colours in Oklab. */
export const PALETTE_LAB = PALETTE.map(oklab)
