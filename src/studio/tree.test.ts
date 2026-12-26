import { expect, test } from "bun:test"
import { change, get, insert, move, remove, set, sibling, type Tree } from "./tree.ts"

const tree: Tree = { a: [{ n: 1 }, { n: 2, a: [{ n: 3 }, { n: 4 }] }], b: { kept: true } }

test("the same edits work at any depth", () => {
  for (const path of [["a", 0], ["a", 1, "a", 0]]) {
    expect(get(set(tree, [...path, "n"], 9), [...path, "n"])).toBe(9)
    const there = get(tree, path)!
    const next = get(tree, sibling(path, 1))!
    expect(get(remove(tree, path), path)).toEqual(next)
    expect(get(insert(tree, path, "new"), path)).toBe("new")
    expect(get(insert(tree, path, "new"), sibling(path, 1))).toEqual(there)
    expect(get(move(tree, path, 1), path)).toEqual(next)
    expect(move(move(tree, path, 1), sibling(path, 1), -1)).toEqual(tree)
  }
})

test("an edit leaves the old tree alone, and shares what it didn't touch", () => {
  const before = structuredClone(tree)
  const next = change(tree, ["a", 1, "a", 0, "n"], (n) => Number(n) + 1)
  expect(tree).toEqual(before)
  expect(get(next, ["b"])).toBe(get(tree, ["b"])!)
  expect(get(next, ["a", 0])).toBe(get(tree, ["a", 0])!)
})

test("moving past the end changes nothing", () => {
  expect(move(tree, ["a", 0], -1)).toEqual(tree)
  expect(move(tree, ["a", 1], 1)).toEqual(tree)
})
