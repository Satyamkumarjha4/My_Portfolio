# Portfolio frontend

The whole site: React 19 + TypeScript + Vite + Tailwind 4, with its content in `src/content/*.json`.
See [../README.md](../README.md) for how to edit content and [../docs/](../docs/README.md) for the rest.

```bash
npm install && npm run dev            # site at /, local admin at /admin
npm run lint && npm test && npm run build
npm run preview:prod                  # production build, served like Vercel
npm run readmes                       # refresh the cached project READMEs
npm run photos                        # public/photos/src/*.jpg|png -> WebP, metadata stripped (see ../README.md)
```
