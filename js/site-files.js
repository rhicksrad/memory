// The release builders and offline installer share the same explicit allowlist.
import {songs} from './songs.js';
import {sample} from './chapters.js';

// The eighteen painted poses of each card reader (js/oracle-book/table-fx.js).
const POSES = ['pickup','shuffle-a','shuffle-b','square','spread','offer','turn','speak','reach','lift','shuffle-c','cut','spread-start','spread-end','offer-b','turn-b','speak-b','nod'];

// The reading rooms carry about 18 MB of paintings, cards and music. The app
// must install and work offline without them, so the service workers fetch
// these after the release is active and again on first use if one is missing.
export const optionalFile = path =>
  /^assets\/(?:audio\/|art\/(?:hafez|avalon|khayyam|rumi|tarot|iching|fx)\/)/.test(path);

export const sharedFiles = [
  'js/shiraz.js','js/shiraz-engine.js','css/shiraz.css',
  'js/hafez.js','js/hafez-deck.js','css/hafez.css',
  'js/avalon-deck.js','js/khayyam-deck.js','js/rumi-deck.js','js/tarot-deck.js','js/iching-deck.js',
  // The five rooms set as the Hafez book (shared with Ketâb and Hossein's book).
  ...['rooms','book-room','verse-room','card-room','table-fx','shared','khayyam-view','rumi-view','iching-view','tarot-view','avalon-view'].map(n => 'js/oracle-book/' + n + '.js'),
  'css/oracle-hub.css','css/oracle-book.css','css/oracle-table-fx.css','css/oracle-book-room.css',
  'assets/fonts/source-serif-4-latin-wght-normal.woff2','assets/fonts/dm-sans-latin-wght-normal.woff2',
  'assets/art/oracle-book/card-back.avif','assets/art/oracle-book/carpet.svg',
  ...['khayyam/khayyam-01','khayyam/khayyam-02','khayyam/khayyam-03','khayyam/khayyam-04','rumi/rumi-01','rumi/rumi-02','rumi/rumi-03','iching/sage-01','iching/sage-02','tarot/faces/face-01','tarot/faces/face-02','tarot/faces/face-03',
    ...['arthur','merlin','morgan','taliesin','viviane'].map(n => 'avalon/faces/' + n)].map(n => 'assets/art/' + n + '-wide.webp'),
  'js/hearth.js','css/hearth.css',
  'assets/art/hafez/book-cover.webp','assets/art/hafez/banner.webp','assets/art/hafez/portrait.webp','assets/art/hafez/offer.webp','assets/art/hafez/divan.json',
  ...Array.from({length:10}, (_,i) => 'assets/art/hafez/poet-' + String(i+1).padStart(2,'0') + '.webp'),
  ...['01','02','03','04','05','09'].map(n => 'assets/art/hafez/poet-' + n + '-wide.webp'),
  ...Array.from({length:5}, (_,i) => 'assets/art/hafez/leaves/plate' + i + '.webp'),
  ...['poet-01-greet','poet-01-read','poet-02-greet','poet-02-read','poet-03-greet','poet-03-read','poet-04-greet','poet-05-read','poet-09-greet','poet-09-read'].map(n => 'assets/art/hafez/' + n + '.mp4'),
  'assets/art/avalon/backdrop.webp','assets/art/avalon/keeper.webp','assets/art/avalon/chamber.webp','assets/art/avalon/card-back.webp',
  ...['merlin','viviane','morgan','taliesin','arthur'].map(n => 'assets/art/avalon/faces/' + n + '.webp'),
  ...['keeper','merlin','viviane','morgan','taliesin','arthur'].flatMap(n => POSES.map(p => 'assets/art/avalon/poses/' + n + '-' + p + '.webp')),
  ...['keeper','merlin','viviane','morgan','taliesin','arthur'].flatMap(n => ['shuffle','turn'].map(p => 'assets/art/avalon/poses/' + n + '-' + p + '.mp4')),
  ...Array.from({length:78}, (_,i) => 'assets/art/avalon/cards/' + (i+1) + '.webp'),
  'assets/art/khayyam.webp',
  ...['observatory','khayyam-01','khayyam-02','khayyam-03','khayyam-04','astrolabe-disc','astrolabe-full'].map(n => 'assets/art/khayyam/' + n + '.webp'),
  'assets/art/rumi.webp',
  ...['courtyard','rumi-01','rumi-02','rumi-03','medallion'].map(n => 'assets/art/rumi/' + n + '.webp'),
  'assets/art/tarot.webp','assets/art/tarot/backdrop.webp','assets/art/tarot/card-back.webp',
  ...['face-01','face-02','face-03'].map(n => 'assets/art/tarot/faces/' + n + '.webp'),
  ...['face-01','face-02','face-03'].flatMap(n => POSES.map(p => 'assets/art/tarot/poses/' + n + '-' + p + '.webp')),
  ...['face-01','face-02','face-03'].flatMap(n => ['shuffle','turn'].map(p => 'assets/art/tarot/poses/' + n + '-' + p + '.mp4')),
  ...Array.from({length:78}, (_,i) => 'assets/art/tarot/cards/' + (i+1) + '.webp'),
  ...['gold-reveal','gold-sigil','gold-swirl','gold-dust','gold-twinkle','candle-flame','incense-smoke','moon-reveal','moon-knot','moon-swirl','moon-dust','fireflies','gold-motes','violet-mist','moon-mist','gold-aura','moon-aura'].map(n => 'assets/art/fx/' + n + '.webp'),
  'assets/art/iching.webp',
  'assets/art/tahdig.webp','assets/art/mahjong.webp','assets/art/carpet.webp','assets/art/proverbs.webp','assets/art/teatable.webp',
  ...['pavilion','sage-01','sage-02'].map(n => 'assets/art/iching/' + n + '.webp'),
  'assets/audio/setar.mp3','assets/audio/harp.mp3','assets/audio/santur.mp3','assets/audio/rumi-tar.mp3','assets/audio/tarot-nocturne.mp3','assets/audio/guzheng.mp3',
  'assets/art/parlor/shiraz.webp','assets/art/parlor/shiraz-reveal.webp','assets/art/parlor/shiraz-garden.webp',
  ...[1,2,3,4,5,6,7,8,9,10,11,12,13,15,16,17,18,20,21,22].map(i=>'assets/art/folio/'+i+'.webp'),
  ...['pond','frogs','bounce','valley','dusk','shore','stars'].map(name=>'assets/art/parlor/'+name+'.webp'),
  'js/klondike.js','js/card-room.js','assets/art/parlor/nightingales.webp','assets/art/parlor/court.webp',
  'assets/art/parlor/guests-green.webp','assets/art/parlor/guests-purple.webp','assets/art/parlor/wardrobe.webp',
  'assets/art/parlor/window.webp','assets/art/parlor/tea.webp',
  'js/game-difficulty.js','js/bloom.js','css/bloom.css','js/movement.js','css/movement.css',
  'js/game-audio.js','js/music.js','js/flipbook.js','css/flipbook.css',
  'js/songs.js','js/travels.js', ...songs.map(([,file]) => 'assets/music/' + file + '.mp3'),
  'manifest.webmanifest', 'new-games.json', 'family-album.js', 'family-album.css', 'family-words.js', 'family-words.css',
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
