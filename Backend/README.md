# Portfolio backend

> **Retired.** The site no longer uses this API: its content is JSON files in `Frontend/src/content/`
> (see [../docs/architecture.md](../docs/architecture.md)). This folder is kept for reference only and is
> not built, tested or deployed by CI. Its old documentation (API reference, setup, deployment runbook,
> decisions) was removed from `docs/`; it is in the git history.

Express 5 + Prisma API.

```bash
cp .env.example .env && npm install && npx prisma migrate dev && npm run dev
npm test
```
