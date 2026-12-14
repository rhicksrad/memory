import { games } from '../js/game-list.js';
import { sample } from '../js/chapters.js';
import { vocabulary } from '../js/everyday.js';
import { VOCAB } from '../js/vocab.js';
import { ADVANCED } from '../js/advanced.js';
import { WORD_GROUPS, FINDS, ROOMS, OBJECTS, sentence, RELATIONS, SAYINGS } from '../js/content.js';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { renderGeorge } from './render-george.mjs';

const lines = [
  ...games.map(game => game.help[1]),
  ...[...sample.words, ...vocabulary].flatMap(row => [row[1], row[3]]),
  ...VOCAB.map(v => v.en), ...ADVANCED.flatMap(v => [v.en, v.ex]),
  ...FINDS.map(v => v.en),
  ...Object.values(WORD_GROUPS).flatMap(group => Object.values(group).flat()).map(row => row[0]),
  ...OBJECTS.flatMap(o => [
    `Where ${o.plural ? 'were' : 'was'} the ${o.en}?`,
    ...ROOMS.flatMap(r => r.places.map(p => sentence(o,p)[1])),
  ]),
  'Welcome to Keep in Mind. A few calm games to practice remembering, and to learn English words alongside Farsi.',
  ...['morning','afternoon','evening'].map(t => `Good ${t}. Press Start to choose a game.`),
  'Did you remember it?', 'Finish the saying', 'Who is this?', 'Who is this person?',
  ...RELATIONS.map(row => 'Who is ' + row[1] + '?'),
  ...SAYINGS.map(row => row[2]),
];
const dir = 'assets/george';
mkdirSync(dir,{recursive:true});
const index = {};
const originals = new Map();
for (const line of lines) {
  const key = line.trim().toLowerCase();
  if (!originals.has(key)) originals.set(key, line);
  index[key] = createHash('sha256').update(key).digest('hex').slice(0,16);
}
console.log(Object.keys(index).length, 'lines');
let n = 0;
for (const [text, id] of Object.entries(index)) {
  const file = dir + '/' + id + '.mp3';
  if (!existsSync(file)) {
    if (process.argv.includes('--check')) throw Error('Missing ' + text);
    writeFileSync(file, await renderGeorge(originals.get(text)));
  }
  if (++n % 100 === 0) console.log(n);
}
const output = 'export default ' + JSON.stringify(index, null, 2) + ';\n';
if (process.argv.includes('--check')) {
  if (readFileSync('js/george-index.js','utf8') !== output) throw Error('Stale George index');
} else writeFileSync('js/george-index.js', output);
