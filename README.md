# f26-GroupOrange
Team Orange Fall 2026 Patient Path

# Members

- Kaitlyn Molaison - kmola002@odu.edu KaitlynMolaison
- Stephen Garrison - sgarr006@odu.edu garrie42
- Emily Nowak - enowa001@odu.edu emxily
- James Woodson - jwood116@odu.edu Therealbookey
- Darnell Barnes - dbarn032@odu.edu dbarnes4
- Grace Wright - gwrig007@odu.edu gwrig007
- Christopher DeHaven - cdeha003@odu.edu labrador862
- Mia Lai - Mlai004@odu.edu MiaLai03
- Jacqueline Simmons - jsimm046@odu.edu jsimm046

---

# Running PatientPath locally

Everyone runs their own copy of the whole app: database, backend, and frontend. Nothing here connects to a teammate's computer. Your data is yours, and you can wipe it anytime.

```
React app (localhost:5173)  →  Express API (localhost:3000)  →  PostgreSQL (Docker)
```

The React app never talks to the database directly. It sends requests to the backend, and the backend is the only thing that reads or writes data.

On Windows, run all commands in **Git Bash** (in VS Code: Terminal → New Terminal → pick Git Bash from the dropdown next to **+**).

---

## 1. Install these once

| Tool | Version | Check with |
|---|---|---|
| [Node.js](https://nodejs.org) | **22.18 or newer** (the current LTS is fine) | `node -v` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | any recent | `docker --version` |
| [Git](https://git-scm.com) | any recent | `git --version` |

Docker Desktop must be **open and running** whenever you work on the app.

---

## 2. One-time setup

**Get the code** (skip if you already have it):

```bash
git clone https://github.com/garrie42/f26-GroupOrange.git
cd f26-GroupOrange
```

**Backend:**

```bash
cd backend
npm install
cp .env.example .env
docker compose up -d
npx prisma migrate deploy
npx prisma generate
npm run seed
cd ..
```

What those do:
- `cp .env.example .env` creates your local settings file. The defaults already work. Never commit `.env`.
- `docker compose up -d` starts your personal PostgreSQL database in the background.
- `npx prisma migrate deploy` creates all the tables.
- `npx prisma generate` builds the database client the backend code uses.
- `npm run seed` adds the roles, permissions, and test accounts (see below).

**Frontend:**

```bash
cd frontend
npm install
cd ..
```

---

## 3. Start the app (every time)

You need **two terminals**. In VS Code, click **+** in the terminal panel to open a second one.

**Terminal 1: backend**

```bash
cd backend
docker compose up -d
npm start
```

Wait for `PatientPath backend running on port 3000`.

**Terminal 2: frontend**

```bash
cd frontend
npm run dev
```

Open **http://localhost:5173/f26-GroupOrange/frontend/**. The path after the port is required, because the app is configured to also work on GitHub Pages.

To stop, press **Ctrl+C** in each terminal. The database keeps running in Docker; stop it with `docker compose down` from `backend` if you want to.

**Quick check that the backend works:** open http://localhost:3000/api/health. You should see `"PatientPath backend is running"`.

---

## 4. Test accounts

`npm run seed` creates one account per role. The password for all of them is **`DevPassword123!`**

| Role | Email |
|---|---|
| Provider (PCP / Specialist) | `test.provider@patientpath.dev` |
| Admin Staff | `test.adminstaff@patientpath.dev` |
| Patient | `test.patient@patientpath.dev` |
| System Admin | `test.sysadmin@patientpath.dev` |

These are fake development accounts. Never put real patient information in the app.

### Temporary: acting as a user without logging in

Real login sessions aren't finished yet. Until they are, protected routes identify you with a header instead:

```
x-dev-user: test.provider@patientpath.dev
```

Examples:

```bash
# Who am I? Shows your role and permissions.
curl -H "x-dev-user: test.patient@patientpath.dev" http://localhost:3000/api/me
```

```js
// From React
fetch("/api/upload", {
  method: "POST",
  headers: { "x-dev-user": "test.provider@patientpath.dev" }, // TEMPORARY
  body: formData
});
```

This only works when `backend/.env` contains `DEV_AUTH_ENABLED=true` (included in `.env.example`), and it's always disabled in production. It will be removed once real login is done.

Responses you'll see from protected routes:
- **401**: no header, or an unknown email (the backend doesn't know who you are)
- **403**: the backend knows who you are, but that role isn't allowed

To confirm permissions work for every role, run `npm run check:rbac` in `backend` while the backend is running. Expect all PASS.

---

## 5. After pulling new changes

When teammates merge work into `main`, run this to catch up:

```bash
git pull

cd backend
npm install
npx prisma migrate deploy
npx prisma generate
npm run seed
cd ..

cd frontend
npm install
cd ..
```

Then restart the backend and frontend. Every command is safe to run even if nothing changed.

Changing the schema yourself? Edit `backend/prisma/schema.prisma`, then run `npx prisma migrate dev --name describe_your_change` and commit the new folder in `prisma/migrations/`.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Cannot connect to the Docker daemon` or `P1001: Can't reach database server` | Open Docker Desktop, wait until it's running, then `docker compose up -d` |
| `password authentication failed for user "patientpath"` | Another PostgreSQL installed on your computer is using port 5432. Stop its Windows service (`postgresql-x64-...` in Services), or change `docker-compose.yml` to `"5433:5432"` and `.env` to `localhost:5433` |
| `DATABASE_URL is not set` | `backend/.env` is missing. Run `cp .env.example .env` inside `backend` |
| `The table public.users does not exist` | `npx prisma migrate deploy` |
| `Cannot find module ... generated/prisma/client.ts` | `npx prisma generate` |
| `ERR_UNKNOWN_FILE_EXTENSION ".ts"` | Node is too old. Install 22.18 or newer |
| `EADDRINUSE: address already in use :::3000` | The backend is already running in another terminal. Close it, or press Ctrl+C there |
| Every protected request returns 401 | Add `DEV_AUTH_ENABLED=true` to `backend/.env`, restart the backend, and send the `x-dev-user` header |
| React page is blank at `localhost:5173` | Use the full URL: `localhost:5173/f26-GroupOrange/frontend/` |
| Random `EPERM` errors during `npm install` | OneDrive is syncing `node_modules`. Pause OneDrive sync, or keep the repo in a folder OneDrive doesn't sync |
| Yellow `MODULE_TYPELESS_PACKAGE_JSON` warning | Harmless. Don't add `"type": "module"` to `package.json`, since that breaks the backend |
| Want a fresh database | `docker compose down -v`, then `docker compose up -d`, `npx prisma migrate deploy`, `npm run seed` |