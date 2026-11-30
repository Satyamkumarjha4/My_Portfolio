// The sections of the home page, in the order they appear. Home renders them in this order
// and the navigation tabs and footer links are built from the same list, so reordering the
// page is a change to this array only.
//
// `top` is the hero (no tab: the logo scrolls to it). `contact` is the footer.
export interface SectionConfig {
  id: string
  // Tab / link text. Absent = no tab.
  label?: string
}

export const SECTIONS: readonly SectionConfig[] = [
  { id: "top" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
]

export const NAV_SECTIONS = SECTIONS.filter((s): s is SectionConfig & { label: string } => Boolean(s.label))

// Where the reading order is followed by the scroll-spy (the hero has no tab).
export const NAV_IDS: readonly string[] = NAV_SECTIONS.map((s) => s.id)

// An invisible element at the very end of the page. The footer is short, so it may never
// reach the "reading band" the scroll-spy watches; reaching the end of the page selects it.
export const PAGE_END_ID = "page-end"
