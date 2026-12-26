/** `bun run studio`: the studio, and beside it the room, which reloads when the studio saves. */
import { Schema } from "effect"
import { print } from "../content/print.ts"
import room from "../debug/index.html"
import { Shelf } from "../domain/Cartridge.ts"
import { site } from "../site.ts"
import studio from "./index.html"

const file = Bun.file(new URL("../content/shelf.json", import.meta.url))

const hostname = "localhost" // the studio writes to your files, so nobody else on the network may reach it

/** Reloads whenever a file it uses changes, which a saved shelf is. */
const desk = Bun.serve({ hostname, port: 3000, development: { hmr: true, console: true }, routes: { "/": room } })

/** Never reloads by itself: there may be work on the bench. */
const workshop = Bun.serve({
  hostname,
  port: 3001,
  development: { hmr: false },
  routes: {
    "/": studio,
    "/room": Response.redirect(desk.url.href),
    "/shelf": {
      GET: async () => Response.json({ shelf: await file.json(), owner: site.name }),
      PUT: async (request) => {
        try {
          const shelf = Schema.decodeUnknownSync(Shelf)(await request.json())
          await file.write(`${print(shelf)}\n`)
          return new Response(null, { status: 204 })
        } catch (error) {
          return new Response(error instanceof Error ? error.message : "That isn't a shelf", { status: 400 })
        }
      }
    }
  }
})

console.log(`🎨 Studio at ${workshop.url}\n📺 Room at ${desk.url}`)
