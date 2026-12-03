import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import projectsJson from '../content/projects.json'

// App loads the project pages on demand (React.lazy). Once one has been rendered and its module
// has arrived, later renders are synchronous, so tests can keep using getBy* right after render.
export async function loadProjectPages(): Promise<void> {
  const { unmount } = render(
    <MemoryRouter initialEntries={[`/projects/${projectsJson[0]!.slug}`]}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
  unmount()
}
