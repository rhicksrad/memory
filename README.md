# Keep in Mind

A phone-friendly collection of 92 original games, a searchable English and Farsi picture dictionary and a family album. English is the initial language. The app remembers the language, contrast, theme, text size, sound settings, favorite games and in-progress boards on this device.

## Play

Choose any illustrated tile. A star inside the game pins it to the top of Home. The play triangle on a tile marks a saved board. Tap the level to start at a different difficulty, the curved arrow to restart, or **How to play** to read the rules or hear George explain them. Each game saves separately. Select **Resume** to reopen the last unfinished board. The **In progress** category lists all your saved games, most recent first. Finishing a level opens replay and next-level choices.

Open **All games** for six categories, a New games filter, and a Favorites shelf once a game is starred. The [game guide](docs/game-guide.md) has the full list and rules. All 92 game covers are original, AI-generated illustrations in the style of contemporary Persian miniatures, Renaissance illuminated decks, and Pre-Raphaelite paintings. The Persian backgrounds use the illustrated Farsi books’ birds-and-flowers endpaper, geometric tiles and 120 miniatures. The artwork is included for offline use. Turn it off in Settings or choose high contrast to use plain backgrounds.

See the [reference inventory](docs/offline-games-inventory.md) for the research behind the selection. The rules, layouts, illustrations, sound effects and levels here were developed for this project. Scores and levels are for enjoyment only. They do not assess health or memory.

## Photos, words and cards

Home goes directly to a game picker. Search in English or Farsi, including offline. Combine a name with a category, Favorites or In progress. Press Enter to play a single match and Escape to clear the search. Returning Home keeps the search until you clear it or reload the page. The private edition also shows the pillbox and phone reminder status. Open **Settings → Words** to find a word in either language, browse eight topics, save a favorite or flip a word or example between languages. Open **Settings → Photos** to enlarge a picture, jump to another page or explore optional photo words. **Settings → Family note** holds the closing message, notes and any recordings saved on this device. The public site's **Settings → My cards** links to the existing cards and backup tools. The previous game screens are retired. Their saved records are left in place.

**Settings → Import family edition** accepts a validated JSON or HTML edition on the public site. It reads the data block without executing the file. Imported books and personal recordings use IndexedDB. Lightweight preferences, album position, saved words and boards use local storage. Keep backup files private. Clearing site data can remove the remembered pairing, progress and recordings. For sensitive editions use the [dedicated encrypted deployment](deploy/README.md).

## Difficulty during play

Each game learns separately on the device. The visible level still advances by one with each win. A separate challenge setting controls the size of the puzzle, depth of the opponent's search, length of the sequence, precision of a shot or other parts of that game's rules. No timer or rating prompt is involved.

Clean wins move the challenge from 1 to 3, 6, 10 and then up by four at a time to 26. Each game has its own limits, so some changes take effect only when a new tier is reached. A single slip is fine. Using a hint usually holds the challenge steady. Repeated hints, failed attempts or corrections can ease the next board. A deliberate restart can also lower it after repeated trouble. An open board keeps its settings, including when resuming an older save. Finishing **Play again** preserves the difficulty already earned. Choosing a different level by hand starts at that level's challenge.

The game saves only small counters alongside the board. Opening help, reading instructions, switching languages and taking breaks have no effect. See [the progression rules](js/game-difficulty.js) and [tests](tests/game-difficulty.test.mjs).

## Sound

The music button offers 60 recordings totaling 3 hours and 45 minutes. Calm mix shuffles through 48 pieces from six regions. Originals has the previous twelve Kevin MacLeod recordings. The app installs one track per region and the twelve originals for offline use, then saves up to twelve additional recordings as they play if storage allows. Select a region, choose a track, or use Next song. Turning Shuffle off repeats a track. Music pauses for help and stops on leaving the game.

Ordinary moves are silent. A round ends with a single quiet two-note phrase. Chimes and Sound Pairs play only the notes needed for their puzzles. Music, game sounds and automatic word narration have separate switches.

The five local flipbook effects use twelve frames each. At the tarot and Avalon tables a reader sits at the top of the cloth and speaks each step, deals the fan from their hand, sends a chosen card through the air to its place and turns it over. Twelve painted 16-frame flip-books light those moments: candle flames, incense, fireflies, a shuffle swirl, landing dust and reveal bursts, with a drawn seal for the major cards. Each was made with Gemini as one 4 by 4 sprite sheet from [docs/art/fx-briefs.json](docs/art/fx-briefs.json). None of them moves the table, and reduced motion or high contrast keeps only the reader's words. Card and board moves have short animations. Gold vines and flowers unfold around the painting after a win. Reduced motion disables decorative animations while preserving essential gameplay movement.

The English reader uses local Kokoro George recordings. Run Voice Studio on this computer at 127.0.0.1 port 7865 and install FFmpeg to generate missing clips with `node tools/george.mjs`. Check coverage with `node tools/george.mjs --check`. The hosted reader reports missing recordings instead of sending private text to a remote speech engine. Supply `--george` when building a private edition from its original source to include custom recordings inside its encrypted payload.

## Develop and publish

Use Node 22. Install dependencies with `npm ci` and browser binaries with `npx playwright install chromium webkit`. Run `npm start` to serve the checkout, `npm test` for unit tests, `WEBKIT=1 npm run test:rounds` for gameplay checks and `WEBKIT=1 npm run test:e2e` for the [browser tours](docs/playthrough.md).

Run `node tools/site.mjs` to produce a new, empty-destination public release at `_site`. The Pages workflow uses this same builder. The release file list in `js/site-files.js` is shared with the offline installer. The builder groups recordings into content-addressed packs without re-encoding the clips. Both builders derive the offline release version from file contents. Routine updates wait for open games to close. The private installer verifies each file and reuses unchanged recordings, artwork and the encrypted book from the previous cache. The six reading rooms’ paintings, cards and music (about 18 MB) are not part of the install. They are fetched once the release is active and again the first time a room is opened, so a slow connection cannot stop the app from working offline. A room opened for the first time without a connection shows its text without its art.

## Credits

- [Calm mix music credits and licenses](assets/music/TRAVELS.md)
- [Kevin MacLeod music and license information](assets/music/README.md)
- [Illustration provenance](assets/art/PROVENANCE.json)
- Fraunces, Atkinson Hyperlegible, Vazirmatn and Noto Naskh Arabic. License files are in [assets/fonts](assets/fonts).
- Legacy interface sounds by [Kenney](https://kenney.nl) are available under CC0 in the source archive. New game effects use Web Audio synthesis.
- Sanctuary music (offline-bundled): Fāl-e Hāfez Setar (*Segah-Setar* by Leyth, CC BY-SA 3.0); Cards of Avalon harp (*Medieval Dream* by Frank Schröter, CC BY 4.0); Khayyām Santur (Wikimedia Commons, CC BY-SA 4.0); Rūmī Persian Tar (Wikimedia Commons, CC BY-SA 4.0); Tarot Piano (*Gymnopédie No. 1* by Erik Satie, CC0); I Ching Guzheng (Wikimedia Commons, CC BY 3.0).
