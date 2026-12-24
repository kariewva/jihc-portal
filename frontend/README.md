# JIHC Portal — Frontend

Unified digital platform of Jambyl Innovation High College: schedule, grades,
attendance, announcements, payments, dormitory, requests and certificates, admission,
library, timetable changes and reports, for 15 roles from student and parent to director.

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Motion,
Lucide, Recharts, React Hook Form + Zod.

## Run

Requires Node.js 20+.

```bash
cd frontend
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npm run dev               # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | dev server with HMR |
| `npm run build` | type check + production build into `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run lint` | oxlint |
| `npx vitest run` | tests |

## Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | backend base URL |
| `VITE_USE_MOCKS` | `true` | `true` = demo data in the browser, `false` = real backend |

## Demo access

On `/login`, pick any of the 15 roles under *Demo Access*.
Demo sessions use fictional test data only; real permissions are decided by the backend.
For presentations, demo sessions pretend it is 10:35 today so the current lesson
is highlighted (toggle in *Settings*).

Mock email login also works: `azkhar.saparova@demo.jihc.kz` (student), `erlan.zhumabekov@demo.jihc.kz` (teacher),
`dinara.abdieva@demo.jihc.kz` (admin) with the password `demo1234`.

Balazhan and SmartNation have no open API, so the portal sends nothing there and never asks for
their passwords. The curator gets a ready package of a student's data and copies it by hand.

## Structure

```
src/
  components/   ui kit (Button, Card, Modal, Tabs…), shared, navigation
  features/     domain blocks: auth, landing, dashboard, schedule, work (college services)…
  core/         rules of the college: one table of operations for the demo and the backend
  pages/        route screens (student/, teacher/, admin/, work/)
  services/     API layer: one http + one mock implementation per domain
  mocks/        fictional demo data (used only by services)
  locales/      ru / kz / en
  styles/       design tokens and base styles
  types/        API contracts shared with the backend
```

The UI calls only `services/*`. Switching `VITE_USE_MOCKS` swaps the implementation
without touching components. The rules in `core/` are written once: the demo runs them in the browser
over a store in the tab, [`backend/`](../backend) runs the same code over PostgreSQL. Every operation
and its address is listed in [`core/routes.ts`](src/core/routes.ts); shapes of the older sections are
described in [API_REQUIREMENTS.md](API_REQUIREMENTS.md).
