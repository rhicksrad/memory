# Playthrough checks

Run `npm test`, `npm run test:rounds` and `npm run test:e2e`. Add `WEBKIT=1` to run the browser tours in both Chromium and WebKit. Tests use fresh, disposable synthetic data.

| Area | Coverage |
| --- | --- |
| [Adaptive difficulty](../tests/game-difficulty.test.mjs) | Independent streaks, relief after repeated trouble, preserving old and replayed boards, solvability across challenge settings |
| [Music](../tests/music.test.mjs) and [game sounds](../tests/game-audio.test.mjs) | Recording identities and licenses, silent routine moves, puzzle clues and a single finish sound |
| [Piece motion](../tests/movement.mjs) | Moving cards and counters on 50 boards, fast consecutive turns, reduced motion and cleanup |
| [Flowering border](../tests/bloom.mjs) | Completing a chess puzzle, revealing the painting, dismissing early and reducing motion |
| [Public arcade](../tests/arcade.mjs) | Every illustrated tile, moves, language changes, help, saving, favorites, level selection, replay, new rounds, screen widths, accessibility and offline music with the test server shut down |
| [Cards and words](../tests/parlor.mjs) | Bilingual 320-pixel playthroughs, undo, hints, resume and completion at five difficulties, including group drags and Word Finder swipes |
| [Shiraz Garden](../tests/shiraz.mjs) | Swipe, tap, keyboard, both sizes, interrupted cascades, immediate undo and early and late wins |
| [Puzzle recovery](../tests/puzzle-detours.mjs) | Ordinary controls for 25 games in both languages at challenges 1 and 26, including deliberate wrong turns |
| [Action rounds](../tests/action-rounds.mjs) | All 21 games at challenges 1 and 26 with a controlled clock, including paused and resumed turns |
| [Strategy rounds](../tests/club-rounds.mjs) and [input](../tests/club-turns.mjs) | 19 full games at each end of the difficulty range plus phone gestures and interrupted turns |
| [Table games](../tests/club.mjs) | Phone controls through to victory in both languages |
| [Number puzzles](../tests/study.mjs) | Generated puzzles, solving, language changes and saved positions |
| [Action games](../tests/fair.test.mjs) | Physics, timing and paths to victory |
| [Board games](../tests/table.test.mjs) | Four-in-a-row directions, draws, captures, passing, extra turns, computer choices and restoration |
| [Logic](../tests/logic.test.mjs) | Picture clue consistency and uniqueness, Sudoku solutions and solvable lantern boards |
| [Garden](../tests/garden.test.mjs) | Generated paths and fills, moves, hints, save and restore |
| [Ball and sorting](../tests/leisure.test.mjs) | Sliding reachability, sorting solutions, collisions, hints and level completion |
| [Family edition](../tests/family.mjs) | Import and removal, saved words, photos, recordings, simulated reminders and phone setup |
| [Encrypted build](../deploy/check.mjs) | Wrong key rejection, pairing, offline George playback for vocabulary and every game instruction, album and game progress |
| [Card library](../tests/cards.mjs) | Editing, backup and restore, navigation, narrow layouts and accessibility |

Some complete rounds use game solvers or hints to choose moves. The tests check whether a round can finish and progress can be restored. They do not measure player enjoyment or the difficulty a particular person will experience.

No test sends a real phone notification. A successful browser test cannot confirm device-specific permissions or playback volume on a particular phone.
