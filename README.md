# Weltmeister

A phone-first hangout where friends, as penguins, bet points on Formula 1.

## Play locally

    npm install
    npm run dev

Open http://localhost:3100. Without a `.env.local`, there are no accounts or keys to set up: each browser tab is its own player, so open a second tab with the invite link to be your own friend. Data is kept in `.data/`. Delete that folder to start over.

With the hosted settings in `.env.local`, the same command uses the real Supabase database and Google sign-in instead.

Choose **Replay 2026** to test. The league owner opens Standings and runs each session, which pays bets using the real result.

    npm test            # points, bets, settlement, blackjack, odds, walking
    npm run typecheck

## Put it online

1. **Supabase:** create a project and run `supabase/migrations/20261230000000_init.sql` in the SQL editor.
2. **Google sign-in:** in Google Cloud, create an OAuth client of type Web application with the redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`. Paste its client ID and secret into Supabase under Authentication > Sign In / Providers > Google.
3. **Vercel:** import the project and set the three variables from `.env.example`. Use the transaction pooler connection string for `DATABASE_URL`.
4. **Supabase again:** under Authentication > URL Configuration, set the site URL to your Vercel address and add `https://your-address/**` as a redirect URL. Add `http://localhost:3100/**` too for testing on your computer.

## How it works

| Part | Where |
|---|---|
| Rules for points, bets, settlement and blackjack | `lib/game.ts` |
| Odds | `lib/odds.ts` |
| F1 data from Jolpica | `lib/jolpica.ts`, `lib/seasons.ts`, `data/` |
| Lobby map and walking | `lib/walk.ts`, `components/Scene.tsx`, `components/Lobby.tsx` |
| Live movement and chat | `lib/live.ts` |

- **Points are decided on the server.** Phones only ask; they never report a balance, a payout or a card.
- **Odds** come from simulating each session 12,000 times using recent results. Winnings (profit) are scaled to 75% for sprints and 60% for qualifying.
- **Live leagues** lock bets at the scheduled start and settle about 26 hours later, when someone next opens the game. A session with no result after a week is refunded.
- **Movement and chat** go directly between browsers and are not stored. Someone with a league's internal id could fake them, but not affect points.
