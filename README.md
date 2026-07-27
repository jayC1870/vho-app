# Visual Habit Optimizer (VHO)

Pre-built and pre-tested for you — this already `npm run build`s cleanly.
You just need to run it and deploy it.

## Run it locally

```
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173).

## Before you deploy

Open `src/App.jsx`, find these two lines near the top, and edit them:

```js
const APP_URL = "https://vho-app.vercel.app"; // set this AFTER you deploy (step below)
const ACCESS_CODE = "YSK2026"; // whatever you want printed on your poster
```

## Deploy (free, ~10 minutes)

1. Create a free GitHub account if you don't have one, and a new empty repo called `vho-app`.
2. From this folder:
   ```
   git init
   git add .
   git commit -m "VHO exhibition build"
   git branch -M main
   git remote add origin https://github.com/<your-username>/vho-app.git
   git push -u origin main
   ```
3. Go to vercel.com, sign in with GitHub, click "Add New Project", pick `vho-app`. Leave all settings default and click Deploy.
4. Copy the `https://....vercel.app` URL it gives you, paste it into `APP_URL` in `src/App.jsx`, commit and push again — Vercel auto-redeploys in ~30 seconds.
5. Test the live URL on your phone before printing anything.

## Print your QR code

Open the deployed app, sign in, go to your Results screen, and screenshot the
"Try it on your own phone" QR card — or just use any free QR generator with
your `APP_URL` directly.
