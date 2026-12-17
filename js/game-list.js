import { normalized } from './everyday.js';
import { pathsGames } from './paths-list.js';
import { pierGames } from './pier-list.js';
import { royalGames } from './royal-list.js';
import { catsGames } from './cats-list.js';
import { clubGames } from './club-list.js';
import { studyGames } from './study-list.js';
import { parlorGames } from './parlor-list.js';
import { fairGames } from './fair-list.js';
// Each pair is [Farsi, English], matching the family book.
export const games = [
  ['bounce', ['توپ جهنده', 'Bouncy Ball'],
    ['نقطه‌ای را برای نشانه‌گیری لمس کنید و توپ را پرتاب کنید. با کمک دیوارها همهٔ آجرها را بزنید.', 'Tap to aim, then launch the ball. Bounce it off the walls to clear every brick.']],
  ['nonogram', ['تصویر پنهان', 'Nonograms'],
    ['عددها طول دسته‌های رنگی را نشان می‌دهند. بین دو دسته یک خانه یا بیشتر خالی بگذارید. از ردیف‌های کامل شروع کنید.', 'Paint the squares to reveal a picture. Each number tells you how many squares to paint together. Leave a gap between groups. Start with a full row.']],
  ['shiraz', ['باغ شیراز', 'Shiraz Garden'],
    ['دو مهرهٔ کنار هم را لمس کنید یا یکی را روی دیگری بکشید تا جایشان عوض شود. سه مهرهٔ یکسان یا بیشتر را در یک ردیف یا ستون کنار هم بچینید تا جمع شوند. هر چند حرکت که بخواهید فرصت دارید.', 'Tap two neighboring pieces or drag one onto the other to swap them. Line up three or more alike in a row or column to collect them. Take as many moves as you like.']],
  ['hafez', ['فال حافظ', 'Fal-e Hafez'],
    ['نیتی در دل کنید، لبهٔ زرین دیوان حافظ را نگه دارید یا بکشید تا ورق بخورد، سپس رها کنید تا غزل شما باز شود.', 'Hold a quiet wish in your heart, press or slide the golden edge of the book to riffle the pages, then release to open your poem.']],
  ['avalon', ['کارت‌های آوالون', 'Cards of Avalon'],
    ['نیتی در دل کنید، سه کارت پشت‌رو را روی مخمل بچینید و سپس هر سه را هم‌زمان برگردانید تا خوانش شما آشکار شود.', 'Hold a question in mind, choose three face-down cards onto the velvet cloth, then turn them all together to reveal your reading.']],
  ['khayyam', ['رباعیات خیام', 'Omar Khayyam'],
    ['نیتی در دل کنید، اسطرلاب برنجی خیام را زیر ستارگان نیشابور بچرخانید و رباعی و اندیشهٔ خود را بخوانید.', 'Hold a thought in mind, spin the brass astrolabe under the stars of Nishapur, and read your quatrain from Omar Khayyam.']],
  ['rumi', ['مولانا رومی', 'Mowlana Rumi'],
    ['نیتی در دل کنید، خورشید برنجی شمس را در حیاط قونیه بچرخانید و قطعهٔ خود را از مولانا بخوانید.', 'Hold a thought in your heart, turn the golden medallion of Shams in the Konya courtyard, and read your passage from Rumi.']],
  ['tarot', ['تاروت کلاسیک', 'Classical Tarot'],
    ['پرسشی در ذهن داشته باشید، کارت‌های پشت‌روی تاروت را روی مخمل بچینید و سپس برگردانید تا خوانش شما آشکار شود.', 'Hold a question in mind, choose your face-down Tarot cards onto the velvet cloth, then turn them over to reveal your reading.']],
  ['iching', ['ای‌چینگ', 'I Ching'],
    ['پرسشی در ذهن داشته باشید، سه سکهٔ برنجی کهن را شش بار بیندازید تا شش‌خطی شما ساخته شود و پند کتاب دگرگونی‌ها را بخوانید.', 'Hold a question in mind, toss the three antique brass coins six times to build your hexagram, and read your counsel from the Book of Changes.']],
  ['tahdig', ['آشپزخانهٔ زعفرانی', 'Saffron Kitchen'],
    ['به غذای ایرانی بالا نگاه کنید و سپس مواد درست آن را از سینی انتخاب کنید تا با هم بپزیم. با آرامش و بدون عجله.', 'Look at the Persian dish at the top, then tap the right ingredients from the pantry tray to cook it together. Take your time.']],
  ['mahjong', ['کاشی ابریشم', 'Silk Tiles'],
    ['دو کاشی ابریشمی هم‌نقش را که لبهٔ آزاد دارند لمس کنید تا از صفحه برداشته شوند. هر وقت خواستید از راهنما کمک بگیرید.', 'Tap two matching silk tiles that have a free edge to clear them from the board. Use a hint whenever you like.']],
  ['carpet', ['قالیبافی شیراز', 'Persian Loom'],
    ['سمت راست قالی ایرانی را طوری ببافید که قرینهٔ رنگ‌های سمت چپ شود. هر خانه را لمس کنید تا نخ آن رنگ شود.', 'Weave the right side of the Persian carpet to mirror the colors on the left side. Tap any square to paint its thread.']],
  ['proverbs', ['ضرب‌المثل‌های شیرین', 'Sweet Proverbs'],
    ['نیمهٔ اول یک ضرب‌المثل آشنای ایرانی را بخوانید و سپس پایان درست آن را انتخاب کنید.', 'Read the first half of a beloved Persian proverb, then choose the ending that completes it.']],
  ['teatable', ['سفرهٔ چای و شیرینی', 'Tea Tray'],
    ['تا هر چقدر دوست دارید به خوراکی‌های سینی چای نگاه کنید، سپس دکمهٔ آماده‌ام را بزنید و حدس بزنید کدام خوراکی زیر دستمال ابریشمی پنهان شده است.', 'Look at the treats on the silver tea tray for as long as you like, then tap Ready and spot which treat was tucked under the silk napkin.']],
  ['pour', ['مرتب کردن', 'Water Sort'],
    ['یک لوله و سپس لوله‌ای خالی یا همرنگ را لمس کنید. هر رنگ را در لولهٔ جداگانه جمع کنید.', 'Tap a tube, then an empty tube or one with the same color on top. Put each color in its own tube.']],
  ['four', ['چهار در خط', 'Four in a Row'],
    ['ستونی را لمس کنید تا مهره بیفتد. چهار مهره را افقی، عمودی یا مورب کنار هم بچینید.', 'Tap a column to drop your piece. Get four in a row across, down or diagonally before the computer does.']],
  ['streams', ['آبیاری', 'Flower Garden'],
    ['روی هر مسیر بزنید تا بچرخد. آب را از چشمه به همهٔ گل‌ها برسانید.', 'Tap a path to turn it. Connect the spring to every flower so the water can flow.']],
  ['sudoku', ['سودوکو', 'Mini Sudoku'],
    ['یک خانهٔ خالی و سپس یک عدد را انتخاب کنید. در هر ردیف، ستون و مربع کوچک عددهای ۱ تا ۴ را فقط یک‌بار بنویسید.', 'Choose a blank square, then a number. Use one to four exactly once in each row, column and little box.']],
  ['maze', ['هزارتو', 'Maze'],
    ['با کلیدهای جهت یا لمس خانهٔ کناری از میان راه‌های باز به مقصد برسید.', 'Tap the arrows or a nearby square to follow the open paths to the goal. You can always go back.']],
  ['slide', ['کاشی‌ها', 'Sliding Tiles'],
    ['روی کاشی کنار جای خالی بزنید. عددها را از چپ به راست مرتب کنید تا جای خالی پایین سمت راست باشد.', 'Tap a tile beside the empty space to slide it. Put the numbers in order from left to right. Leave the bottom right corner empty.']],
  ['reversi', ['ریورسی', 'Reversi'],
    ['با گذاشتن مهره در خانهٔ مشخص‌شده، مهره‌های حریف را بین مهره‌های خود بگیرید و برگردانید. در پایان مهرهٔ بیشتر برنده است.', 'Choose a marked spot to trap and flip pieces between two of yours. Finish with more pieces than the computer.']],
  ['flood', ['رنگ‌آمیزی', 'Color Fill'],
    ['رنگ خانهٔ بالا سمت چپ را با دکمه‌ها تغییر دهید تا به خانه‌های همرنگ وصل شود. همه را یک‌رنگ کنید.', 'Choose a color to change the patch at the top left. Join the matching squares next to it until the whole board is one color.']],
  ['lanterns', ['فانوس‌ها', 'Lanterns'],
    ['هر بار که فانوسی را لمس می‌کنید، خودش و همسایه‌هایش تغییر می‌کنند. همه را روشن کنید.', 'Tap a lantern to switch it and its neighbors on or off. Light them all.']],
  ['boxes', ['نقطه‌بازی', 'Dots & Boxes'],
    ['بین دو نقطه خط بکشید. با بستن هر مربع یک نوبت دیگر دارید. هر کس مربع بیشتری بگیرد برنده است.', 'Join two dots with a line. Finish a box to keep it and take another turn. Win more boxes than the computer.']],
  ...parlorGames, ...fairGames, ...studyGames, ...clubGames,
  ...pathsGames, ...pierGames, ...royalGames, ...catsGames,
].map(([id, title, help]) => ({id, title, help}));

// Reading rooms have nothing to win, so they show no level and no restart.
export const rooms = new Set(['hafez', 'avalon', 'khayyam', 'rumi', 'tarot', 'iching']);

// Newly added games carry a golden badge until opened once.
export const newGames = new Set(['hafez', 'avalon', 'khayyam', 'rumi', 'tarot', 'iching', 'tahdig', 'mahjong', 'carpet', 'proverbs', 'teatable']);

// Each game belongs to one shelf. The full library follows the order above.
export const shelves = [
  ['cards',['ورق','Cards'],'avalon tarot solitaire freecell spider pyramid pairs hearts spades colors'],
  ['arcade',['سرگرمی','Arcade'],'bounce teatable orchard flutter stack roll clouds fruit sand catch chimes echo balloons sails orbit rally pockets curls football bullseye'],
  ['puzzles',['معما','Puzzles'],'nonogram shiraz tahdig mahjong carpet pour streams maze slide flood lanterns paint shapes safe regions bridges wires loops stars locks frogs pegs escape pointers spools harbor cats'],
  ['numbers',['عددها','Numbers'],'sudoku doubles chain cages sums matchnum towers binary balance'],
  ['board',['رومیزی','Board games'],'four reversi boxes royal chess gammon noughts draughts sow dice bones race capture knights queens mill'],
  ['words',['واژه‌ها','Words'],'hafez khayyam rumi iching proverbs letters guess finder jumble portraits'],
].map(([id,name,items])=>({id,name,items:items.split(' ')}));

// Index both languages regardless of the current reading direction. Keep
// common names separate so a match can't span two unrelated titles.
const aliases = {
  shiraz: ['match 3','match three','candy crush','saffron','pomegranate','سه تایی','زعفران','انار'],
  hafez: ['fal','fal e hafez','fale hafez','divan','poetry','poet','poem','ghazal','حافظ','دیوان','شعر','غزل','فال'],
  avalon: ['arthur','king arthur','merlin','tarot','oracle','three cards','spread','آوالون','آرتور','مرلین','کارت'],
  khayyam: ['omar','khayyam','rubaiyat','astrolabe','nishapur','quatrain','poetry','خیام','عمر خیام','رباعیات','اسطرلاب','نیشابور'],
  rumi: ['rumi','mowlana','molana','mawlana','mevlana','shams','masnavi','mathnawi','konya','sama','ney','poetry','poet','مولانا','مولوی','رومی','شمس','مثنوی','سماع','قونیه'],
  tarot: ['tarot','classical tarot','arcana','major arcana','minor arcana','spread','reversals','oracle','تاروت','کارت تاروت','فال تاروت','رازهای بزرگ'],
  iching: ['iching','i ching','yijing','book of changes','hexagram','trigram','coins','tao','oracle','ای چینگ','ایی چینگ','کتاب دگرگونی ها','شش خطی','سکه'],
  tahdig: ['tahdig','saffron','kitchen','cooking','recipe','persian food','ghormeh sabzi','fesenjan','ته‌دیگ','ته دیگ','آشپزی','زعفران','قرمه سبزی','فسنجان'],
  mahjong: ['mahjong','mahjongg','silk','matching','tiles','ماجونگ','کاشی','ابریشم','جفت'],
  carpet: ['carpet','rug','loom','weaving','mirror','symmetry','قالی','قالیبافی','فرش','بافندگی','قرینه'],
  proverbs: ['proverbs','proverb','sayings','idioms','wisdom','ضرب المثل','ضرب‌المثل','مثل','پند','حکمت'],
  teatable: ['tea','tea tray','teatable','tea table','sweets','treats','chai','چای','سینی چای','شیرینی','سفره'],
  // Iranian players know Hearts as Bi-del. Pasur is a different game, kept only as a search word.
  hearts: ['bidel','bi del','بی دل','بیدل','دل‌ها','دل ها','دل'],
  solitaire: ['klondike','patience','سالیتر','پاسور','پاسور تک‌نفره','فال ورق','ورق'],
  noughts: ['noughts and crosses','tic tac toe'],
  four: ['4 in a row','connect four','connect 4'],
  boxes: ['dots and boxes'], draughts: ['draughts'], pockets: ['billiards'],
  solitaire: ['klondike'], slide: ['sliding puzzle'], bounce: ['brick breaker'],
};
const searchKey = text => normalized(text)
  .replace(/[۰-۹٠-٩]/g, digit => digit.charCodeAt(0) % 16)
  .replace(/ى/g,'ی');
const titles = new Map(games.map(({id,title}) => [id, [...title, ...(aliases[id] || [])].map(searchKey)]));
export function searchGames(list, query) {
  const term = searchKey(query);
  if (!term) return list;
  const matches = shelves.find(s => s.name.some(name => searchKey(name) === term));
  const exact = [], partial = [];
  for (const game of list) {
    const names = titles.get(game.id);
    if (names.includes(term)) exact.push(game);
    else if (names.some(name => name.includes(term)) || matches?.items.includes(game.id)) partial.push(game);
  }
  return [...exact, ...partial];
}
