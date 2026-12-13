# Playthrough checks

Run `npm test` for content, game rules, saved state and scheduling. Run `npm run test:e2e` for the Chromium tours below. The tours use disposable browser data. To check the storybook and private build in WebKit as well, install Playwright WebKit and run `WEBKIT=1 node tests/book.mjs` and `WEBKIT=1 node tests/family.mjs`.

| Area | What the checks cover | Test |
| --- | --- | --- |
| Home, settings and dictionary | English first, language switching, small phones, landscape, desktop, contrast, larger text, audio, search, recent words, saved words, return position, bookmarks and reloads | [Book](../tests/book.mjs) |
| Word lessons | All 304 words and example translations, eight topics, 48 sets, six visits to each set, all 1,872 steps including 144 pair boards | [Lessons](../tests/lessons.mjs) |
| Scenes and daily play | Tea time, winter feast, sea, garden pages, four melodies, 8/12/16 cards, missed choices, retries, all three session lengths, practice across saved pages | [Scenes](../tests/scenes.mjs) |
| Puzzles and letters | Localized artwork and controls, language-specific bookmarks, hints, replay, completion, choice and answer validation | [Book](../tests/book.mjs), [puzzle logic](../tests/puzzles.test.mjs), [English crossword](../tests/en-cross.test.mjs), [word groups](../tests/en-groups.test.mjs), [letter games](../tests/classics-en.test.mjs) |
| Family features | Synthetic import, removal, locked and unlocked states, offline access, photo index and detail, recorded sound, end note, simulated reminders | [Family](../tests/family.mjs), [private build](../deploy/check.mjs) |
| Classic pages | Onboarding, home, personal cards, add/edit, settings, backup, calendar, data reset, About, navigation and accessibility | [Classic tour](../tests/e2e.mjs) |
| Classic games | Both languages, basic and advanced decks, all 89 vocabulary cards, 12 sayings, 180 sorting prompts, room layouts, difficulty levels, Quick find targets and offline artwork | [Classic rounds](../tests/classic-rounds.mjs) |

The storybook resumes an unfinished activity. The classic game URL reopens that game with a fresh round, keeping completed reviews and games. Random layouts and shuffle orders are sampled. A synthetic edition exercises the family features without access to anyone’s private content. Reminder tests use a simulated service and do not deliver notifications.
