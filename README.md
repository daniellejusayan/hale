# Hale: health and wellness tracker

A full-stack MERN app for tracking workouts, meals, water, sleep, mood and goals, with progress charts, reminders, personalised tips and an optional AI coach.

**Try it:** <https://haleappfe.netlify.app> (press **Try the demo** for an account with 30 days of sample data)

![Hale dashboard](hale/docs/screenshots/dashboard.png)

| Part | Live | Code |
| --- | --- | --- |
| Front end (React, Vite, Tailwind CSS, Chart.js) on Netlify | <https://haleappfe.netlify.app> | [`hale/client`](hale/client) |
| API (Node.js, Express, MongoDB with Mongoose) on Vercel | <https://hale-weld.vercel.app/api/health> | [`hale/server`](hale/server) |

- **[Full README](hale/README.md)**: features, how it works, running it on your computer, the API and security.
- **[Deployment guide](hale/DEPLOYMENT.md)**: MongoDB Atlas, Vercel and Netlify step by step.

## Run it locally

```bash
cd hale
npm run install:all
cp server/.env.example server/.env   # then set MONGODB_URI and JWT_SECRET
npm run dev:server                   # API on http://localhost:5000
npm run dev:client                   # app on http://localhost:5173
```

## License

MIT. See [LICENSE](LICENSE).
