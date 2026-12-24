import { BrowserKeyValueStore, BrowserRuntime } from "@effect/platform-browser"
import { Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { App } from "./App.ts"
import "./index.css"
import { site } from "./site.ts"

const Main = BrowserHost.mount(App, { site }, document.getElementById("root")!).pipe(
  Layer.provide(BrowserKeyValueStore.layerLocalStorage)
)

Layer.launch(Main).pipe(BrowserRuntime.runMain)
