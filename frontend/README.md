# ClassSwap Frontend

React + JavaScript + Tailwind CSS frontend scaffold for ClassSwap.

## Requirements
- Node.js 20 or later (recommended)
- npm

## Setup
```bash
npm install
cp .env.example .env
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp` if needed.

## Available scripts
- `npm run dev` — start the development server.
- `npm run build` — create a production build.
- `npm run preview` — preview the production build.
- `npm run lint` — run ESLint.

## Structure
- `src/components` — reusable UI components.
- `src/layouts` — shared role-based application layouts.
- `src/pages` — route-level screens grouped by role.
- `src/services` — backend API client and endpoint modules.
- `src/context` — shared authentication and application context.
- `src/hooks` — reusable React hooks.
- `src/utils` — formatting and validation helpers.

## Important security note
Client-side route guards and hidden navigation are for user experience only. The FastAPI backend must enforce authentication, role permissions, and department-level access on every protected endpoint. Do not place secrets in `VITE_*` variables; they are exposed to the browser.

This is a starter structure. API paths, authentication strategy, and actual page behaviour must be aligned with the backend contract before integration.
