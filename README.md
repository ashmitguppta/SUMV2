# Sumoriya Organic — Website + Lead Backend

A single-page marketing website for **Sumoriya Organic Agro Gold India Pvt Ltd**
(indoor mushroom farming across Rajasthan) plus a tiny, dependency-free backend
that captures contact-form leads and shows them in an admin dashboard.

Tech stack: **vanilla HTML, CSS, JS** on the frontend, **plain Node.js** on the
backend (no Express, no npm packages, no build step).

---

## What's inside

```
sumoriya/
├── server.js          # zero-dependency Node server (static + leads API)
├── package.json       # start script, no dependencies
├── leads.json         # auto-created on first lead (the "database")
├── README.md
└── public/
    ├── index.html     # the marketing website (16 sections, fully self-contained)
    └── admin.html     # leads dashboard (stats, table, click-to-WhatsApp, CSV export)
```

---

## How the frontend and backend connect

1. A visitor fills the **"Free Consultation"** form on the website.
2. The browser sends the lead to the backend: `POST /api/leads` with JSON
   `{ name, phone, city, interest, message }`.
3. `server.js` validates it and appends it to **`leads.json`**.
4. You open **`/admin`**, which calls `GET /api/leads` and renders every lead
   with one-click **WhatsApp** and **Call** buttons, live stats, and CSV export.

**Graceful fallback:** if the site is hosted as plain static files (no Node
backend running), the form can't reach `/api/leads`, so it automatically opens
**WhatsApp** with the lead's details pre-filled instead. The site therefore works
both as a full-stack app *and* as a static-only deploy — you never lose a lead.

---

## Run it locally (full-stack, with lead capture)

You need [Node.js](https://nodejs.org) (v14 or newer). No `npm install` required.

```bash
cd sumoriya
node server.js
```

Then open:

- Website  → http://localhost:3000
- Admin    → http://localhost:3000/admin  (demo passcode: **2025**)

Submit the contact form on the website, then refresh the admin dashboard — the
lead appears immediately. Leads are stored in `leads.json` next to `server.js`.

To run on a different port:

```bash
PORT=8080 node server.js
```

---

## API reference

| Method | Path           | Purpose                                            |
|--------|----------------|----------------------------------------------------|
| POST   | `/api/leads`   | Create a lead. Body: `{name, phone, city, interest, message}`. `name` + a 10-digit `phone` are required. |
| GET    | `/api/leads`   | Return all leads (newest first) as JSON.           |
| GET    | `/api/health`  | Simple uptime check.                               |
| GET    | `/`            | Serves `public/index.html`.                        |
| GET    | `/admin`       | Serves `public/admin.html`.                        |

---

## Deploy options

**A) Static only (simplest) — Netlify, GitHub Pages, cPanel, any static host**

Upload the contents of the `public/` folder. The site runs immediately and the
contact form falls back to WhatsApp. No server needed. You lose the admin
dashboard / stored leads, but every enquiry still reaches you via WhatsApp.

**B) Full-stack (lead capture + admin) — Render, Railway, a VPS, etc.**

Deploy the whole `sumoriya/` folder to any host that runs Node. Start command:

```bash
node server.js
```

Most platforms set the `PORT` environment variable automatically; `server.js`
already reads `process.env.PORT`.

---

## Before going to production (important)

This backend is intentionally minimal so it's easy to read and run. For a real
public deployment, harden it:

- **Admin authentication:** the `/admin` passcode is **client-side only** and is
  not real security. Put the dashboard and `GET /api/leads` behind proper
  server-side auth (session/login, or HTTP basic auth at minimum).
- **Storage:** `leads.json` is a flat file — fine for low volume, but move to a
  real database (PostgreSQL, MongoDB, SQLite, or even Google Sheets) before you
  scale, and back it up.
- **HTTPS:** always serve over HTTPS in production (most hosts handle this; on a
  VPS use a reverse proxy like Nginx/Caddy).
- **Spam protection:** add rate limiting and a CAPTCHA/honeypot to the public
  lead endpoint.
- **Notifications:** wire `POST /api/leads` to send you an email / WhatsApp /
  Slack alert so you act on hot leads instantly.

---

## Editing content

All website copy, pricing, and the brand palette live inside `public/index.html`
(CSS variables are at the top under `:root`). Placeholder spots for real photos
are marked with `<!-- REPLACE WITH ACTUAL PHOTO: ... -->` comments so the owner
can swap illustrations for real farm images later.

**Contact number** used throughout: **+91 93584 63311** (WhatsApp links pre-fill
the message `MUSHROOM`). Search-and-replace that number if it ever changes.

---

© 2025 Sumoriya Organic Agro Gold India Pvt Ltd. Registered in Rajasthan, India.
