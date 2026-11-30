import type React from "react"
import { Link, useLocation } from "react-router-dom"
import { scrollToSection } from "../utils/scrollToSection"

type Props = Omit<React.ComponentProps<typeof Link>, "to"> & { id: string }

// A link to a section of the home page. On the home page it scrolls there in place; anywhere
// else (a project page) it is an ordinary link to /#id, and the router lands on the section.
// Ctrl/Cmd/Shift/middle clicks keep their normal meaning.
export const SectionLink: React.FC<Props> = ({ id, onClick, ...rest }) => {
  const { pathname } = useLocation()
  return (
    <Link
      {...rest}
      to={id === "top" ? "/" : `/#${id}`}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented || pathname !== "/") return
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        if (scrollToSection(id)) e.preventDefault()
      }}
    />
  )
}

export default SectionLink
