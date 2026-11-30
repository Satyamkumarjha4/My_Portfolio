import { useEffect } from "react"
import { site } from "../../config/site"
import pages from "../../config/pages.json"
import {
  absoluteUrl,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_SIZE,
  findRouteMeta,
  ROUTE_JSON_LD_ID,
  routeJsonLd,
  serializeJsonLd,
  type RouteMeta,
} from "../../content/meta"

// Title/description/canonical/OG for a route come from src/content/meta.ts, the same module
// the build uses to write each route's static HTML head (scripts/route-pages.mjs). The static
// head covers the first load; this keeps the tags in step when the user navigates inside the SPA.
const setAttr = (selector: string, attr: string, value: string) =>
  document.querySelector(selector)?.setAttribute(attr, value)

// A <meta property="..."> that exists only when it has a value (e.g. the share image's size,
// which is only known for the default 1200x630 card).
const setOptionalProperty = (property: string, value: string | null) => {
  const selector = `meta[property="${property}"]`
  const existing = document.querySelector(selector)
  if (value === null) {
    existing?.remove()
    return
  }
  if (existing) {
    existing.setAttribute("content", value)
    return
  }
  const tag = document.createElement("meta")
  tag.setAttribute("property", property)
  tag.setAttribute("content", value)
  document.head.appendChild(tag)
}

// The page's own structured data: one <script type="application/ld+json" id="route-jsonld">,
// present on project pages and removed everywhere else. The static HTML has the same element.
const setJsonLd = (data: Record<string, unknown> | null) => {
  const existing = document.getElementById(ROUTE_JSON_LD_ID)
  if (!data) {
    existing?.remove()
    return
  }
  const script = existing ?? document.createElement("script")
  script.setAttribute("type", "application/ld+json")
  script.id = ROUTE_JSON_LD_ID
  script.textContent = serializeJsonLd(data)
  if (!existing) document.head.appendChild(script)
}

const applyPageMeta = (meta: RouteMeta, siteUrl: string = site.url) => {
  const url = `${siteUrl}${meta.path}`
  const image = absoluteUrl(siteUrl, meta.image ?? DEFAULT_OG_IMAGE)
  document.title = meta.title
  setAttr('meta[name="description"]', "content", meta.description)
  setAttr('link[rel="canonical"]', "href", url)
  setAttr('meta[property="og:title"]', "content", meta.title)
  setAttr('meta[property="og:description"]', "content", meta.description)
  setAttr('meta[property="og:url"]', "content", url)
  setAttr('meta[name="twitter:title"]', "content", meta.title)
  setAttr('meta[name="twitter:description"]', "content", meta.description)
  setAttr('meta[property="og:image"]', "content", image)
  setAttr('meta[name="twitter:image"]', "content", image)
  setOptionalProperty("og:image:alt", meta.image ? (meta.imageAlt ?? meta.title) : DEFAULT_OG_IMAGE_ALT)
  // The default card is 1200x630; other images have other sizes, so the tags are dropped for them.
  setOptionalProperty("og:image:width", meta.image ? null : String(DEFAULT_OG_IMAGE_SIZE.width))
  setOptionalProperty("og:image:height", meta.image ? null : String(DEFAULT_OG_IMAGE_SIZE.height))
  setJsonLd(routeJsonLd(meta, siteUrl))
}

/** `input` is a path listed in pages.json, a ready-made RouteMeta, or null (do nothing). */
export function usePageMeta(input: string | RouteMeta | null) {
  const meta = typeof input === "string" ? findRouteMeta(input, pages, []) : input
  const key = meta ? JSON.stringify(meta) : ""
  useEffect(() => {
    if (meta) applyPageMeta(meta)
    // `key` stands for the whole `meta` value, which is a new object on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
