# Trading Journal

A desktop-first trading journal app. Log trades, track P/L, and review performance
stats — win rate, profit factor, expectancy, equity curve, and strategy breakdown.

Built with React + Vite + Tailwind. All data is stored locally in your browser
(`localStorage`) — nothing is sent anywhere. Use Export/Import to back up or move
data between machines.

## Run locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

## Build for production

```bash
npm run build
```

Output goes to `dist/`.

## Deploy (Cloudflare Pages)

1. Push this repo to GitHub.
2. Go to the Cloudflare dashboard → Workers & Pages → Create → Pages →
   Connect to Git.
3. Pick this repo. Set:
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Save and Deploy. Every push to `main` redeploys automatically.

## Notes

- Data lives in `localStorage`, so it is per-browser and per-device. It does not
  sync. The Export button writes a JSON backup; Import restores it.
- To add cross-device sync later, swap the `localStorage` calls in `src/App.jsx`
  for a backend (Cloudflare D1, Firebase, Supabase, etc.).
