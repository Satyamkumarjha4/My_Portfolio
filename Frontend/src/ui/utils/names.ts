// "Satyam Kumar Jha" → "SKJ" (the name mark in the top bar)
export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase())
    .join("")

// "Satyam Kumar Jha" → ["Satyam", "Kumar Jha"]: the hero puts the first name on its own line.
export const splitName = (name: string): [string, string] => {
  const [first, ...rest] = name.trim().split(/\s+/)
  return [first ?? "", rest.join(" ")]
}
