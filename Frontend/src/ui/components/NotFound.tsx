import type React from "react"
import { notFoundMeta } from "../../content/meta"
import { usePageMeta } from "../hooks/usePageMeta"

// Shown for every path the app has no page for, including an unknown /projects/<slug>.
// The static dist/404.html is this same app, so the title is set here for both.
const NotFound: React.FC = () => {
  usePageMeta(notFoundMeta)
  return (
    <main id="main-content" className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white gap-4">
      <h1 className="text-5xl font-bold">404</h1>
      <p className="text-gray-400">That page doesn't exist.</p>
      <a href="/" className="bg-indigo-500 hover:bg-indigo-600 px-5 py-2 rounded-full">Back home</a>
    </main>
  )
}

export default NotFound
