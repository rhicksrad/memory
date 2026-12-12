# Keep in Mind: style bible

This style block is prepended to every image prompt (see `briefs.json`, field `style`).
Every image must read as the same painter's work.

## The look

Warm, painterly illustration for adults. Think gouache and oil on textured paper: visible but soft
brushwork, gentle edges, rich but calm color. The feel is a well-loved home on a good morning,
unhurried, safe and dignified. Each image is a small, finished painting you would frame. It is
never clip art, never a cartoon, never a photo, and never 3D-rendered.

- **Light:** soft, low, golden morning or late-afternoon light from one side. Long gentle shadows.
  Nothing harsh, nothing dark or gloomy.
- **Palette:** cornflower and forget-me-not blue, cream and warm parchment, sage and moss green,
  honey and soft gold, terracotta, dusty rose, warm walnut wood. A little deep navy in the
  shadows. Avoid neon, pure black and cold greys.
- **Composition:** simple and uncluttered, with one clear subject and a readable silhouette.
  The subject stands out from the background in value (light against dark, or dark against
  light), so the picture reads at a glance for low-vision players.
- **Detail:** enough texture to feel crafted (wood grain, woven wicker, linen, leaves) but no
  busy small detail that competes with the subject.
- **People:** none, or seen only from behind or far away. No close-up faces.
- **Setting:** timeless and familiar, from the 1950s to today. A home, garden, kitchen or seaside
  most older adults would recognize. Nothing that dates or places it to one country.
- **Never:** text, letters, numbers, signage, logos, brand products, watermarks, signatures,
  frames or borders, UI elements, anything sad, medical or clinical.

## Formats

| Use | Aspect | Size | Notes |
|---|---|---|---|
| Scene (heroes, themes, rooms) | 16:9 | 1920×1080 | Full-bleed painting |
| Card (game menu) | 4:3 | 1200×900 | One clear subject, soft vignette at edges |
| Item (objects, categories, finds, vignettes) | 1:1 | 1024×1024 | Subject centered on a plain flat warm cream background, exact color #F6EFE2, no shadow box, no table edge, filling about 70% of the frame |

The cream item background is deliberate: items sit on cream tiles in the app, so they need no
cutout. Keep it flat and even, edge to edge.

## Rooms for "Where did it go?"

Room scenes are eye-level, slightly elevated three-quarter views of one wall of a room. Each listed
place must be clearly visible, well separated from the others, unobstructed and roughly the same
size on screen. No objects from the object list (keys, glasses, wallet, phone, watch, letter, pen,
umbrella) may appear anywhere in a room. The app places those itself.

## Delivery

- WebP, quality 82, at the sizes above, saved to the path in `briefs.json`.
- Masters (full PNGs) stay out of git.
- Record each kept image in `assets/art/PROVENANCE.json`: id, path, prompt, model, date, and
  sha256 of the WebP.
- Review every image before keeping it. Re-roll any with text-like marks, faces, extra objects
  from the object list (in rooms), a non-cream item background, or a style that doesn't match.
