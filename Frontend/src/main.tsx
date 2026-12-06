import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { BrowserRouter } from "react-router-dom";

import './index.css'
import App from './App.tsx'

// The dev server: a content file changed (vite.config.ts, contentReload). The site's pages load again
// to show it; the admin's do not.
if (import.meta.hot) {
  import.meta.hot.on('portfolio:content-changed', () => {
    if (!location.pathname.startsWith('/admin')) location.reload()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
