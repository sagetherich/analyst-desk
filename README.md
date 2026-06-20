# Analyst Desk — Deployment Guide

A multi-market AI trading analyst (crypto, stocks, forex, futures) with 9 specialist agents, live data, journal memory, and economic calendar search.

## What's in this folder

```
analyst-desk/
├── public/
│   ├── index.html      ← the page
│   ├── style.css        ← all styling
│   └── app.js            ← all app logic
├── api/
│   └── claude.js         ← secure backend that holds your API key
├── vercel.json
├── package.json
└── README.md (this file)
```

## Step 1 — Get an Anthropic API key

1. Go to https://console.anthropic.com
2. Sign up or log in
3. Go to "API Keys" and click "Create Key"
4. Copy the key (starts with `sk-ant-...`) — you'll need it in Step 4
5. Add a small amount of credit to your account (this is separate from any Claude.ai subscription — API usage is billed per request, typically a few cents per analysis)

## Step 2 — Push this folder to GitHub

If you don't have a GitHub account, make one free at https://github.com

```bash
cd analyst-desk
git init
git add .
git commit -m "Initial commit"
```

Then create a new repository on GitHub (click the "+" top right → New repository), and follow the push instructions it gives you, something like:

```bash
git remote add origin https://github.com/YOUR_USERNAME/analyst-desk.git
git branch -M main
git push -u origin main
```

## Step 3 — Deploy on Vercel (free tier)

1. Go to https://vercel.com and sign up using your GitHub account
2. Click "Add New" → "Project"
3. Select the `analyst-desk` repository you just pushed
4. Vercel will auto-detect the settings — leave them as default
5. **Before clicking Deploy**, go to "Environment Variables" and add:
   - Key: `ANTHROPIC_API_KEY`
   - Value: paste your `sk-ant-...` key from Step 1
6. Click **Deploy**

In about 60 seconds you'll get a live URL like `https://analyst-desk-yourname.vercel.app`

## Step 4 — Test it

1. Open your new URL
2. Pick an asset class and instrument
3. Upload a chart screenshot
4. Click "Run full desk analysis"

If you see an error mentioning `ANTHROPIC_API_KEY`, double check you added it correctly in Vercel under Project Settings → Environment Variables, then redeploy (Vercel → Deployments → ⋯ → Redeploy).

## Notes on costs

- Vercel free tier: plenty for personal use, no cost
- Anthropic API: pay-per-use. Each full desk run makes about 9 API calls (one per agent). Typical cost is a few cents per analysis depending on chart complexity — check current pricing at https://www.anthropic.com/pricing
- CoinGecko and CryptoPanic (crypto data): free, no key needed, rate-limited on the free tier
- Forex rates via Frankfurter.app: free, no key needed
- Stocks and futures: no free live-quote API is wired in — the Macro agent uses web search to find approximate current price/context instead. For real-time stock/futures quotes, you'd need a paid feed like Polygon.io or Alpha Vantage's paid tier.

## Updating the app later

Make changes to files in `public/` or `api/`, then:

```bash
git add .
git commit -m "describe your change"
git push
```

Vercel auto-redeploys on every push to `main`.

## Security note

Your API key lives only in Vercel's environment variables — never in the code, never sent to the browser. The `api/claude.js` file proxies every request server-side. Don't commit a `.env` file with your real key to GitHub.
