# Keep in Mind

Calm, failure-free memory games for people with early memory changes (MCI or early-stage Alzheimer's) who play on their own. Players practice remembering the people and things that matter in their own lives, in a short daily session.

Keep in Mind is a general wellness product for enjoyment and everyday practice. It is not a medical product and does not diagnose, treat, slow or prevent any condition. Keep all copy inside those limits (see "Claims" below).

The design follows the project's research doc, "Memory games that work and get played".

## What's in the MVP

- **First-run setup, one question per screen.** Name, what they want to remember better (names and faces, where things go, their week, anything else), why they play, when they like to play, and a text-size check. Every step can be skipped.
- **My people and things (the core).** Spaced retrieval with errorless learning on the player's own content: a photo and a name, where something is kept, a weekly routine, or any question and answer. New items are shown with the answer first, then asked again after a short gap and a longer one. The player thinks of the answer, can ask for a hint, then looks and says whether they knew it, so a wrong answer is never shown or marked. Across days, items come back after 1, 3, 7, 14, 30 and 60 days. If they're not sure, the item steps back one interval. Items never retire. There's an optional ready-made deck of familiar sayings for days they don't want to add anything.
- **Word sort.** A verbal category game: tap the group a word belongs to. Difficulty moves between four steps (two unrelated groups up to three related groups), aiming for about 80% first-try success.
- **Where did it go?** Gentle point-and-click place memory. Look as long as you like at where a few everyday things have been put, then find them. Adapts from 1 thing in 4 places up to 3 things in 8 places.
- **Quick find.** A light speed game: spot the matching picture. There's no countdown and no penalty. Times are hidden unless turned on, and only a personal best is ever shown.
- **Today's session.** A 10-minute mix: personal recall, then word sort, then places, with Quick find as an optional extra. After 3 or more days away, it welcomes the player back and starts a step easier, without comment.
- **Progress on their own goals, never a score.** "This week you remembered 4 of your 5 people", plus a Monday-to-Sunday row of played days. There are no streaks to break, no points and no badges.
- **Never fail harshly.** No buzzers, red crosses, lives or falling scores. A wrong tap gets a soft nudge and the answer is shown kindly.
- **Easy to use alone.** Text starts at 22px and has three sizes. There's an extra-high-contrast mode, 64px or larger tap targets, the same top bar on every screen ("← Start" and "Done for today"), optional read-aloud using the device's voice, and soft sounds that can be turned off. It respects reduced motion.
- **Reminders tied to their reason.** "Add a reminder to my calendar" downloads a daily calendar event at their chosen play time, with their own reason in the note.
- **Private by default.** Everything stays in the browser's local storage on this device. A backup file moves it to another device, or lets a family member add photos for them.

## Run it

It's a static site with no build step and no dependencies.

```sh
npm start         # serves on http://localhost:8080 (uses python3)
npm test          # scheduler and content tests (Node 20+)
```

Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`. Use any static server. To host it, any static host works (GitHub Pages, Cloudflare Pages, Netlify), and no backend is needed.

## Layout

```
index.html, manifest.webmanifest
css/styles.css          design tokens, large type, high-contrast theme
js/app.js               hash router
js/store.js             localStorage state, backup and restore
js/scheduler.js         spaced retrieval, session queue, adaptive difficulty (pure, tested)
js/progress.js          weekly and goal progress
js/content.js           goals, sayings deck, word groups, places, symbols
js/ui.js                DOM helper, sounds, read-aloud, shared frame
js/screens/*.js         welcome, home, add and manage, practice, words, places, speed, session, settings
assets/sounds/          Kenney Interface Sounds (CC0)
tests/                  node --test
```

## Claims

Fine: "Practice remembering the people and things that matter to you", "keep your mind active".
Out: anything saying it treats, slows, prevents or detects Alzheimer's, dementia or decline; "clinically proven"; "boost your brain". No score may be presented as a measure of decline.

## Not in the MVP yet

- Push notifications (calendar reminders cover this for now)
- Opt-in family sharing and a family view (the backup file is the stopgap)
- A photo or music reminiscence round
- Illustrated places and rooms (the games use emoji for now)
- Offline install (service worker)

## Credits

Sounds: Kenney, "Interface Sounds" (CC0 1.0), https://kenney.nl. The license is in `assets/sounds/KENNEY-LICENSE.txt`.
