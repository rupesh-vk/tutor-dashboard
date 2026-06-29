# 📚 Tutor Dashboard

A private, full-stack dashboard to manage tutoring sessions, track student progress, and plan upcoming lessons — built and deployed as a production web app.

🔗 **Live:** [your-vercel-url.vercel.app](https://your-vercel-url.vercel.app)

---

## Features

- **Student profiles** — track subject, level, goals, contact, and hourly rate
- **Session logging** — record notes, topics covered, mood/engagement, and homework set
- **Assignment tracker** — due dates, priority levels, and one-click completion
- **Next session planner** — plan topics, materials, and reminders before each session
- **Auto homework** — homework entered in a session automatically creates an assignment
- **Password protected** — private login so only you can access your data
- **Fully persistent** — all data stored in PostgreSQL via Supabase, not the browser

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React (Next.js) |
| Backend | Next.js API Routes |
| Database | Supabase (PostgreSQL) |
| Hosting | Vercel |
| Auth | Middleware + HTTP-only cookies |

---

## Running locally

**1. Clone the repo**
```bash
git clone https://github.com/YOUR_USERNAME/tutor-dashboard.git
cd tutor-dashboard
```

**2. Install dependencies**
```bash
npm install
```

**3. Set up environment variables**
```bash
cp .env.example .env.local
```

Fill in `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
DASHBOARD_PASSWORD=your-chosen-password
```

**4. Set up the database**

Run the SQL in `supabase-schema.sql` in your Supabase SQL Editor.

**5. Start the dev server**
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Deployment

Hosted on Vercel with automatic deployments on every push to `main`.

To deploy your own copy:
1. Fork this repo
2. Create a Supabase project and run `supabase-schema.sql`
3. Import the repo into Vercel
4. Add the three environment variables in Vercel settings
5. Deploy

---

## Project structure

```
tutor-dashboard/
├── pages/
│   ├── index.js          # Main dashboard UI
│   ├── login.js          # Login page
│   └── api/
│       ├── auth.js       # Login endpoint
│       ├── students/     # Student CRUD
│       ├── sessions.js   # Session CRUD
│       ├── assignments.js # Assignment CRUD
│       └── plans.js      # Session plan upsert
├── lib/
│   └── supabase.js       # Supabase client
├── styles/
│   └── globals.css       # Global styles
├── middleware.js          # Route protection
└── supabase-schema.sql   # Database schema
```

---

*Built to solve a real personal problem — keeping track of 6 students across subjects, sessions, and homework without losing context between lessons.*
