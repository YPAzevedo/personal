/**
 * Edits for anything made of lists and records, at any depth. A shelf, a cartridge, a row, a layer
 * and a layer inside a layer are all changed by these same functions, so nothing here knows which it has.
 * Nothing is changed in place: every edit returns a new tree that shares whatever stayed the same.
 */
export type Tree = null | boolean | number | string | ReadonlyArray<Tree> | { readonly [key: string]: Tree }
/** The way down to something: `["designs", "silver", "layers", 2, "color"]`. */
export type Path = ReadonlyArray<string | number>

const child = (tree: Tree | undefined, key: string | number): Tree | undefined =>
  typeof tree !== "object" || tree === null ? undefined : (tree as Readonly<Record<string | number, Tree>>)[key]

export const get = (tree: Tree, path: Path): Tree | undefined => path.reduce<Tree | undefined>(child, tree)

/** The tree with `change` made to whatever is at the path. The way there is rebuilt, and nothing else is. */
export const change = (tree: Tree, path: Path, how: (value: Tree) => Tree): Tree => {
  const [key, ...rest] = path
  if (key === undefined) return how(tree)
  const next = change(child(tree, key) ?? null, rest, how)
  return Array.isArray(tree)
    ? tree.map((each, i) => (i === key ? next : each))
    : { ...(tree as { readonly [key: string]: Tree }), [key]: next }
}

export const set = (tree: Tree, path: Path, value: Tree): Tree => change(tree, path, () => value)

/** Where something is among its siblings. */
export const parentOf = (path: Path): Path => path.slice(0, -1)
export const placeOf = (path: Path): number => Number(path.at(-1))
export const sibling = (path: Path, step: number): Path => [...parentOf(path), placeOf(path) + step]

const inList = (tree: Tree, path: Path, how: (list: ReadonlyArray<Tree>, at: number) => ReadonlyArray<Tree>): Tree =>
  change(tree, parentOf(path), (list) => Array.isArray(list) ? how(list, placeOf(path)) : list)

/** Puts a value at the path, and what was there and after it moves along. */
export const insert = (tree: Tree, path: Path, value: Tree): Tree =>
  inList(tree, path, (list, at) => list.toSpliced(at, 0, value))

export const remove = (tree: Tree, path: Path): Tree => inList(tree, path, (list, at) => list.toSpliced(at, 1))

/** Swaps it with the sibling `step` places along, or leaves everything be when there is none. */
export const move = (tree: Tree, path: Path, step: number): Tree =>
  inList(tree, path, (list, at) => {
    const other = list[at + step]
    return other === undefined ? list : list.with(at, other).with(at + step, list[at]!)
  })

/** Drops keys the shape doesn't have. */
export const without = (tree: { readonly [key: string]: Tree }, key: string) => {
  const { [key]: _, ...rest } = tree
  return rest
}
