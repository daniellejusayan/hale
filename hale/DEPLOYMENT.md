# Deploying Hale

The app has three parts, each on a free plan:

| Part | Where | What it does |
| --- | --- | --- |
| Database | MongoDB Atlas | stores users, workouts, meals, goals… |
| API (`server/`) | Render | Express + Mongoose, talks to the database |
| Front end (`client/`) | Netlify | serves the React app and forwards `/api/*` to Render |

Do the steps in order. It takes about 30 minutes the first time.

---

## Step 1: Create the database (MongoDB Atlas)

1. Sign up or log in at <https://www.mongodb.com/cloud/atlas>.
2. **Create a cluster**: choose the **Free** tier (M0). Provider **AWS**, region **Singapore (ap-southeast-1)** (the same region you'll pick on Render keeps it fast). Click **Create**.
3. **Database user**: Atlas asks you to create one. Pick a username, click **Autogenerate secure password**, and copy the password somewhere safe.
4. **Network access**: open **Security → Network Access → Add IP Address → Allow access from anywhere** (`0.0.0.0/0`) and confirm.
   Render's free plan has no fixed IP address, so the database must accept connections from anywhere. The strong database password is what protects it.
5. **Connection string**: go to **Database → Connect → Drivers** and copy the string. It looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
   ```
   Replace `<password>` with your password, and add a database name, `hale`, right after `.net/`:
   ```
   mongodb+srv://dani:MyPassw0rd@cluster0.abcde.mongodb.net/hale?retryWrites=true&w=majority&appName=Cluster0
   ```
   If the password contains `@ : / ? #` or `%`, either regenerate one without them or URL-encode them (for example `@` becomes `%40`).

## Step 2: Try it on your computer (recommended)

```bash
cd hale
npm run install:all
cp server/.env.example server/.env
```

Open `server/.env`:
- `MONGODB_URI` = the connection string from step 1
- `JWT_SECRET` = a long random string. Generate one with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

Then:

```bash
npm run seed:demo      # optional: demo@example.com / demo1234
npm run dev:server     # terminal 1 → http://localhost:5000/api/health
npm run dev:client     # terminal 2 → http://localhost:5173
```

`npm test` runs the API tests (the first run downloads a temporary MongoDB, so it needs internet and takes a minute).

## Step 3: Push the code to GitHub

1. On GitHub, click **New repository**, name it (for example `hale`), make it **Public**, and **don't** add a README (the project already has one).
2. In a terminal:
   ```bash
   cd hale
   git init
   git add .
   git commit -m "Hale: health and wellness tracker"
   git branch -M main
   git remote add origin https://github.com/<your-username>/hale.git
   git push -u origin main
   ```
3. Check on GitHub that `server/.env` is **not** there (`.gitignore` keeps it out). Never commit real passwords or keys.

## Step 4: Deploy the API on Render

1. Sign up or log in at <https://render.com> with your GitHub account.
2. Click **New → Blueprint**, connect GitHub if asked, and choose your repository. Render reads `render.yaml` and shows a service called `hale-api`.
3. Fill in the values it asks for:
   - `MONGODB_URI`: your connection string from step 1.
   - `CLIENT_ORIGIN`: you don't have the Netlify address yet, so type `http://localhost:5173` for now. You'll change it in step 6.
   - `AI_API_KEY`: leave it empty for now (see step 8).
   `JWT_SECRET` is generated for you.
4. Click **Apply** (or **Deploy Blueprint**) and wait until the service says **Live** (a few minutes).
5. Open `https://<your-service>.onrender.com/api/health`. You should see:
   ```json
   { "ok": true, "db": "connected", ... }
   ```
6. Copy the service URL, for example `https://hale-api.onrender.com`.

**Prefer clicking through the form instead of a Blueprint?** Use **New → Web Service**, pick the repo, then set: Root Directory `server`, Runtime `Node`, Build Command `npm ci`, Start Command `npm start`, Instance Type `Free`, Region `Singapore`, Health Check Path `/api/health`, and add the environment variables from `render.yaml` by hand (`JWT_SECRET` must be at least 32 characters).

> Free Render services go to sleep after about 15 minutes without visitors. The next visit wakes them up, which can take up to a minute. Hale shows a "Waking up the server" banner and retries automatically.

## Step 5: Deploy the front end on Netlify

1. Sign up or log in at <https://www.netlify.com> with GitHub.
2. Click **Add new site → Import an existing project → GitHub** and choose your repository.
3. Netlify reads `netlify.toml`, so the settings should already show: base directory `client`, build command `npm run build`, publish directory `client/dist`. Leave them.
4. Under **Environment variables** (on the same screen, or later in **Site configuration → Environment variables**) add:
   - Key `API_ORIGIN`, value your Render URL from step 4, **without** a slash at the end: `https://hale-api.onrender.com`
5. Click **Deploy**. When it finishes, open the site address (something like `https://random-name-123.netlify.app`).
6. Optional: **Site configuration → Change site name** to get a nicer address such as `https://hale-tracker.netlify.app`.

If you added or changed `API_ORIGIN` after a deploy, run **Deploys → Trigger deploy → Deploy site**, because the value is used while building.

Why `API_ORIGIN`? During the build, `client/scripts/write-redirects.mjs` writes a `_redirects` file:

```
/api/*  https://hale-api.onrender.com/api/:splat  200!
/*      /index.html  200
```

The first line makes Netlify forward API calls to Render, so the browser only ever talks to your Netlify site and the login cookie works as a normal first-party cookie. The second line lets React Router handle page URLs when you refresh.

## Step 6: Connect the two

1. In Render, open `hale-api` → **Environment**.
2. Set `CLIENT_ORIGIN` to your Netlify address, for example `https://hale-tracker.netlify.app` (no slash at the end).
3. Save. Render redeploys by itself.

## Step 7: Check everything

- Open your Netlify site and click **Try the demo**: the dashboard should fill with 30 days of data.
- Create a real account with your own email, enter the code from the email, finish the setup, log a workout and a meal, log out and log back in.
- Refresh on a page like `/nutrition`: it should load, not show a 404.
- In Chrome DevTools → **Application → Cookies**, `hale_session` should be marked **HttpOnly** and **Secure**.
- In DevTools → **Network**, API calls should go to `https://<your-site>.netlify.app/api/...`.

## Step 8 (optional): Turn on the AI coach

1. Create a free Gemini API key in Google AI Studio: <https://aistudio.google.com/apikey>.
2. In Render → `hale-api` → **Environment**, set `AI_API_KEY` to the key and save.
3. Open the **Coach** page: the "Ask the AI coach" chat appears. In **Nutrition → Add food**, a **Describe** tab appears for AI meal estimates.

Another provider works too if it offers an OpenAI-compatible API: set `AI_BASE_URL` (for OpenAI, `https://api.openai.com/v1`) and `AI_MODEL` to one of its models. The key never reaches the browser, and the coach only receives an anonymous summary of the user's last two weeks.

A free Gemini key is fine for the assessment and the demo account. On the free tier Google may have people review prompts and use them to improve its products, and its terms ask you not to send personal information. For real users, use a paid key or leave the coach off. See the [Gemini API terms](https://ai.google.dev/gemini-api/terms).

## Step 8b: Turn on verification emails (needed for real sign-ups)

New accounts get a 6-digit code by email. Until this step is done, the code only appears in Render's **Logs**, so nobody else could finish signing up. (The demo account doesn't need a code.) Render's free plan blocks normal email (SMTP), so Hale uses Brevo, which sends over HTTPS.

1. Create a free account at <https://www.brevo.com>.
2. Go to **Senders, Domains & Dedicated IPs → Senders → Add a sender**. Enter your Gmail address and click the link Brevo emails you.
3. Go to **SMTP & API → API keys → Generate a new API key** and copy it (it starts with `xkeysib-`).
4. In Render → `hale-api` → **Environment**, set `BREVO_API_KEY` to the key and `EMAIL_FROM` to the Gmail address you verified, then save.
5. Sign up on your site with another address you own and check that the code arrives. The first ones may land in spam.

To test it on your computer, put the same two values in `server/.env` and restart `npm run dev`.

## Step 9: Submit

You'll have three links:
- **Website**: `https://<your-site>.netlify.app`
- **API**: `https://<your-service>.onrender.com/api/health`
- **Code**: `https://github.com/<your-username>/hale`

Add the website link to the top of `README.md`, commit and push. From now on every `git push` to `main` redeploys Render and Netlify automatically, and GitHub Actions runs the tests.

---

## Troubleshooting

| What you see | Likely cause and fix |
| --- | --- |
| Netlify build fails with "API_ORIGIN is not set" | Add `API_ORIGIN` in Netlify's environment variables, then trigger a new deploy. |
| The verification email never arrives | Check spam first. In Render → **Logs**, look for "Email provider error": a 401 means the Brevo key is wrong, and a 400 about the sender means `EMAIL_FROM` isn't a sender you verified in Brevo. Without `BREVO_API_KEY` the code is printed in the logs instead of being emailed. |
| Logging in works, but you're sent back to the login page | The app must call the API through Netlify. Check that `API_ORIGIN` is set and that Network shows `/api/...` requests on your Netlify domain. Make sure you use the `https://` address. |
| `/api/health` shows `"db": "disconnected"`, or the Render log shows `MongoServerSelectionError` | In Atlas, allow `0.0.0.0/0` in Network Access; check the username and password in `MONGODB_URI`; URL-encode special characters. |
| Render log says "Invalid environment configuration" | A required variable is missing or too short (`MONGODB_URI`, or `JWT_SECRET` under 32 characters). |
| Refreshing a page gives a Netlify 404 | The build didn't write `_redirects`. Check that the build command is `npm run build` (it runs `write-redirects.mjs` after Vite). |
| The first request after a while is slow or shows "Waking up the server" | Normal on Render's free plan. Wait up to a minute. |
| "Too many requests" | Rate limits. With Netlify in front, `TRUST_PROXY` must be `2` so each visitor gets their own limit. |
| Coach says "The AI service returned an error" | Wrong key or model name. Check the Render logs for the provider's message. |
