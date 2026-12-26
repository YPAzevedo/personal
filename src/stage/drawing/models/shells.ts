import type { ShellName } from "#domain/Design"

/** The plastic a cartridge can be made of. Sizes are in metres; `label` is how wide, how tall and how high up it is. */
export interface Shell {
  readonly w: number
  readonly h: number
  readonly label: { readonly w: number; readonly h: number; readonly y: number }
  readonly ridge: "top" | "bottom"
  readonly color: number
  readonly roughness: number
}

export const SHELLS: Readonly<Record<ShellName, Shell>> = {
  pocket: { w: 0.1, h: 0.115, label: { w: 0.084, h: 0.074, y: 0.05 }, ridge: "top", color: 0xbdbab3, roughness: 0.55 },
  grey: { w: 0.12, h: 0.14, label: { w: 0.1, h: 0.084, y: 0.094 }, ridge: "bottom", color: 0x8b8d97, roughness: 0.55 },
  black: { w: 0.13, h: 0.12, label: { w: 0.114, h: 0.07, y: 0.044 }, ridge: "top", color: 0x1c1c21, roughness: 0.5 }
}

/** The size of a label in pixels, at a given width. */
export const labelSize = (shell: ShellName, w: number) => ({ w, h: Math.round((w * SHELLS[shell].label.h) / SHELLS[shell].label.w) })
