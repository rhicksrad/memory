# Art brief, round 2: the Persian home set

Keep in Mind is now made for a native Farsi speaker who is learning English. This round moves
the paintings from a generic Western cottage to a warm Iranian home, and adds painted page
backgrounds and pictures for the bilingual word deck.

`docs/art/briefs-fa.json` lists 45 images. Same format as `briefs.json`: `style` plus a blank line
plus each entry's `prompt`. Follow `STYLE.md` for everything except the setting, which is now a
Persian home and garden. That override is already in the new `style` string.

Kinds:
- `scene`, `room`, `card`, `item`: as in round 1. Entries with an id from round 1 (hero-*,
  welcome, rest, card-words, cat-instruments, cat-transport) replace the old file at the same path.
- `bg` (new): page backgrounds, 16:9 at 1920x1080. They sit behind text, so they must be light,
  soft and low in contrast (bg-night is the one dark one). Reject any with a strong subject.
- `item` pictures in `assets/art/words/` illustrate the word deck. Same cream background rule.

Never any script or calligraphy, Persian or Latin: the app sets all words itself. Re-roll any
image with letter-like marks, a close-up face, or, in `room-sitting`, any of the eight game
objects or a missing place.

Record every kept image in `assets/art/PROVENANCE.json` (replace the old record for replaced ids).
Masters go in `../keep-in-mind-art-masters/fa/`.
