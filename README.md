# VESPER ONE

A single-page product site for a precision aerial imaging platform. A fixed,
full-viewport WebGL canvas renders an exploded-view drone; the DOM sections
scroll over it and drive the camera through one continuous take, so the whole
page reads as a single shot rather than a stack of scenes.

Built with Next.js 16 (App Router), React 19, React Three Fiber, three.js and
Tailwind CSS 4.

## Run locally

Requires **Node 20.9+** and npm.

```bash
# 1. install dependencies
npm install

# 2. start the dev server (http://localhost:3000)
npm run dev
```

That's it — no environment variables are needed to run the site. The model at
`public/models/drone.glb` is already in the repo.

### Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies from `package-lock.json` |
| `npm run dev` | Dev server with hot reload on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build (run `build` first) |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run lint` | Lint with ESLint |

Production preview:

```bash
npm run build
npm start
```

## Project layout

```
src/app/            routes, root layout, global CSS, API route
src/components/     sections, site chrome, three/ scene, ui primitives
src/lib/model/      GLB loading and preparation
src/lib/scene/      camera rig, pose journey, framing solver, pointer
src/lib/scroll/     scroll store and progress provider
public/models/      drone.glb - the model the site loads
```

## Deploying to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, **Add New → Project** and import that repository.
3. Framework preset: **Next.js**. Build command and output are detected
   automatically; leave them as-is. No environment variables are required.
4. Deploy.

### Before you go live

- **The enquiry API writes to disk.** `src/app/api/enquiry/route.ts` appends
  submissions to `.data/enquiries.jsonl` under the working directory. Vercel's
  filesystem is read-only, so that write fails there and the form returns 500.
  Either set `ENQUIRY_WEBHOOK_URL` (see `.env.example`) and route submissions to
  a real destination, or replace `persist()` with your CRM or mail provider call
  before launch.
- **Canonical URL.** `siteUrl` in `src/app/layout.tsx` is hardcoded to
  `https://vesper.aero`. Change it to your real domain so canonical and
  Open Graph tags resolve correctly.
- **Model pipeline.** The `optimize:model` script and its source GLB are not
  part of this folder - `public/models/drone.glb` is the already-optimised
  output and is what ships. Re-optimisation happens in the design workspace.

