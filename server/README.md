# Portfolio Tracker — Backend

Express + MongoDB API for the portfolio tracker. Email/password auth (JWT in an
httpOnly cookie). All data is scoped to the logged-in user (`userId`), so the two
accounts never see each other's data.

## Collections

`users`, `portfolios`, `creditcards`, `cardmonthlies`, `snapshots`,
`billpayments`, `trackerentries`, `vitalsreports`.

## Setup

1. Have MongoDB available — either local (`mongod`) or a free MongoDB Atlas cluster.
2. Copy env and fill it in:
   ```
   cp .env.example .env
   # set MONGODB_URI and a long random JWT_SECRET
   ```
3. Install + run:
   ```
   npm install
   npm run dev      # nodemon, http://localhost:4000
   ```

## API

Auth (public): `POST /api/auth/signup`, `POST /api/auth/login`,
`POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me` (auth
required; `{ habitReports: boolean }`).

Data (require auth cookie). Each write changes one item and nothing else:

- `GET /api/portfolio`, `PATCH /api/portfolio` (only the changed fields)
- `GET /api/cards`, `POST /api/cards`, `PATCH|DELETE /api/cards/:cardId`,
  `PUT /api/cards/:cardId/months` (one month's cashback or spend)
- `GET /api/bills`, `PUT|DELETE /api/bills/:kind/:key` (mark paid / unpaid)
- `GET /api/trackers`, `PUT|DELETE /api/trackers/:key/:date` (mark / unmark a day)
- `GET /api/snapshots`, `POST /api/snapshots`
- `GET /api/vitals`, `PUT|DELETE /api/vitals/:date`
- `POST /api/data/reset`
- `POST /api/reports/catch-up` (sends any pending habit report; called on app open)

## Habit report emails

Users who switch on **Settings → Account → Habit report emails** get a summary
of their trackers: wins, slips, and how each habit compares with the period
before it.

- **Weekly:** due Sunday 09:00 IST, covering that Mon–Sun week (so a short goal
  can still be made up that day).
- **Monthly:** due on the 1st at 09:00 IST, covering the month just ended.

Two things send a due report, and each period goes out once
(`users.reportsSent` records the last one sent):

- A timer in the server checks every 5 minutes, so the email lands at ~09:00
  if the server is awake then. Render's free tier sleeps after ~15 idle
  minutes, so on time delivery needs the server kept awake (paid plan or an
  uptime pinger hitting `/api/health`).
- The app calls `POST /api/reports/catch-up` when it opens (or comes back to
  the foreground), sending anything that fell due while the server slept.
  Before 09:00 on the due day it sends nothing new.

If nothing runs for a while, only the latest week and month are sent.

Setup: create a [Resend](https://resend.com) account and API key, and set
`RESEND_API_KEY` in Render → the API service → Environment (optionally
`APP_URL` for the email's "Open tracker" link). Without a verified domain,
Resend only delivers to the email you signed up with, so use the same address
as your tracker login.

Goals and limits are copied from the catalog in
`frontend/src/components/pages/TrackersPage.tsx` into
`src/reports/habitReport.js`. Change both when a tracker changes.

## Test

```
npm test   # smoke test against an in-memory MongoDB, plus habit report math
```
