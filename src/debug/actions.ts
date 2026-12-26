import type { Scene } from "#domain/Scene"
import { Target } from "#domain/Target"
import type { Site } from "#site"
import { StageFact } from "../stage/services/Stage.ts"

/** Something the menu can make happen, by reporting what a visitor would have done. */
export interface Action {
  readonly id: string
  readonly group: "Go to" | "Play" | "Make happen"
  readonly label: string
  readonly facts: (scene: Scene) => ReadonlyArray<StageFact>
}

const tap = (target: Target) => StageFact.TappedTarget({ target })
const toDesk = StageFact.TappedNothing()
const go = (id: string, label: string, ...targets: ReadonlyArray<Target>): Action => ({
  id,
  group: "Go to",
  label,
  facts: () => [toDesk, ...targets.map(tap)]
})
const happen = (id: string, label: string, ...facts: ReadonlyArray<StageFact>): Action => ({
  id,
  group: "Make happen",
  label,
  facts: () => facts
})

export const actionsFor = (site: Site): ReadonlyArray<Action> => [
  go("desk", "Desk"),
  go("box", "Box of cartridges", Target.Box()),
  go("lamp", "Lamp colours", Target.Lamp()),
  go("pinball", "Pinball", Target.Pinball()),
  go("text", "Text version", Target.Switch({ name: "read" })),
  ...site.cartridges.map(({ id, title }): Action => ({
    id: `play-${id}`,
    group: "Play",
    label: title,
    facts: ({ places, slot }) => {
      if (slot === id) return [toDesk]
      // the first in the ring is already in front; any other takes one press to get there and one to play
      const first = Object.keys(places).find((other) => other !== slot)
      const cartridge = tap(Target.Cartridge({ id }))
      return [toDesk, tap(Target.Box()), ...(first === id ? [cartridge] : [cartridge, cartridge])]
    }
  })),
  { id: "eject", group: "Play", label: "Eject", facts: () => [toDesk, tap(Target.Switch({ name: "eject" }))] },
  happen("motion", "Pause or play motion", tap(Target.Switch({ name: "motion" }))),
  { id: "launch", group: "Make happen", label: "Launch the ball", facts: ({ shot }) =>
    shot === "pinball" ? [tap(Target.Plunger())] : [toDesk, tap(Target.Pinball()), tap(Target.Plunger())] },
  happen("signal", "Find the pinball signal", StageFact.FoundSignal()),
  happen("broken", "3D room fails to start", StageFact.FailedStartStage({ reason: "Debug menu" })),
  happen("mended", "3D room starts", StageFact.StartedStage())
]
