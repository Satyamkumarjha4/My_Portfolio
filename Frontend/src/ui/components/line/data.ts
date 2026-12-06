import index from "virtual:line-index"
import { site } from "../../../config/site"
import type { LineContent } from "../../../content/line"

// The content the line is drawn from: the build's small copy of the JSON files (only the fields
// the line reads, see src/content/lineIndex.ts), in the order of the files (buildLine keeps that
// order between entries of the same moment). The full records load with the case-file route.
export const LINE_CONTENT: LineContent = { ...index, site }

// The toolkit's groups of skills (from techStacks.json, in the same small copy).
export const TOOLKIT = index.toolkit
