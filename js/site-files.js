// The release builders and offline installer share the same explicit allowlist.
import {songs} from './songs.js';
import {sample} from './chapters.js';

export const sharedFiles = [
  'js/shiraz.js','js/shiraz-engine.js','css/shiraz.css',
  'assets/art/parlor/shiraz.webp','assets/art/parlor/shiraz-reveal.webp','assets/art/parlor/shiraz-garden.webp',
  ...[1,2,3,4,5,6,7,8,9,10,11,12,13,15,16,17,18,20,21,22].map(i=>'assets/art/folio/'+i+'.webp'),
  ...['pond','frogs','bounce','valley','dusk','shore','stars'].map(name=>'assets/art/parlor/'+name+'.webp'),
  'js/klondike.js','js/card-room.js','assets/art/parlor/nightingales.webp','assets/art/parlor/court.webp',
  'assets/art/parlor/guests-green.webp','assets/art/parlor/guests-purple.webp','assets/art/parlor/wardrobe.webp',
  'assets/art/parlor/window.webp','assets/art/parlor/tea.webp',
  'js/game-difficulty.js','js/bloom.js','css/bloom.css','js/movement.js','css/movement.css',
  'js/game-audio.js','js/music.js','js/flipbook.js','css/flipbook.css',
  'js/songs.js','js/travels.js', ...songs.map(([,file]) => 'assets/music/' + file + '.mp3'),
  'manifest.webmanifest', 'family-album.js', 'family-album.css', 'family-words.js', 'family-words.css',
  ...Array.from({length:8}, (_,i) => 'assets/art/covers/' + (i+1) + '.webp'),
  'assets/art/ketab/gol-o-morgh.webp', 'js/illumination.js',
  ...Array.from({length:12}, (_,i) => 'assets/art/ketab/' + String(i+1).padStart(2,'0') + '.webp'),
  ...['parlor','fair','club','study','cats','royal','paths','pier'].flatMap(name => ['css/' + name + '.css','js/' + name + '.js','js/' + name + '-list.js']),
  ...['book', 'garden', 'logic', 'table', 'leisure'].map(name => 'css/' + name + '.css'),
  ...['book','arcade','tiles','game-list','leisure','table','garden','logic','ui','icons',
    'i18n','flip','chapters','everyday','catalog','book-storage','store','scheduler',
    'narration','voice-files'].map(name => 'js/' + name + '.js'),
  ...['fraunces-var','atkinson-400','atkinson-700','vazirmatn-400','vazirmatn-700',
    'naskh-400','naskh-700'].map(name => 'assets/fonts/' + name + '.woff2'),
  ...['apple-touch-icon.png','icon-192.png','icon-512.png','icon-maskable-512.png',
    'icon.svg'].map(file => 'assets/icons/' + file),
  ...Array.from({length:8}, (_,i) => 'assets/art/everyday/' + (i+1) + '.webp'),
  'assets/art/scenes/theme-teahouse.webp', 'assets/art/scenes/theme-garden.webp',
];

export const publicFiles = [...new Set([
  ...sharedFiles, 'index.html','about.html','js/site-files.js','js/entry.js','js/app.js',
  'js/screens/things.js','js/screens/settings.js','css/styles.css','css/about.css','assets/art/bg/paper.webp',
  ...sample.pictures.map(id => 'assets/art/' + id + '.webp'),
  ...sample.art.map(id => 'assets/art/scenes/' + id + '.webp'),
])];
