import { BrowserRuntime } from "@effect/platform-browser"
import { Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { Workshop } from "./services/Workshop.ts"
import { Studio } from "./Studio.ts"
import "./studio.css"

const Main = BrowserHost.mount(Studio, {}, document.getElementById("root")!).pipe(Layer.provide(Workshop.layer))

Layer.launch(Main).pipe(BrowserRuntime.runMain)
