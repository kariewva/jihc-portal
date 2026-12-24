# JIHC Portal: backend

Node.js 22.18+, Fastify, PostgreSQL. The rules of the college live in [`frontend/src/core`](../frontend/src/core)
and are shared with the browser demo, so the backend needs the whole repository, not this folder alone.

## Run on your computer

```bash
cd frontend && npm install
cd ../backend && npm install
cp .env.example .env     # set DEMO_ACCESS=true to sign in by role without a password
npm run seed             # fictional people; password demo1234
npm run dev              # http://localhost:8000/api/v1
```

Nothing else to install: with an empty `DATABASE_URL` the database is kept in `./data`.
Then start the frontend with `VITE_USE_MOCKS=false`.

| Command | What it does |
| --- | --- |
| `npm run dev` / `npm start` | server with restart on changes / plain server |
| `npm run seed` | fills an **empty** database with fictional data |
| `npm run password` | first administrator, or a new password for a person |
| `npm test` | rules and requests on a temporary PostgreSQL |
| `npm run check` | types |

## On a server

Set `DATABASE_URL`, `DATA_KEY` (32 bytes, see `.env.example`), `CORS_ORIGIN` and leave `DEMO_ACCESS=false`.
Keep a copy of `DATA_KEY` apart from the database: without it the IIN, addresses, phones and care records cannot be read.
Put HTTPS in front of it: the server itself speaks plain HTTP.

## How it is protected

- the role and the rights are read from the database on every request, never from the request;
- a parent sees only their children, a curator only their group, a tutor only their dormitory;
- IIN, addresses, phones, attachments and care records are encrypted in the database;
- the audit log can only grow: the database refuses to change or delete it;
- every request is one transaction, so two people cannot take the same payment or room.

## Not there yet

- letters: a forgotten password is changed by the administrator with `npm run password`;
- pictures for JIHC Life posts: a post links to Instagram;
- a screen for college events: they are read from the `events` table.
