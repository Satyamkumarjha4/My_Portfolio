// "Satyam Kumar Jha" → ["Satyam", "Kumar Jha"]: the hero puts the first name on its own line.
export const splitName = (name: string): [string, string] => {
  const [first, ...rest] = name.trim().split(/\s+/)
  return [first ?? "", rest.join(" ")]
}
