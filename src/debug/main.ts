/** The debug build's entry: the same app, with a stage and dials the menu can reach. Nothing on the site imports this folder. */
import { BrowserKeyValueStore, BrowserRuntime } from "@effect/platform-browser"
import { Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { App } from "../App.ts"
import "../index.css"
import { site } from "../site.ts"
import { Menu } from "./Menu.ts"
import "./menu.css"
import { Meter } from "./services/Meter.ts"
import { Remote } from "./services/Remote.ts"
import { Tweaks } from "./services/Tweaks.ts"

const Main = Layer.mergeAll(
  BrowserHost.mount(App, { site }, document.getElementById("root")!),
  BrowserHost.mount(Menu, {}, document.getElementById("debug")!, { key: "debug", head: false })
).pipe(
  Layer.provide([Remote.stage, Meter.layer]),
  Layer.provide([Remote.layer, Tweaks.dials]),
  Layer.provide(Tweaks.layer),
  Layer.provide(BrowserKeyValueStore.layerLocalStorage)
)

Layer.launch(Main).pipe(BrowserRuntime.runMain)
