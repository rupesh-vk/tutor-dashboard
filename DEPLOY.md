# Tutor Dashboard — Deployment Guide
## Supabase + Vercel, no CLI needed

---

## Step 1 — Set up Supabase (5 min)

1. Go to https://supabase.com and sign in (free account is fine)
2. Click **New project** → give it a name (e.g. "tutor-dashboard") → set a password → Create
3. Wait ~1 min for it to provision
4. Go to **SQL Editor** (left sidebar) → **New query**
5. Paste the entire contents of `supabase-schema.sql` → click **Run**
6. You should see "Success. No rows returned"

**Get your keys:**
- Go to **Project Settings** → **API**
- Copy **Project URL** → this is your `NEXT_PUBLIC_SUPABASE_URL`
- Copy **anon / public** key → this is your `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Step 2 — Push to GitHub (3 min)

1. Go to https://github.com → click **+** → **New repository**
2. Name it `tutor-dashboard`, set to **Private**, click **Create repository**
3. On your Mac, open Terminal in this project folder and run:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/tutor-dashboard.git
git push -u origin main
```

---

## Step 3 — Deploy on Vercel (3 min)

1. Go to https://vercel.com → **Add New Project**
2. Click **Import** next to your `tutor-dashboard` repo
3. Framework will auto-detect as **Next.js** ✓
4. Click **Environment Variables** and add these two:
   - `NEXT_PUBLIC_SUPABASE_URL` → paste your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → paste your anon key
5. Click **Deploy**

Vercel will build and give you a URL like `tutor-dashboard-xxx.vercel.app`.
That's your live dashboard — open it in any browser, on any device.

---

## Every future edit

Just edit the code → `git add . && git commit -m "update" && git push`
Vercel auto-deploys within ~30 seconds.

---

## Local development (optional)

```bash
cp .env.example .env.local
# Fill in your Supabase values in .env.local
npm install
npm run dev
# Open http://localhost:3000
```

---

## Troubleshooting

**"Missing Supabase environment variables"** → Check env vars are set in Vercel and redeployed  
**Data not saving** → Check Supabase SQL editor → Table Editor to confirm tables exist  
**Delete not working** → Confirm `on delete cascade` is in schema (it is, if you ran the SQL)
