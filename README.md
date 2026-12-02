# f26-GroupOrange

Team Orange Fall 2026 PatientPath

Scoped access endpoints, local demo instructions, and AWS deployment details:
[Grant and revoke record access](docs/scoped-access.md).

## Members

- Kaitlyn Molaison — kmola002@odu.edu — KaitlynMolaison
- Stephen Garrison — sgarr006@odu.edu — garrie42
- Emily Nowak — enowa001@odu.edu — emxily
- James Woodson — jwood116@odu.edu — Therealbookey
- Darnell Barnes — dbarn032@odu.edu — dbarnes4
- Grace Wright — gwrig007@odu.edu — gwrig007
- Christopher DeHaven — cdeha003@odu.edu — labrador862 
- Mia Lai — mlai004@odu.edu — MiaLai03
- Jacqueline Simmons — jsimm046@odu.edu — jsimm046

---

## Running PatientPath locally

Everyone runs a separate local copy of the application and database. Nothing connects to a teammate's computer. Do not enter real patient information into the development application.

```text
React app (localhost:5173) → Express API (localhost:3000) → PostgreSQL (Docker)
```

The React app sends requests to the backend. Only the backend reads from or writes to PostgreSQL.

The included PowerShell scripts automate installing the required programs, setting up the project, starting and stopping the application, and pulling updates.

Run the commands below in **Windows PowerShell** from the main `f26-GroupOrange` folder.

Normally, run a script by typing `.\` followed by its filename—for example, `.\start.ps1`. If PowerShell reports that script execution is disabled, use the longer bypass command in [Troubleshooting](#troubleshooting).

## Included scripts

| Script | Purpose | When to use it |
|---|---|---|
| `install-tools.ps1` | Installs Node.js, Docker Desktop, and Git if they are missing | Once per computer |
| `setup.ps1` | Installs project packages, creates `.env`, prepares the database, and seeds test data | Once after cloning |
| `start.ps1` | Starts Docker, PostgreSQL, the backend, and the frontend, then opens the application | Every time you work on the app |
| `stop.ps1` | Stops the frontend, backend, and PostgreSQL container | When you finish working |
| `update.ps1` | Pulls team changes and updates packages, migrations, Prisma, and seed data | After changes are merged into `main` |

---

## 1. Get the code

If Git is already installed:

```powershell
git clone https://github.com/garrie42/f26-GroupOrange.git
Set-Location f26-GroupOrange
```

If Git is not installed, download the repository from GitHub using **Code → Download ZIP**, extract it, and open PowerShell in the extracted `f26-GroupOrange` folder. The installation script will install Git for future use.

---

## 2. Install the required programs

Open PowerShell as Administrator in the project folder and run:

```powershell
.\install-tools.ps1
```

The script checks for:

| Tool | Required version |
|---|---|
| Node.js | 22.18 or newer |
| Docker Desktop | Any recent version |
| Git | Any recent version |

Programs that are already installed are skipped. If anything is installed or updated, restart the computer before continuing.

You can check the installations with:

```powershell
node -v
docker --version
git --version
```

---

## 3. Perform the one-time project setup

From the main `f26-GroupOrange` folder, run:

```powershell
.\setup.ps1
```

The setup script automatically:

- Opens Docker Desktop and waits for it to be ready.
- Installs the backend packages.
- Copies `backend/.env.example` to `backend/.env` when `.env` does not exist.
- Starts the local PostgreSQL database.
- Applies the Prisma migrations.
- Generates the Prisma database client.
- Adds roles, permissions, and test accounts.
- Installs the frontend packages.

Never commit `backend/.env`.

After setup completes successfully, the script records that setup is complete. Running `setup.ps1` again will skip the work when the project is already configured correctly.

---

## 4. Start PatientPath

From the main `f26-GroupOrange` folder, run:

```powershell
.\start.ps1
```

The script automatically:

1. Opens Docker Desktop if necessary and waits for it to be ready.
2. Starts the PostgreSQL container.
3. Opens a backend PowerShell window.
4. Opens a frontend PowerShell window.
5. Opens PatientPath in the default browser.

The application URL is:

<http://localhost:5173/f26-GroupOrange/frontend/>

The path after port `5173` is required because the frontend is also configured for GitHub Pages.

Wait for the backend window to display:

```text
PatientPath backend running on port 3000
```

To verify the backend, open:

<http://localhost:3000/api/health>

You should see `"PatientPath backend is running"`.

---

## 5. Stop PatientPath

From the main `f26-GroupOrange` folder, run:

```powershell
.\stop.ps1
```

This stops the frontend, backend, and PostgreSQL container. The database data is preserved for the next time the application starts.

If the terminal is currently inside `backend`, return to the project folder first:

```powershell
Set-Location ..
.\stop.ps1
```

You can also run the parent-folder script directly from `backend`:

```powershell
..\stop.ps1
```

---

## 6. Pull and prepare team changes

After teammates merge changes into `main`, stop PatientPath and run:

```powershell
.\stop.ps1
.\update.ps1
```

The update script automatically:

- Runs `git pull`.
- Installs new or changed backend packages.
- Starts the database when necessary.
- Applies new Prisma migrations.
- Regenerates the Prisma database client.
- Refreshes the seed data.
- Installs new or changed frontend packages.

If Git reports `Already up to date.`, nothing is wrong. Start the application after the update finishes:

```powershell
.\start.ps1
```

---

## 7. Test accounts

The setup and update scripts create one development account per role. The password for every account is **`DevPassword123!`**.

| Role | Email |
|---|---|
| Provider (PCP / Specialist) | `test.provider@patientpath.dev` |
| Admin Staff | `test.adminstaff@patientpath.dev` |
| Patient | `test.patient@patientpath.dev` |
| System Admin | `test.sysadmin@patientpath.dev` |

These are fake development accounts. Never put real patient information in the app.

### Temporary development authentication

Real login sessions are not finished yet. Until they are complete, protected routes identify the current user through this request header:

```text
x-dev-user: test.provider@patientpath.dev
```

Example API request:

```powershell
curl.exe -H "x-dev-user: test.patient@patientpath.dev" http://localhost:3000/api/me
```

Example React request:

```js
fetch("/api/upload", {
  method: "POST",
  headers: {
    "x-dev-user": "test.provider@patientpath.dev" // TEMPORARY
  },
  body: formData
});
```

This only works when `backend/.env` contains `DEV_AUTH_ENABLED=true`, which is included in `.env.example`. It is always disabled in production and will be removed when real login is complete.

Protected routes can return:

- **401:** The header is missing or contains an unknown email.
- **403:** The backend recognizes the user, but that role does not have permission.

To check permissions for every role, keep the backend running and use a separate PowerShell window:

```powershell
Set-Location backend
npm run check:rbac
Set-Location ..
```

Every check should display `PASS`.

---

## 8. Changing the database schema

Edit `backend/prisma/schema.prisma`, then run the following from the `backend` folder:

```powershell
Set-Location backend
npx prisma migrate dev --name describe_your_change
Set-Location ..
```

Replace `describe_your_change` with a short description such as `add_appointment_status`. Commit the new folder created in `backend/prisma/migrations/`.

For the lab submission's database index check and scheduler explanation, see [Database support and referral automation: lab submission notes](docs/database-and-automation-lab.md).

---

## Uploading patient records

PatientPath checks whether the patient name in an uploaded document matches
the patient associated with the selected referral.

### Supported files

- PDFs containing selectable text.
- Scanned PDFs.
- JPEG and PNG images.
- Maximum file size: 10 MB.
- Maximum PDF length: 20 pages.

---

## Developer Quick Reference

Common commands used while developing PatientPath:

| Task | Command |
|---|---|
| Start the application | `.\start.ps1` |
| Stop the application | `.\stop.ps1` |
| Pull and prepare team updates | `.\update.ps1` |
| Check backend health | `http://localhost:3000/api/health` |
| Check role permissions | `npm run check:rbac` |
| Generate Prisma client | `npx prisma generate` |
| View database migrations | `npx prisma migrate status` |
| Creates an isolated test database, runs backend tests, and cleans up before pushing backend changes | `test.ps1` 

### Before starting development

1. Pull the latest changes from the team.
2. Run `.\update.ps1` if changes were merged.
3. Start the application with `.\start.ps1`.
4. Verify that the backend is running before testing frontend features.

### Before committing changes

- Make sure PatientPath still starts successfully.
- Test the feature or change locally.
- Do not commit `backend/.env`.
- Check that no real patient information was added to test data.
- Write a clear commit message describing the change.

  ---

## Troubleshooting

| Problem | Fix |
|---|---|
| PowerShell says scripts are disabled | Run the script with `powershell -ExecutionPolicy Bypass -File .\script-name.ps1`. |
| `start.ps1` or `stop.ps1` is not recognized | Make sure PowerShell is in the main `f26-GroupOrange` folder. Run `Set-Location ..` if you are inside `backend` or `frontend`. |
| `Cannot connect to the Docker daemon` or `P1001: Can't reach database server` | Open Docker Desktop and wait until it finishes starting, then run `start.ps1` again. |
| `password authentication failed for user "patientpath"` | Another PostgreSQL installation may be using port 5432. Stop its Windows service, or change the Compose port to `"5433:5432"` and use `localhost:5433` in `backend/.env`. |
| `DATABASE_URL is not set` | `backend/.env` is missing. Run `setup.ps1` again. |
| `The table public.users does not exist` | Run `update.ps1` to apply all migrations and seed data. |
| `Cannot find module ... generated/prisma/client.ts` | Run `update.ps1` to regenerate the Prisma client. |
| `ERR_UNKNOWN_FILE_EXTENSION ".ts"` | Node.js is too old. Run `install-tools.ps1`, then restart the computer. |
| `EADDRINUSE: address already in use :::3000` | PatientPath may already be running. Run `stop.ps1`, then run `start.ps1`. |
| Every protected request returns 401 | Confirm that `DEV_AUTH_ENABLED=true` is in `backend/.env`, restart PatientPath, and include the `x-dev-user` header. |
| React is blank at `localhost:5173` | Use the complete URL: <http://localhost:5173/f26-GroupOrange/frontend/>. |
| Random `EPERM` errors appear during `npm install` | Pause OneDrive synchronization or keep the repository in a folder that OneDrive does not synchronize. |
| A yellow `MODULE_TYPELESS_PACKAGE_JSON` warning appears | The warning is harmless. Do not add `"type": "module"` to `package.json`, because that breaks the backend. |

### Create a completely fresh database

This deletes all data in your local PatientPath database. It does not affect anyone else's database.

First stop PatientPath:

```powershell
.\stop.ps1
```

Then recreate the database:

```powershell
Set-Location backend
docker compose down -v
docker compose up -d
npx prisma migrate deploy
npx prisma generate
npm run seed
Set-Location ..
```

Start PatientPath again:

```powershell
.\start.ps1
```
