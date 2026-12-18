# VyaparAI PRO frontend

The frontend is a React, TypeScript, and Vite application.

## Local development

Install dependencies and start the dev server:

```powershell
npm ci
npm run dev
```

During local development, Vite proxies `/api` requests to `http://localhost:5000`.

## Vercel deployment

Connect this repository to Vercel with the repository root as the project root:

- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL` set to the Render API origin, with no trailing slash

For example, `VITE_API_BASE_URL=https://your-api.onrender.com`. The `vercel.json` rewrite supports client-side routes such as `/app/operations`.

Never put database credentials or private API keys in `VITE_*` variables; Vite exposes them to browser code.
