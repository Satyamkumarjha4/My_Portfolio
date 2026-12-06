// The sections of the home page, in the order they appear. Home renders them in this order and
// the top bar and footer links are built from the same list, so reordering the page is a change
// to this array only.
//
// `top` is the hero (no link: the name mark goes there). `terminus` is the end of the page,
// with the contact details.
export interface SectionConfig {
  id: string
  // Link text in the top bar. Absent = no link.
  label?: string
}

export const SECTIONS: readonly SectionConfig[] = [
  { id: "top" },
  { id: "journey", label: "My journey" },
  { id: "toolkit", label: "My toolkit" },
  { id: "terminus", label: "Contact me" },
]

export const NAV_SECTIONS = SECTIONS.filter((s): s is SectionConfig & { label: string } => Boolean(s.label))
