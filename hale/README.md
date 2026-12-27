# Hale: health and wellness tracker

Hale is a full-stack MERN app for looking after your body and mind in one place. Log workouts, meals, water, sleep and mood; get daily targets calculated for you; set goals with progress bars, streaks and reminders; see your history in charts; and get personalised recommendations, plus an optional AI coach.

![Hale dashboard](docs/screenshots/dashboard.png)

| Dark mode | Phone |
| --- | --- |
| ![Dark mode](docs/screenshots/dashboard-dark.png) | ![Phone layout](docs/screenshots/mobile.png) |

**Live demo:** _add your Netlify URL here_. Press **Try the demo** on the home page for a temporary account filled with 30 days of sample data.

## Features

**Fitness tracking**
- Log 13 activity types (running, walking, cycling, swimming, strength training, HIIT, yoga and more) with duration, distance, intensity, average heart rate, notes and, for strength sessions, a list of exercises with sets, reps and weight.
- Calories burned are estimated live with MET values (MET × body weight × hours). Users can type their own number instead.
- Weekly totals, active minutes per day, minutes per activity, and a filterable history with edit and delete.

**Nutrition planning**
- A built-in list of almost 80 foods (including Thai and Filipino dishes), searchable by name or local name (for example "kaprao" or "saging").
- **Describe a meal in your own words**, from any cuisine ("2 chapati and a bowl of dal"), and the AI estimates calories and nutrients for each item. Users check and edit the numbers before anything is logged. A search that finds nothing offers this straight away. It uses the same optional AI key as the coach.
- Users can save their own foods, or quick-add any meal by typing the numbers. Every value stays editable, before and after logging.
- Tracks calories, protein, carbs and fat, plus fiber, sugar, sodium, potassium, calcium, iron and vitamin C (shown as % of daily value).
- Nutrition goals (lose weight, maintain, build muscle) set daily targets with the Mifflin–St Jeor equation, an activity multiplier and a goal adjustment. Users can switch to their own targets at any time.
- Safety checks: BMI and the healthy weight range are shown in setup and Settings; "lose weight" and underweight target weights are blocked below BMI 18.5; pregnancy, breastfeeding or a medical condition removes the calorie cut and uses moderate protein; protein for larger bodies is based on a healthy weight; suggested calories never go below 1,200 (women) or 1,500 (men) kcal, and lower custom targets get a warning.
- Copy a meal from the day before, and see calories for the last 14 days against the target.

**Mental wellness**
- Mood, stress and energy check-ins with tags, a private journal and gratitude notes.
- A guided breathing exercise (box, 4-7-8 or even breathing) that logs mindful minutes.
- Mood, stress and sleep trends, plus a clear note on where to find professional help.
- Safety: if a journal entry or a message to the coach mentions suicide or self-harm, Hale answers straight away with a fixed, caring message: call local emergency services, or find a free helpline in your own country at findahelpline.com. This doesn't wait on the AI, and gives no wrong-country phone numbers. An "Awful" check-in offers gentle support, and feeling low on most days for two weeks brings a card suggesting professional help. The journal check runs in the browser only.

**Goals, reminders and notifications**
- Goals for steps, workouts, active minutes, distance, calories burned, calorie intake (as a limit), protein, water, sleep, mindful minutes, check-ins and target weight.
- Progress bars, streaks and a 7-day or 8-week history for each goal. Goals can be paused, edited and deleted.
- Repeating reminders (time and days of the week) shown in the app and as browser notifications.
- A notification centre with achievements ("Goal reached") that are announced once per period.

**Your journey**
- Dashboard with a plain-language summary of the day ("So far today you've eaten 848 kcal of 1,420…").
- Progress page with charts for weight, calories, activity, steps, sleep, water, mood and stress over 7 days, 30 days, 90 days or a year, a day-by-day table, CSV download and full JSON export.
- Rule-based recommendations from the last 14 days (activity guidelines, protein, fiber, sodium, hydration, sleep, stress, weight-loss pace) and an optional AI coach that answers questions about your own data.

**Account and preferences**
- Sign-up checks that the email's domain can receive mail (made-up domains are refused), suggests fixes for typos like "gmial.com", and refuses common throwaway inboxes.
- Then Hale emails a 6-digit code, and the account can't be used until the code is entered, so people can only sign up with an inbox they own. The code lasts 15 minutes and allows 5 tries; a new one can be sent once a minute. "Use a different one" removes an unverified sign-up straight away, and one left unverified for over an hour no longer holds the address. Demo accounts skip this.
- Secure registration and login, profile, daily targets, metric or imperial units, light/dark/system theme, first day of the week, notification settings, password change, data export and account deletion.

## Tech stack

| Layer | Tools |
| --- | --- |
| Front end | React 19, React Router, Vite, Tailwind CSS 4, Chart.js (react-chartjs-2), Lucide icons, self-hosted Archivo font |
| Back end | Node.js, Express 5, Mongoose 9, zod validation |
| Database | MongoDB Atlas |
| Security | bcrypt password hashing, JWT in an httpOnly cookie, helmet, CORS allowlist, rate limiting |
| Tests | Node's built-in test runner, Supertest, an in-memory MongoDB |
| Hosting | Netlify (front end), Render (API), GitHub Actions (CI) |

## How it fits together

```mermaid
flowchart LR
  B[Browser<br/>React app] -- "/api/* (same site)" --> N[Netlify]
  N -- proxy --> R[Render<br/>Express API]
  R -- Mongoose --> M[(MongoDB Atlas)]
  R -. optional .-> AI[AI provider<br/>OpenAI-compatible]
```

Netlify serves the React app and forwards every `/api/*` request to the Express API on Render. To the browser it is one website, so the login cookie is an ordinary first-party, httpOnly cookie that JavaScript can't read.

## Project structure

```
hale/
├── client/                  React app (Vite + Tailwind + Chart.js)
│   ├── public/              favicon, theme script (applies dark mode before paint)
│   ├── scripts/             write-redirects.mjs: creates the Netlify /api proxy rule
│   └── src/
│       ├── components/      UI pieces, charts, forms, layout (sidebar, bell, reminders)
│       ├── context/         AuthContext (logged-in user), ToastContext (messages)
│       ├── hooks/           useApi (load + auto-refresh), useMeta (shared lists)
│       ├── lib/             api client, dates, units, formatting, chart setup, theme
│       ├── pages/           one file per screen
│       └── styles/          design tokens and Tailwind setup
├── server/                  Express API
│   ├── src/
│   │   ├── config/          env validation, MongoDB connection
│   │   ├── controllers/     request handlers (plus a shared CRUD helper)
│   │   ├── data/            activities (MET), foods, nutrients, goal metrics
│   │   ├── middleware/      auth, validation, rate limits, errors, client day
│   │   ├── models/          Mongoose schemas
│   │   ├── routes/          URL → validation → controller
│   │   ├── services/        nutrition maths, stats, goals, insights, AI coach, demo data
│   │   ├── app.js           Express app (used by tests)
│   │   └── index.js         starts the server
│   ├── scripts/seed-demo.js demo account with 30 days of data
│   └── test/                API tests
├── render.yaml              Render Blueprint for the API
├── netlify.toml             Netlify build settings and security headers
└── DEPLOYMENT.md            step-by-step deployment guide
```

## Run it on your computer

You need **Node.js 22.12 or newer** and a MongoDB database (a free MongoDB Atlas cluster works; see [DEPLOYMENT.md](DEPLOYMENT.md), step 1).

```bash
# 1. Install everything
npm run install:all

# 2. Configure the API
cp server/.env.example server/.env
#    then open server/.env and set MONGODB_URI and JWT_SECRET

# 3. (optional) create a demo account: demo@example.com / demo1234
npm run seed:demo

# 4. Start the API (http://localhost:5000) and, in a second terminal, the app (http://localhost:5173)
npm run dev:server
npm run dev:client
```

In development, Vite forwards `/api` to `http://localhost:5000`, exactly like Netlify does in production.

### Environment variables (server)

| Name | Required | What it does |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | At least 32 random characters, used to sign login tokens |
| `NODE_ENV` | no | `production` on Render (turns on secure cookies) |
| `PORT` | no | Port to listen on (Render sets it automatically) |
| `CLIENT_ORIGIN` | no | Front-end URL(s) allowed by CORS, comma-separated |
| `TRUST_PROXY` | no | Number of proxies in front of the API: `2` behind Netlify + Render |
| `JWT_EXPIRES_IN` | no | Session length, default `7d` |
| `DEMO_ENABLED` | no | `true` shows "Try the demo" |
| `AI_API_KEY` | no | Turns on the AI coach. Leave empty to keep it off |
| `AI_BASE_URL`, `AI_MODEL` | no | Any OpenAI-compatible API. Defaults to Google Gemini |
| `BREVO_API_KEY`, `EMAIL_FROM` | for real sign-ups | Send the verification codes through Brevo. Without them, codes are printed in the server log (fine on your computer) |
| `EMAIL_FROM_NAME` | no | Sender name on the emails, default `Hale` |

On Netlify the front end needs one variable: `API_ORIGIN`, the URL of your Render API.

## API overview

All routes start with `/api`. Everything except `/health`, `/meta` and `/auth/*` needs a login cookie from an account with a verified email, and every query is limited to the logged-in user's own data.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/verify`, `POST /auth/resend-code`, `POST /auth/cancel-signup`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/demo` |
| Account | `PATCH /users/me`, `GET`/`PUT /users/me/targets`, `PUT /users/me/password`, `GET /users/me/export`, `POST /users/me/delete` |
| Fitness | `GET`/`POST /workouts`, `GET`/`PATCH`/`DELETE /workouts/:id`, `GET /workouts/estimate` |
| Nutrition | `GET /foods`, `GET`/`POST /foods/custom`, `PATCH`/`DELETE /foods/custom/:id`, `GET`/`POST /meals`, `PATCH`/`DELETE /meals/:id`, `POST /meals/copy` |
| Daily log | `GET /daily`, `GET`/`PUT /daily/:day`, `POST /daily/:day/increment` |
| Mind | `GET`/`POST /mind/mood`, `PATCH`/`DELETE /mind/mood/:id`, `GET`/`POST /mind/mindful`, `DELETE /mind/mindful/:id` |
| Goals | `GET`/`POST /goals`, `POST /goals/starter`, `PATCH`/`DELETE /goals/:id` |
| Reminders | `GET`/`POST /reminders`, `PATCH`/`DELETE /reminders/:id` |
| Notifications | `GET`/`POST /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `DELETE /notifications/read`, `DELETE /notifications/:id` |
| Stats | `GET /stats/summary`, `GET /stats/trends`, `GET /stats/workouts` |
| Coach | `GET /insights`, `POST /insights/coach` |
| Other | `GET /health`, `GET /meta` |

Errors always come back as JSON: `{ "error": "message", "fields": { "fieldName": "problem" } }`.

## Security

- Passwords are hashed with bcrypt. Logins take the same time whether or not the email exists, and give one generic error.
- The session is a signed JWT in an **httpOnly, SameSite=Lax** cookie (Secure in production), so page scripts can't read it and other sites can't send it.
- Every request body, query and URL parameter is validated with zod. Unknown fields are rejected, so nobody can set fields like `user` or `isDemo`.
- Every database query includes the owner's id, so users can only ever see or change their own data.
- helmet security headers, a CORS allowlist, JSON-only bodies with a size limit, and rate limits on login, sign-up, demo and AI routes.
- The AI coach only receives an anonymous summary (no name or email), and the meal estimate only receives the meal description. The key stays on the server, and answers are validated and capped before they are shown. It is off until you set `AI_API_KEY`.
- On Gemini's free tier, Google may use prompts to improve its products and asks you not to send personal information, so use the free tier for demos only and a paid key for real users ([Gemini API terms](https://ai.google.dev/gemini-api/terms)).

## Tests

```bash
npm test
```

76 API tests cover authentication, email verification codes, validation, ownership, calorie maths, nutrition targets and their safety rules, goals and streaks, stats, insights, the AI coach and meal estimates (against a fake provider), crisis-language detection, the sign-up email check (against a fake DNS resolver) and security headers. They start a temporary in-memory MongoDB automatically (it downloads the MongoDB binary the first time). GitHub Actions runs the tests and the production build on every push.

## Deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the full walkthrough: MongoDB Atlas, GitHub, Render and Netlify.

## Notes

- Calorie estimates and restaurant dishes are approximate; every number can be edited.
- Hale gives general wellness information, not medical advice.
- Hale is for adults (18 and over): its calorie formulas are adult formulas.

## License

MIT
