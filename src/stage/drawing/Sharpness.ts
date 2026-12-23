/** The most pixels per layout pixel worth drawing the room at. */
export const SHARP = 1.75

const WINDOW = 50 // frames to judge by
const SLOW = 1000 / 45 // ms a frame may take before it shows
const STEP = 0.82
const HICCUP = 200 // ms: a hidden tab or a loading pause, not a slow device

/**
 * Finds how many pixels a device can draw smoothly. It starts at the sharpest and steps
 * down only while that helps: a phone saving battery is slow at any size, so it gets its
 * sharpness back.
 */
export class Sharpness {
  ratio: number
  private frames = 0
  private total = 0
  private before: { readonly ratio: number; readonly average: number } | null = null
  private settled = false

  constructor(private readonly sharpest: number, private readonly softest = Math.min(1, sharpest)) {
    this.ratio = sharpest
  }

  /** Takes how long the last frame took. Returns true when `ratio` changed. */
  measure(ms: number): boolean {
    if (this.settled || ms > HICCUP) return false
    this.total += ms
    if (++this.frames < WINDOW) return false
    const average = this.total / this.frames
    this.frames = this.total = 0
    const { before, ratio } = this
    if (before !== null && average > before.average * 0.92) {
      this.settled = true
      this.ratio = before.ratio
      return true
    }
    if (average <= SLOW || ratio <= this.softest) return false
    this.before = { ratio, average }
    this.ratio = Math.max(this.softest, ratio * STEP)
    return true
  }

  get sharp() {
    return this.ratio === this.sharpest
  }
}
