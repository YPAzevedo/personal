const WIDTH = 140

/** JSON a person can read: whatever fits on a line stays on one, and what doesn't is its parts, printed the same way. */
export const print = (value: unknown, indent = ""): string => {
  const line = JSON.stringify(value, null, 1)?.replace(/\n\s*/g, " ") ?? "null"
  if (value === null || typeof value !== "object" || indent.length + line.length <= WIDTH) return line
  const deeper = `${indent}  `
  const [open, close, parts] = Array.isArray(value)
    ? ["[", "]", value.map((each) => print(each, deeper))]
    : ["{", "}", Object.entries(value).map(([key, each]) => `${JSON.stringify(key)}: ${print(each, deeper)}`)]
  return `${open}\n${parts.map((part) => deeper + part).join(",\n")}\n${indent}${close}`
}
