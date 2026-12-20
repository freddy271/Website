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

## Auto-fill leads (optional, free)

In **Leads → Add lead** you can paste a business's website or Google Maps / Yelp / Facebook link, or upload, drag in or paste (`Ctrl + V`) a screenshot, and the form fills itself in. You always review before saving, and it only fills empty fields.

It uses Google's Gemini AI, which has a free tier.

1. Go to <https://aistudio.google.com/apikey> and sign in with a Google account.
2. Click **Create API key** and copy it.
3. In PowerShell, in the project folder, add it to `.env.local` (replace the value first):

```powershell
Add-Content -Encoding utf8 .env.local "GEMINI_API_KEY=paste-your-key-here"
```

4. Stop the app (`Ctrl + C`) and start it again with `npm run dev`.
5. Check **Settings → Integrations**: "AI lead auto-fill" should say **Connected (Google Gemini)**.

Good to know:

- **Free limits:** the free tier allows a limited number of requests per minute and per day (shown at <https://aistudio.google.com/rate-limit>). The default model, `gemini-3.5-flash-lite`, has the highest free daily limit. If you hit the limit, the app tells you; the daily limit resets at midnight Pacific time.
- **Privacy:** on the free tier Google may use what you send to improve its products. Only send public business info (which is what this is for).
- **Links vs screenshots:** some sites (Google Maps, Facebook, Instagram) block automated visits or need JavaScript, so a link may not work. Take a screenshot (`Win + Shift + S`) and paste it instead.
- **Prefer Claude?** Put `ANTHROPIC_API_KEY=...` in `.env.local` instead (paid per use, from <https://platform.claude.com>). Gemini is used if both are set.
- **Online (Vercel):** add `GEMINI_API_KEY` under **Project → Settings → Environment Variables**, then redeploy.

## Lead finder and website audits

**Lead Finder** (sidebar) searches Google Maps for a business type in a town, for example "plumbers" in "Dallas, TX". It shows every business with its phone, Google rating and website, flags the ones with **no website**, only a **social page** or a **free builder site**, and lets you tick the ones you want and click **Add as leads**. Businesses already in your leads are marked and can't be added twice.

**Website audits** score a lead's current site for mobile speed, mobile-friendliness, SEO and basics (HTTPS, tap-to-call, contact form, old copyright year, outdated code), mark it **Good**, **Needs work** or **Outdated**, and write plain-language talking points for your sales call. Run one from a lead's page (**Website audit → Run audit**), from the **…** menu on the Leads list, or for many sites at once in Lead Finder. The Leads list can then be filtered by **Any website → Outdated site / No real website**.

### What needs a key

| Feature | Without a key | With `GOOGLE_API_KEY` |
|---|---|---|
| Website audits | Works. The basic checks always run; speed/SEO scores use Google's shared keyless allowance, which is often used up | Reliable speed/SEO scores (free, about 25,000 audits a day) |
| Lead Finder | Not available (shows "Needs credentials") | Works. Google's free allowance covered about 1,000 searches a month (up to 20 businesses each) when this was built |

### Set up the Google API key (one time, about 10 minutes)

Google asks for a billing account (a card) before Places searches work, even inside the free allowance. The app stops at your own monthly limit (default 1,000, change it in **Settings → Integrations**) so you don't go past the free allowance by accident. Prices and free allowances can change, so check <https://developers.google.com/maps/billing-and-pricing/pricing>.

1. Go to <https://console.cloud.google.com> and sign in with your Google account.
2. Top bar → project picker → **New project** → name it `AgencyOS` → **Create**. Make sure the new project is selected in the top bar.
3. Left menu → **Billing** → link or create a billing account (needed for Places).
4. Left menu → **APIs & Services → Library**. Search **Places API (New)** → **Enable**. Go back, search **PageSpeed Insights API** → **Enable**.
5. Left menu → **APIs & Services → Credentials** → **Create credentials → API key**. Copy the key.
6. Click the new key to edit it. Under **API restrictions** choose **Restrict key**, tick **Places API (New)** and **PageSpeed Insights API**, then **Save**. (Leave "Application restrictions" as **None**; the key is only used by the app's server, never in the browser.)
7. Optional safety net: **APIs & Services → Places API (New) → Quotas & System Limits**, find the per-day limit for Text Search requests, click the pencil, and set it to `33` (about 1,000 a month). Google renames these screens now and then, so the wording may differ slightly.
8. In PowerShell, in the project folder, add the key to `.env.local` (replace the value first):

```powershell
cd $HOME\Documents\AgencyOS
Add-Content -Encoding utf8 .env.local "GOOGLE_API_KEY=paste-your-key-here"
```

9. Stop the app (`Ctrl + C`) and start it again with `npm run dev`.
10. Check **Settings → Integrations**: "Lead finder" should say **Connected**, and "Website audits" **Connected (your key)**.

Good to know:

- **Each search costs one request**, and so does each **Load 20 more** (up to 60 results per search). The counter on the Lead Finder page shows how many you've used this month.
- **"Site didn't load"** means the app couldn't open the site. Open it yourself before you pitch: some sites only block automated checks.
- **Audits take 20 to 60 seconds** each because Google loads the site on a simulated phone.
- **Online (Vercel):** add `GOOGLE_API_KEY` under **Project → Settings → Environment Variables**, then redeploy.
- Separate keys are also supported: `GOOGLE_PLACES_API_KEY` and `PAGESPEED_API_KEY`.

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

### Integrations

AI lead auto-fill works once you add a Gemini key (see "Auto-fill leads" above). Lead Finder needs a Google API key, and website audits work better with one (see "Lead finder and website audits"). Gmail, Google Calendar and Stripe need credentials from those services. **Settings → Integrations** explains what each needs. Nothing in the app pretends they work. The data model already has the fields they will use (e.g. Gmail message/thread IDs on emails, `stripe` as a payment method).

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for local use at http://localhost:3000 |
| `npm run build` | Check that everything compiles (same as the online host does) |
| `npm run lint` | Check the code for common mistakes |
| `npm run typecheck` | Check TypeScript types |
