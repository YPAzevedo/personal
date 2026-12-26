import { expect, test } from "bun:test"

/** Everything a page would download, built as build.ts does but kept in memory. */
const built = async (page: string) => {
  const { outputs } = await Bun.build({ entrypoints: [page], minify: true, splitting: true, target: "browser" })
  const text = outputs.filter(({ path }) => /\.(js|css|html)$/.test(path)).map((output) => output.text())
  return (await Promise.all(text)).join("\n")
}
const TRACES = ["goyago/debug/", "DebugMenu", "debug-tweaks", ".debug-open"]
const STUDIO = ["goyago/studio/", "StudioMessage", "PickedLayer", ".board"]

test("the site has no trace of the debug menu or the studio, and the debug build has all of it", async () => {
  const [site, debug] = await Promise.all([built("src/index.html"), built("src/debug/index.html")])
  for (const trace of TRACES) {
    expect(site).not.toContain(trace)
    expect(debug).toContain(trace)
  }
  for (const trace of STUDIO) expect(site + debug).not.toContain(trace)
}, 60_000)

test("the debug page is the site's page, plus somewhere to put the menu", async () => {
  const [site, debug] = await Promise.all(["src/index.html", "src/debug/index.html"].map((path) => Bun.file(path).text()))
  expect(debug).toBe(site!.replace("<div id=\"root\"></div>", "<div id=\"root\"></div>\n    <div id=\"debug\"></div>"))
})
