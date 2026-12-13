# Secret Santa · Midnight Draw

A Next.js (App Router) + TypeScript site for drawing Secret Santa names from a jar, themed after Sleep Token, Twenty One Pilots and Tate McRae.

## Run it

Use Node 22.18 or newer (Node 24 recommended).

```sh
npm install
npm run dev        # http://localhost:3000 while editing
```

For the real draw night, run the production build:

```sh
npm run build
npm start          # http://localhost:3000
```

Everyone has to open the **same running copy** of the site (for example, the computer running `npm start`, reached over the same Wi-Fi at `http://<that-computer's-IP>:3000`).

Other scripts: `npm run lint`, `npm run typecheck`, `npm test`.

## Project layout

```
app/
  layout.tsx            root layout, fonts, metadata
  page.tsx              the jar, draw form, panels
  globals.css           all styles
  api/login/route.ts    checks a secret code, returns the person's name
  api/draw/route.ts     GET draw list · POST draw for a code
  api/admin/route.ts    organizer only: change codes, start a new round
  api/health/route.ts   which storage is connected and whether it answers
components/
  soundtrack.tsx        autoplaying music + mute button
  welcome-gate.tsx      secret-code entry and the welcome greeting
  admin-panel.tsx       organizer tools (codes and rounds)
  glass-jar.tsx         the SVG glass jar and its letters
  mid-warning.tsx       Twenty One Pilots warning (photo, buzzers, voice)
  motifs.tsx            logos and drawings around the page and in the jar
lib/
  participants.ts       names, secret codes, exchange ID  ← edit this
  roster.ts             checks the list and looks people up by code
  themes.ts             artists, songs, scenes
  artist-art.ts         list of logo/mask images per artist
  jar-geometry.ts       outline of the glass jar
  draw.ts               fair random matching
  store.ts              draws, codes and rounds (Redis, or data/ locally)
  kv.ts                 finds and talks to the connected Redis
public/
  logos/<artist>/       logos and masks around the page
  letters/<artist>/     photos printed on the letters in the jar
  jar-bow.webp          velvet bow and bells on the jar
  music/                optional MP3s
  *.webp, *.ttf         scenes, artist photos, fonts
data/                   draw results (created on the first draw)
tests/                  node:test tests for the matching
```

## Deploy on Vercel

1. In Vercel, **Add New → Project**, import this GitHub repo (framework: Next.js, no settings to change).
2. In the project, open **Storage → Create Database → Upstash for Redis** (free plan is plenty) and connect it to the project for all environments.
3. **Redeploy** (Deployments → ⋯ → Redeploy) so the new variables are picked up.
4. Open `https://<your-site>/api/health`. It should say `"storage": "upstash"` (or `"redis"`) and `"ok": true`.

Any Redis connected to the project works: Upstash's `KV_REST_API_URL` / `KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`, a plain `REDIS_URL`, and the same names with a custom prefix (for example `STORAGE_KV_REST_API_URL`). If `/api/health` says `"storage": "none"`, no database is connected to that environment yet: connect it and redeploy.

Without Redis (local `npm run dev`), everything is saved under `data/`.

## Organizer tools

The person marked `admin: true` in `lib/participants.ts` (Abbas) sees **Organizer tools** under the draw button. Nobody else sees it, and `/api/admin` refuses everyone else's code. From there he can:

- **Add people.** Type a name, their secret code and an optional welcome note. They can log in straight away. People added here can be removed again with the bin icon.
- **Change anyone's code.** The new code is saved in the database and replaces the one in `lib/participants.ts`; the old code stops working right away. Send the new one privately.
- **Start a new round.** Everyone can draw again and gets a new match. The previous round's matches stay in the database but can't be shown on the site any more.

Adding or removing someone after people have drawn changes who can be matched, so a new round starts automatically (he's asked to confirm first).

Code changes, added people and the current round are stored in Redis (`santa:codes`, `santa:extra`, `santa:event`), or in `data/settings.json` locally.

## Wish lists

After logging in, anyone can tap **Wish lists** and write their wish list in
their own words (up to 5000 characters). Lists saved in the older format of
3 separate ideas are shown as one text, one idea per line.
Each person only ever sees their own list and, once they've drawn, the list
of the one person they're buying for (`/api/wishes`). Lists are kept across
new rounds.

People can also tap **Ask for more details** under the wish list of the person
they're buying for. That person sees an anonymous notice (and a badge on the
Wish lists button) until they save their list. Only the receiver's name and a
time are stored, never who asked.

## Were the suspects caught?

Everyone can guess who their Secret Santa is (not themselves), change or clear
the guess whenever they like, and see a board of every person and who they
suspect (`/api/guesses`). Guesses belong to a round, so a new round starts
with an empty board.

## Draw rules

A person in `lib/participants.ts` can have `only: [...names]`: they will only
ever draw one of those people (names not on the list yet are ignored). Sally
uses this. Changing a rule only affects rounds that haven't started, so start
a new round after changing one.

## Set up a real exchange

Edit `lib/participants.ts`:

1. Replace the sample people. Each one has a `name` and their own secret `code` (at least 4 letters or digits; case, spaces and dashes don't matter). Names and codes must all be different.
2. Send each person their code privately. On the site they type the code, get a personal welcome, and the jar draws for them. There is no name box, so nobody can draw for someone else without their code.
3. Set a new `exchangeId`, for example `family-2026`.
4. Keep `showRecipientList` false so nobody can work out matches from the list.
5. After the first draw the list is locked for that `exchangeId`. Use a new ID for a new round.

To make a random code: `node -p "require('node:crypto').randomBytes(4).toString('hex').toUpperCase()"`.

A person stays signed in until they close the tab. "Not you? Use another code" switches person on a shared phone.

Draw results are stored in Upstash Redis on Vercel (or `data/draws.json` locally). Anyone who opens them can see who got whom, so don't peek.

A person can have an optional `note`, shown on their welcome card after they enter their code.

The server picks a random derangement (nobody draws themselves) with cryptographic randomness. Each person draws once. Entering the same code again, on any device, shows that person's match again.

## Music

The chosen artist's song plays automatically through a hidden YouTube player and loops. Each song in `lib/themes.ts` has a list of YouTube uploads, best first: some uploads (often VEVO ones) are blocked from playing on other sites in some countries, so when YouTube refuses one the player moves on to the next. The pill at the bottom left mutes and unmutes it. Browsers block sound until the visitor taps the page, so the song starts silently and the sound comes on at the first tap.

For the most reliable playback (especially on iPhones), put `sleep.mp3`, `pilots.mp3` and `tate.mp3` in `public/music`. A file there is used instead of YouTube.

## Decorations

Choosing Twenty One Pilots shows a warning with `public/mid-warning.webp`, buzzers and a spoken warning (silent while muted).

Each artist's logos and masks float around the page, mixed with small drawings. To add one, put the image in `public/logos/<artist>/` and add a line for it in `lib/artist-art.ts`.

The jar is drawn in SVG (`components/glass-jar.tsx`): glass, rim, snow and fairy lights, filled with envelopes, letters and photo cards printed with that artist's photos. The photos live in `public/letters/<artist>/` and are listed at the top of `glass-jar.tsx`.

## Credits

Artist photos from Wikimedia Commons, cropped and compressed:

- [Sleep Token at Wembley Arena](https://commons.wikimedia.org/wiki/File:Sleep_Token,_Wembley_Arena,_London_(cropped).jpg) by Drew de F Fawkes, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).
- [Tyler Joseph 2022 Live Performance](https://commons.wikimedia.org/wiki/File:Tyler_Joseph_2022_Live_Performance.jpg) by Samuel Brown, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Tate McRae live in Birmingham](https://commons.wikimedia.org/wiki/File:Tate_McRae_live_in_Birmingham_01.png) by the CwE, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

Great Vibes, Manrope and Cormorant Garamond are Google Fonts; their licenses are in `public`. Icons from lucide-react. A private, unaffiliated fan project.
