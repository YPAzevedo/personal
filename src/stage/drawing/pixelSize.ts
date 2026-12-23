import type { Scene } from "#domain/Scene"

interface Size {
  readonly w: number
  readonly h: number
}

/** The fewest pixels that keep a close-up readable: the TV's text, and the score on the pinball table. */
const READABLE: Partial<Record<Scene["shot"], Size>> = {
  play: { w: 560, h: 440 },
  pinball: { w: 190, h: 300 }
}

/** How many screen pixels wide one pixel of the art is. `across` of them fit the short side. */
export const pixelSize = ({ h, w }: Size, shot: Scene["shot"], across: number): number => {
  const size = Math.round(Math.min(w, h) / across)
  const need = READABLE[shot]
  const most = need === undefined ? size : Math.floor(Math.min(w / need.w, h / need.h))
  return Math.max(1, Math.min(size, most))
}
