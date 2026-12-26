import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Shelf } from "#domain/Cartridge"

export const Path = Schema.Array(Schema.Union([Schema.String, Schema.Number]))

/**
 * What happened in the studio. The first five are every edit there is: a path says what was edited,
 * so a cartridge, a row and a layer need no messages of their own.
 */
export const StudioMessage = UiSchema.TaggedEnum({
  Changed: { path: Path, value: Schema.Json },
  Added: { path: Path, value: Schema.Json },
  Copied: { path: Path },
  Moved: { path: Path, step: Schema.Number },
  Removed: { path: Path },

  PickedCartridge: { index: Schema.Number },
  PickedLayer: { layer: Path },
  Nudged: { dx: Schema.Number, dy: Schema.Number },
  PressedDelete: {},
  AddedCartridge: {},
  CopiedDesign: {},
  RenamedDesign: { name: Schema.String },
  RemovedDesign: {},
  PressedUndo: {},
  PressedRedo: {},
  PressedSave: {},
  CompletedLoad: { shelf: Shelf, owner: Schema.String },
  FailedLoad: { reason: Schema.String },
  CompletedSave: { shelf: Shelf },
  FailedSave: { reason: Schema.String }
})
export type StudioMessage = typeof StudioMessage.Type
