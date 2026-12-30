# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Next.js on Vercel, with Supabase for the database, sign-in and live lobby. Chosen by the user.

## Users
The user and a private group of friends who follow Formula 1. They mostly play on their phones, around race weekends and in the gaps between them.

## Product Purpose
A small multiplayer hangout, in the spirit of Club Penguin, where friends bet digital points on F1 results across a season. The richest player at the end of the season is champion.

## Positioning
The league is a place, not a table: friends see each other's penguins in a live lobby and walk to where they bet or play blackjack.

## Operating Context
- Friends join a league through an invite link and sign in with Google.
- Betting follows the F1 weekend: qualifying, sprint (on sprint weekends) and race.
- Results come from the Jolpica F1 API. FastF1 is a Python library, reserved for optional extras.
- The 2026 season can be replayed for testing. On 2026-12-30 Jolpica had no 2027 calendar yet.

## Capabilities and Constraints
Confirmed by the user:
- Mobile-first web app that can be added to the home screen.
- Players bet that a named driver finishes in an exact position.
- Each pick can be a single, or picks can be combined into an all-or-nothing parlay with multiplied odds.
- Payouts follow each driver's estimated chances from recent form, with no added midfield bonus.
- Qualifying and sprint are separate modes. Qualifying pays less than the race.
- Fully live lobby: real-time penguin movement, emotes and short chat bubbles.
- Everyone receives an equal points allowance each race weekend.
- Solo blackjack against the dealer, elsewhere in the lobby, using the same points.
- Blackjack winnings count towards the championship.
- Points are digital only, with no cash value.

- Portrait, one scrolling place that follows your penguin. Friends stand out first.
- Friends' picks stay hidden until the session starts.
- Everyone starts with 1,000 points and gets 250 each race weekend from round 2.
- A single pays at most 50x and a parlay at most 500x.
- Bets settle on the official classification about a day later. Retired drivers count at their classified position. Drivers who never start are refunded.
- Play area: a snowy Monaco harbour with part of the race track on the map.

Assumptions, not yet confirmed:
- Tap-to-walk movement.
- Bets lock at the scheduled start of each session.
- Sprint pays less than the race.
- Balances, bets and blackjack hands are decided on the server, never on the phone.

Undecided: league size limits.

## Brand Commitments
- Working name: Weltmeister (from the project folder, not yet confirmed).
- Players are penguins that follow the thematic colours of the F1 teams.
- No official F1 or team logos (assumption).

## Evidence on Hand
Real 2026 race, qualifying and sprint results from Jolpica. No artwork, logo or sound exists yet.

## Product Principles
- Hanging out comes first; betting and blackjack are places inside the hangout.
- A bet should be quick to place on a phone.
- Odds must be explainable to a friend.
- Nobody is knocked out of the season by one bad night.
