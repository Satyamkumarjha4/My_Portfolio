// Parser for the plain-text fields of the content files (see RichText.tsx for the rules).
export type Block =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] }

export const parseRichText = (text: string): Block[] => {
  const blocks: Block[] = []
  let paragraph: string[] = []
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join("\n") })
    paragraph = []
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) {
      flush()
    } else if (line.startsWith("## ")) {
      flush()
      const heading = line.slice(3).trim()
      if (heading) blocks.push({ kind: "heading", text: heading })
    } else if (line.startsWith("- ")) {
      flush()
      const item = line.slice(2).trim()
      const last = blocks[blocks.length - 1]
      if (!item) continue
      if (last?.kind === "list") last.items.push(item)
      else blocks.push({ kind: "list", items: [item] })
    } else {
      // A bullet list ends at the first line that is not a bullet.
      paragraph.push(line)
    }
  }
  flush()
  return blocks
}
