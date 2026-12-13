# Keep in Mind

## Illustrated storybook

Home shows the daily session or the last unfinished activity. Open Settings to import a family edition. In Find a word, scroll the illustrated grid or search in either language. Returning from a word keeps the grid at the same spot.

Play today rotates through 48 sets of six illustrated words across eight topics. Settings selects one, two or three sets per game (about 3, 5 or 10 minutes). Each completed set advances the rotation on this device. Next game starts another game immediately. After 48 sets, the words return in a different order with different activities. A game may include one familiar word due for review, giving priority to words that needed help. Home keeps four shortcuts in place for matching, All games, the album and Find a word. There is no countdown. Home pauses a game, including the current hints, card order and album page. Each practice set and scene has its own bookmark. Continue playing names and opens the active game. The latest unfinished puzzle takes this spot after a move. All games → Scenes → Today’s game returns to the daily rotation. Finishing the side game brings a paused daily game back to the front. English recall offers a Persian cue, then a written sound cue and spoken examples on supported devices.

Find a word opens the original 16 illustrations. Browse by topic opens eight topics with 288 additional paintings. Play these words starts a chosen set without advancing the rotation. Choose one to hear the English word and see an example. Tap فا on a picture or فارسی beside a word or sentence to see the Farsi translation. Tap EN to switch it back. The header language button changes the whole book. Next word and Previous word let you browse at your own pace. Results takes you back to the same spot in a search. The optional search field accepts either language and matches partial words, common synonyms, and Persian or Arabic keyboard spellings. The search stays on the device and clears when you reopen Find a word from Home. Tap the word to hear it slowly or tap the example to hear the whole English sentence. Looking up words and browsing the album from Home leave practice history and the paused game untouched. Recent words reopens the last twelve illustrations revealed or looked up on this device. Only their IDs are stored, separately for each book.

Tap the heart beside an illustrated word or a photo word to keep it in Find a word → My words. The collection is local to this browser and edition. The shelf shows six entries at a time. Practise shows the Persian cue and picture, then reveals the English word and example on request. It leaves the current game, review schedule and album position intact. Clearing browser storage also clears this collection.

Each everyday set includes one sentence game. Read the sentence and choose from four illustrated English words to fill the gap. The translation button shows the complete Persian sentence. Show me reveals the answer. In the picture naming game, Farsi hint also gives the sentence with a blank. The built-in catalog stores its Persian example as the fifth item in each word. Editions can add an optional `examples` array of 16 Persian translations in the same order as their original pictures. Older editions still work.

In new everyday games, four choices appear in the missing picture’s place. Look again brings back the original arrangement. After seeing the answer, the player can try again with the same choices. Assisted answers count as practice. Reveal all cards shows the board until the player chooses to continue, and Skip moves past it. An edition can supply six bilingual greetings so the welcome illustration changes with the topic.

## Exploring a photo

An edition with photo words and focus points can provide `photoPins`, one list of word indices per picture. Choose objects away from faces. Put the most important one first. The album fits up to four rings to the available space and leaves the zoom button clear. Tap a ring to frame the detail, hear the word and its sentence with George, and save it to My words. Back to photo returns to the same picture. Photo words still offers the full collection. An optional `pairEndings` list rotates a matching reward after the final pair. Each entry holds a photo index, a photo word index with a focus point, a bilingual prompt and a bilingual reveal. The family photos, positions and sentences stay in the encrypted edition.

## Game shelves

All games opens Scenes. Games label your current step, round or page. The ten puzzle covers and boards follow the language button. English and Farsi keep separate puzzle progress, so you can switch back to finish the same board. Use the tabs to switch between the painted scenes, four puzzles and six word games. Progress stays in this browser. Each puzzle has its own round and can be reopened from its card without disturbing the daily game. There is no timer.

- The matching scene starts with 12 cards. Before turning a card over, choose 8, 12 or 16. The choice is saved and Play again deals a new board. After the last pair, play again or go Home.
- Crossword uses clues in the selected language. Tap a row or column to switch clues. Word search accepts either end first, including on diagonals.
- Hidden word locks correctly placed letters and marks misplaced letters in gold. Word links has three groups of four. Tap Hint for a group name, then again to add a tile.
- Seven letters and Word trail use offline English and Persian word lists. Build five words of three letters or more, then finish or keep playing. Word trail connects adjacent tiles, including diagonals.
- In Tile duel, two players take turns on one device. A word earns a point per letter and two extra points for using the gold tile. Both players can agree to count a word outside the list. Each gets three turns.
- Word ladder changes one letter per step. Reach the gold word in four steps. Guess letters uncovers all occurrences of a letter. Secret saying uses the same number for each occurrence of a letter. Select a number to change its letter.

Puzzle rounds depend on stable vocabulary, clue order and shuffle seeds. Keep existing round data stable when expanding the word lists or version the saved puzzles. Run `npm test` for generation and scoring, then `npm run test:e2e` for [browser checks](docs/playthrough.md).

The sixteen game covers use three WebP sheets in `assets/art/games`. Their letter tiles are rendered in the current alphabet. The prompts and checksums are in `assets/art/PROVENANCE.json`.

The vocabulary paintings are original AI-generated watercolours, packed in eight WebP sheets in `assets/art/everyday`. The corresponding rectangles, words and example sentences live in `js/catalog.js`. Keep IDs stable when making changes so saved games keep working. Settings → Classic games (or `?classic`) still opens the earlier experience described below, with its own data and backups.

The storybook uses painted settings from the existing art collection. Each activity keeps the same scene across clues and language changes. High contrast uses a dark night scene with solid reading surfaces. Both offline builds use the artwork list in `js/chapters.js`.

### English narration

The storybook and classic games play pre-rendered British English from Kokoro v1.0 (bm_george). The service worker saves MP3s for offline play. Farsi still uses the device voice. Personal recordings are separate.

Run `node tools/george.mjs` from the checkout to generate missing clips with FFmpeg and Voice Studio on 127.0.0.1 port 7865. Commit the MP3s and generated index together. Run `node tools/george.mjs --check` to check coverage without a GPU.

The Pages workflow runs `node tools/site.mjs` to collect a public site in a new `_site` directory. For faster offline setup it groups the original MP3s into files up to 384 KiB. The built index stores exact byte ranges. CI compares every published range with the original MP3 and simulates a failed download during installation.

When using `npm start` on the same machine, custom English text can also be voiced by the local generator. Hosted pages never send it to that server. Text without a recording uses device speech when local generation is unavailable. See [private builds](deploy/README.md) for encrypted family narration.

### Family editions

A standalone family HTML file can be played directly in a desktop browser. On a phone, use Settings → Import family edition in the hosted storybook and select that HTML file. The app extracts the JSON from the edition script without running the file. The album and recordings stay in this browser's IndexedDB. The lightweight bookmark and word history use localStorage. Settings also accepts two audio files and a voice message that appears at the end.

All photos shows a grid with the current picture highlighted. Opening the album again returns to the last photo viewed on this device. Finishing the album resets it to the first photo. Optional `albumLabels` provides one short [Persian, English] caption per thumbnail.

A private edition may include a `photoWords` array with one section per album entry. Each section is a nonempty list of `[Persian word, English word, Persian sentence, English sentence]` entries. The encrypted edition supplies these to album browsing, lookup and the end of a game. The closing message remains available under A note for you. Older editions still open without this field.

When a revealed word matches a whole English or Persian name in the album, Our photo opens that example. Back returns to the same card. Endings rotate through all photo words once per cycle, even with different numbers of words per picture.

An optional `photoFocus` array mirrors the sections and entries of `photoWords`. Each entry is either `null` for the full photo or `[x, y, zoom]`. Horizontal and vertical coordinates are percentages from the top left of the original image. Zoom must be greater than 1 and at most 10. Look closer frames that point without changing the source file. Whole photo restores the original view.

Keep the original edition and recordings private and backed up. Clearing browser data can erase imported media and progress. An edition contains readable photos and text. Use a trusted, dedicated origin for sensitive material, since pages on the same origin can access browser storage. Device speech may use the platform's voice service. The app sends no recordings to a server.

See `js/chapters.js` for the public content, edition validation and scheduling. The private artwork uses a 2 by 3 landscape atlas and a 4 by 4 vocabulary atlas. Do not commit personal editions. After deploying over HTTPS, load once online to install the offline shell.

Run `npm ci`, `npx playwright install chromium`, `npm test` and `npm run test:e2e`. To check a private standalone file and its import locally, use `BOOK=/absolute/path/to/book.html node tests/book.mjs`. Keep the file outside this repository.

## Classic games

Calm, failure-free memory games for people with early memory changes (MCI or early-stage Alzheimer's) who play on their own. Players practice remembering the people and things that matter in their own lives, in a short daily session.

Keep in Mind is a general wellness product for enjoyment and everyday practice. It is not a medical product and does not diagnose, treat, slow or prevent any condition. Keep all copy inside those limits (see "Claims" below).

The design follows the project's research doc, "Memory games that work and get played".

## Two languages

Keep in Mind is made for a native Farsi speaker who is learning English, on a phone. New players start in English. The app remembers saved language choices. Classic games offer a language setting, and the small button on vocabulary cards switches just that item. Learning English runs through every game.

- **Two languages** (`js/screens/pairs.js`, deck in `js/vocab.js`): painted everyday things from a
  Persian home. Learn each word with its picture, its English spelling and a guide to saying it in
  Persian letters, then meet it again on the same spaced schedule as the player's own cards, as
  Farsi→English and English→picture questions.
- **Word sort**, **Where did it go?** and **Quick find** name every word, place and sentence in both
  languages, and say the English out loud when sounds are on.
- Players can add their own word pairs, people with their relation in both languages, and Persian
  sayings with the English saying that matches.

Farsi copy should be checked by a native speaker before wider release. Fonts: Vazirmatn (body) and
Noto Naskh Arabic (headings), both SIL OFL. The week runs Saturday to Friday and the home screen shows
the Persian calendar date.

## What it does

- **First-run setup, one question per screen.** Name, what they want to remember better (names and faces, where things go, their week, anything else), why they play, when they like to play, and a text-size check. Every step can be skipped.
- **My people and things (the core).** Spaced retrieval with errorless learning on the player's own content: a photo and a name, where something is kept, a weekly routine, or any question and answer. New items are shown with the answer first, then asked again after a short gap and a longer one. The player thinks of the answer, can ask for a hint, then looks and says whether they knew it, so a wrong answer is never shown or marked. Across days, items come back after 1, 3, 7, 14, 30 and 60 days. If they're not sure, the item steps back one interval. Items never retire. There's an optional ready-made deck of familiar sayings for days they don't want to add anything.
- **Word sort.** A verbal category game: tap the group a word belongs to. Difficulty moves between four steps (two unrelated groups up to three related groups), aiming for about 80% first-try success.
- **Where did it go?** Gentle point-and-click place memory. Look as long as you like at where a few everyday things have been put, then find them. Adapts from 1 thing in 4 places up to 3 things in 8 places.
- **Quick find.** A light speed game: spot the matching picture. There's no countdown and no penalty. Times are hidden unless turned on, and only a personal best is ever shown.
- **Today's session.** A 10-minute mix: personal recall, then word sort, then places, with Quick find as an optional extra. After 3 or more days away, it welcomes the player back and starts a step easier, without comment.
- **Progress on their own goals, never a score.** "This week you remembered 4 of your 5 people", plus a Monday-to-Sunday row of played days. There are no streaks to break, no points and no badges.
- **Never fail harshly.** No buzzers, red crosses, lives or falling scores. A wrong tap gets a soft nudge and the answer is shown kindly.
- **Easy to use alone.** Text starts at 22px and has three sizes. There's an extra-high-contrast mode, 64px or larger tap targets, the same top bar on every screen ("← Start" and "Done for today"), optional read-aloud with George, and soft sounds that can be turned off. It respects reduced motion.
- **Reminders tied to their reason.** "Add a reminder to my calendar" downloads a daily calendar event at their chosen play time, with their own reason in the note.
- **Edit anything.** Change the question, answer, note or photo of anything already added. Its practice schedule is kept.
- **Private by default.** Everything stays in the browser's local storage on this device. A backup file moves it to another device, or lets a family member add photos for them.

## Look and feel

- **Brand.** A forget-me-not mark, a warm cream and deep navy palette, and Atkinson Hyperlegible, a typeface designed by the Braille Institute for low-vision readers. The font is self-hosted.
- **Painted art.** 63 paintings (scenes, four rooms, game cards, objects, word categories, Quick find items, vignettes) made with Gemini image generation from `docs/art/STYLE.md` and `docs/art/briefs.json`. Every image is recorded in `assets/art/PROVENANCE.json` with its prompt, model and sha256. PNG masters are kept outside the repo.
- **Type.** Fraunces for display headings and Atkinson Hyperlegible for body text.
- **Themed days.** Each day's session has its own painted theme (garden, kitchen, seaside, market, music, countryside), and the home painting follows the season.
- **Landing page.** `about.html` covers how it works, the games, accessibility, privacy, and what the app is and isn't.
- **Installable and offline.** A web app manifest with icons, and a service worker that caches the whole app after the first visit.

## Run it

It's a static site with no build step and no runtime dependencies.

```sh
npm start            # http://localhost:8080
npm test             # unit tests: scheduler, content
npm ci && npm run test:e2e   # full walk-through at phone size, with an axe accessibility check on 31 screens
```

Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`.

## Deploy

Every push to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`, at https://rhicksrad.github.io/memory/. CI (`ci.yml`) runs the unit tests and the end-to-end and accessibility check on every pull request. The site is fully static, so any static host works too, Cloudflare Pages included.

## Layout

```
index.html, about.html, manifest.webmanifest, sw.js
css/styles.css, css/about.css
js/app.js               hash router, service worker registration
js/store.js             localStorage state, backup and restore
js/scheduler.js         spaced retrieval, session queue, adaptive difficulty (pure, tested)
js/progress.js          weekly and goal progress
js/content.js           goals, sayings deck, word groups, places
js/icons.js             illustrated icon set and brand mark
js/ui.js                DOM helper, sounds, read-aloud, shared frame
js/screens/*.js         welcome, home, add/edit/manage, practice, words, places, speed, session, settings
assets/                 fonts (OFL), icons, sounds (CC0)
tests/                  unit tests and the end-to-end check
tools/serve.mjs         dependency-free static server
```

## Claims

Fine: "Practice remembering the people and things that matter to you", "keep your mind active".
Out: anything saying it treats, slows, prevents or detects Alzheimer's, dementia or decline; "clinically proven"; "boost your brain". No score may be presented as a measure of decline.

## Not built yet

- Push notifications (calendar reminders cover this for now)
- Opt-in family sharing and a family view (the backup file is the stopgap)
- Photo-based reminiscence and music rounds

## Credits

- Sounds: Kenney, "Interface Sounds" (CC0 1.0), https://kenney.nl. The license is in `assets/sounds/KENNEY-LICENSE.txt`.
- Paintings: generated with Gemini and directed by the project; see `assets/art/PROVENANCE.json`.
- Display typeface: Fraunces, © The Fraunces Project Authors, SIL Open Font License 1.1 (`assets/fonts/FRAUNCES-OFL.txt`).
- Typeface: Atkinson Hyperlegible, © Braille Institute of America, SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
