# Art brief: generate Keep in Mind's paintings

Read `docs/art/STYLE.md` first. It's the style bible, and every image must follow it.

`docs/art/briefs.json` lists every image (63 of them). Each entry has `id`, `kind`, `path`,
`aspect`, `size` and `prompt`. The top-level `style` string is the shared style block.

## For each image

1. Build the prompt as `style` + a blank line + the entry's `prompt`.
2. Generate it with Gemini image generation (Gemini CLI, its image extension, or the Gemini API)
   at the entry's aspect ratio.
3. Review it against `STYLE.md`. Re-roll it (up to 3 tries) if it has text or letter-like marks,
   a close-up face, a mismatched style, a non-cream background on an `item`, or, for a `room`,
   any of the eight game objects or a missing place.
4. Resize it to the entry's `size` (crop to the aspect if needed, keeping the subject centered),
   convert it to WebP at quality 82, and save it at the entry's `path` in this repo.
5. Keep the full-size PNG master outside the repo, in `../keep-in-mind-art-masters/<id>.png`.
6. Add a record to `assets/art/PROVENANCE.json` (a JSON array):
   `{ "id", "path", "prompt" (the full prompt used), "model", "tries", "date", "sha256" (of the WebP) }`.

Do the four `hero-*` scenes, `welcome` and one `room-*` first. Check that they match each other
before doing the rest, so the set stays consistent.

## When done

Commit the WebP files and `assets/art/PROVENANCE.json` (no PNGs) on the branch named in the
request, with a message like "Add painted art set (63 images)", and push. Report any image you
couldn't get right after 3 tries.
