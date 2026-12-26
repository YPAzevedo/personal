import { BrowserKeyValueStore, BrowserRuntime } from "@effect/platform-browser"
import { Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { App } from "./App.ts"
import "./index.css"
import { site } from "./site.ts"
import { Dials } from "./stage/services/Dials.ts"
import { Stage } from "./stage/services/Stage.ts"

const Main = BrowserHost.mount(App, { site }, document.getElementById("root")!).pipe(
  Layer.provide(Stage.layer),
  Layer.provide(Dials.layer),
  Layer.provide(BrowserKeyValueStore.layerLocalStorage)
)

Layer.launch(Main).pipe(BrowserRuntime.runMain)
