# Jaden Cho: a portfolio you walk around

A snowy, paper-cut Waterloo Region you walk around as a small character. Each station along
the ION light rail (route 301) is a job or project. Walk onto a station's red doormat to step
inside, or board the ION when it pulls in to ride across the map. Clicking a station or a stop
on the line map takes you there: on foot if it's close, by tram if it isn't. Two stations hold mini-games: **Cache it** at Magnet Forensics
and **Leader election** in the Project Yard. **List** shows everything as a plain page.

Everything is drawn in the browser with three.js. There are no 3D models, images or build step.

## Files

- `index.html`: page shell, HUD, dialogs. three.js loads from jsDelivr through the import map.
- `style.css`: all styling. Colours are at the top.
- `js/content.js`: **all the words**. Edit this to change jobs, stats, links or skills.
- `js/world.js`: the track, stations, scenery and collision data.
- `js/tram.js`: the ION, a five-section Flexity Freedom in GRT white, black and blue.
- `js/player.js`: you: the character, walking, collisions and footprints.
- `js/main.js`: renderer, camera, input, the tram's timetable, boarding and riding, day and night, health.
- `js/ui.js`: strip map, station panels, list view.
- `js/games.js`: the two mini-games.
- `js/sound.js`: synthesised tram rumble, bell, door chime, footsteps and wind (off until turned on).
- `js/fun.js`: skating tricks, pond hockey, snowballs, the coffee stand and departure boards.
- `js/snow.js`: rolling snowballs into snowmen (two or three balls; a fourth makes it crumble) and the toboggan.
- `js/mailbox.js`: the mailbox at Waterloo that writes an email to Jaden.
- `js/collect.js`: ten hidden pins and the golden toque.
- `js/logos.js`, `img/logos/`: the company and school monuments.
- `tools/build.sh`: optional esbuild bundle into `dist/`.

## Run it locally

Any static server works (ES modules need http, not file://):

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Live at https://jaden-cho-portfolio.vercel.app (Vercel project `jaden-cho-portfolio`).
The project is connected to this GitHub repo: every push to `main` deploys to production,
and other branches get preview deployments.

It is a plain static folder, so the simplest redeploy is `vercel --prod` from this folder, or
drag it into Vercel, Netlify or Cloudflare Pages. The live build is an esbuild bundle
(`tools/build.sh`), gzipped and split into pieces only so it could be uploaded piece by piece;
a normal `vercel --prod` of this folder works too. Build output (`dist/`, `vdist/`) is not committed.

## Things to fill in

- **Resume link:** add a PDF next to `index.html` (without your phone number) and set
  `resume: 'resume.pdf'` in `js/content.js`.
- **Project links:** the Raft store and AI Advisor have no repo links yet. Add them to the
  `sections` in `js/content.js` if they are public.
- **App Store link** for infiniteX2P, if you want visitors to try it.

## Controls

- W A S D or the arrow keys to walk, Shift to run. Click or tap the snow to walk there.
- Space jumps, Q spins on the ice, F throws a snowball, R rolls one, G rides the toboggan.
- Take the tour rides the ION past every stop. The Clear / Snowstorm button changes the weather.
- E or Enter: step inside a station, or board the ION when it's beside you.
- Click a station, a stop on the line map, or press 1 to 6 to go straight there.
- The ION runs back and forth on its own, stopping at every station, and waits if you
  stand on the rails.
- Drag to look around, scroll or pinch to zoom. Esc closes things.
- The Day / Night button switches the town between daytime and night (lit windows, the
  tram's headlight). It starts from the system theme and remembers your choice.
- The geese by the Waterloo pond guard their lawn. Step onto it and they chase and bite;
  walk away and they give up. Lose all your health and you wake up back at the start.
