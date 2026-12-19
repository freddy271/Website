# AgencyOS

An all-in-one business system for a solo website agency: leads, sales pipeline, call logs, emails and templates, clients, projects, invoices with PDF, finances, tasks/follow-ups and analytics.

- **Frontend:** Next.js 16 (React 19, TypeScript, Tailwind CSS 4)
- **Database & login:** Supabase (PostgreSQL + Auth). Every row is owned by the signed-in user and protected by row-level security.
- **Charts:** Recharts · **Drag & drop:** dnd-kit · **PDF invoices:** @react-pdf/renderer

---

## Run it on Windows

### 1. Install the tools (one time)

1. Install **Node.js 22 LTS** from <https://nodejs.org> (use the Windows Installer `.msi`, keep the default options).
2. Install **Git** from <https://git-scm.com/download/win> (default options).
3. Open **PowerShell** (Start menu → type `PowerShell` → Enter) and check both work:

```powershell
node -v
git --version
```

You should see a version number for each (for example `v22.x.x`).

### 2. Download the project

```powershell
cd $HOME\Documents
git clone https://github.com/freddy271/Website.git AgencyOS
cd AgencyOS
npm install
```

`npm install` takes a minute or two the first time.

### 3. Connect it to your Supabase database

Create a file called `.env.local` in the project folder with your Supabase project URL and publishable key.
Find both in the Supabase dashboard: **Project Settings → API Keys** (publishable key) and **Project Settings → Data API** (project URL).

```powershell
@"
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxxxxxx
"@ | Set-Content -Encoding utf8 .env.local
```

(Replace the two values first. `.env.local` is ignored by Git, so it never gets uploaded.)

The database tables are created by the SQL files in `supabase/migrations/`. They are already applied to the project this app was built for. For a brand-new Supabase project, open **SQL Editor** in Supabase and run each file in order (oldest first).

### 4. Start the app

```powershell
npm run dev
```

Open <http://localhost:3000> and sign in with your Supabase account email and password.
The first time you sign in to an empty account, realistic sample data is loaded automatically so you can try everything. Remove it any time in **Settings → Data → Remove sample data** (your own records are kept).

To stop the app, press `Ctrl + C` in PowerShell.

### Updating later

```powershell
cd $HOME\Documents\AgencyOS
git pull
npm install
npm run dev
```

---

## Put it online (open it from any device)

The easiest host is **Vercel** (free for personal use):

1. Sign in at <https://vercel.com> with your GitHub account.
2. **Add New… → Project**, pick the `Website` repository, click **Import**.
3. Under **Environment Variables** add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (same values as `.env.local`).
4. Click **Deploy**. You get a URL like `https://website-xxxx.vercel.app`.
5. In Supabase, **Authentication → URL Configuration**, set **Site URL** to that Vercel URL (needed for password-reset emails).

## Security checklist

- In Supabase, **Authentication → Sign In / Providers → Email**, turn **off "Allow new users to sign up"** once your own account exists. Other people could otherwise create accounts. They would only ever see their own empty data, but there's no reason to allow it.
- Never put a Supabase **secret** / `service_role` key in this app. Only the publishable key belongs in `.env.local`.
- **Settings → Data → Download full backup** exports everything as JSON.

---

## How the app is organised

```
src/
  app/(app)/…          one folder per page (dashboard, leads, pipeline, calls, emails, clients,
                       projects, invoices, finances, tasks, analytics, settings)
  app/login/           sign-in page
  components/ui/       buttons, inputs, tables, modals, badges, stat cards
  components/…         feature components (forms, profile, invoice document/PDF, charts)
  lib/db.ts            loading and saving data (shared cache, so every page stays in sync)
  lib/metrics.ts       all financial and sales calculations
  lib/types.ts         TypeScript types that mirror the database
  lib/seed.ts          sample data
supabase/migrations/   database schema, security rules and triggers
```

### How the numbers are calculated

- **Revenue** = payments actually received (the `income` table). Recording an invoice payment adds a row there; manual income (e.g. auto-pay subscriptions) can be added on the Finances page.
- **Expenses** = recorded expenses. **Net profit** = revenue − expenses.
- **Outstanding** = unpaid balance of invoices that are sent, viewed, partially paid or overdue. Invoice totals, balances and status (Paid / Partially Paid / Overdue) are calculated by the database view `invoice_summaries`, so they are always consistent.
- **Recurring monthly revenue** = active monthly services + yearly services ÷ 12 (client profile → Services).
- A lead and a client are the same business record, so converting a lead keeps every call, email, task and note.

### Integrations (not connected yet)

Gmail, Google Calendar, Stripe and AI business research need credentials from those services. **Settings → Integrations** explains what each needs. Nothing in the app pretends they work. The data model already has the fields they will use (e.g. Gmail message/thread IDs on emails, `stripe` as a payment method).

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for local use at http://localhost:3000 |
| `npm run build` | Check that everything compiles (same as the online host does) |
| `npm run lint` | Check the code for common mistakes |
| `npm run typecheck` | Check TypeScript types |
