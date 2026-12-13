// Data only. The service worker can collect every picture without importing
// game screens, the DOM helpers or any of the player's local data.
import { backdropFiles } from './chapters.js';
import { CATEGORY_ART, FINDS, GOALS, OBJECTS, ROOMS } from './content.js';
import { VOCAB } from './vocab.js';

export const gameCovers = {
  pairs: 'cards/pairs',
  practice: 'cards/practice',
  places: 'cards/places',
  words: 'cards/words',
  speed: 'cards/find',
};
export const VIGNETTES = ['teapot', 'songbird', 'forgetmenots', 'sunrise'];

export const artPath = id => `assets/art/${id}.webp`;

const pictures = [
  ...Object.values(gameCovers),
  ...VIGNETTES.map(id => 'vignettes/' + id),
  ...GOALS.map(g => g.art),
  ...VOCAB.map(v => v.art),
  ...OBJECTS.map(o => o.art),
  ...ROOMS.map(room => 'rooms/' + room.id),
  ...FINDS.map(f => 'finds/' + f.id),
  ...Object.values(CATEGORY_ART).map(name => 'categories/' + name),
  'bg/garden', 'bg/paper',
];

// All seasonal, welcome, rest and daily theme scenes are storybook backdrops.
export const classicArtFiles = [...new Set([...backdropFiles, ...pictures.map(artPath)])];
