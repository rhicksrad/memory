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

// Each game belongs to one shelf. The full library follows the order above.
export const shelves = [
  ['cards',['ورق','Cards'],'solitaire freecell spider pyramid pairs hearts spades colors'],
  ['arcade',['سرگرمی','Arcade'],'bounce orchard flutter stack roll clouds fruit sand catch chimes echo balloons sails orbit rally pockets curls football bullseye'],
  ['puzzles',['معما','Puzzles'],'nonogram shiraz pour streams maze slide flood lanterns paint shapes safe regions bridges wires loops stars locks frogs pegs escape pointers spools harbor cats'],
  ['numbers',['عددها','Numbers'],'sudoku doubles chain cages sums matchnum towers binary balance'],
  ['board',['رومیزی','Board games'],'four reversi boxes royal chess gammon noughts draughts sow dice bones race capture knights queens mill'],
  ['words',['واژه‌ها','Words'],'letters guess finder jumble portraits'],
].map(([id,name,items])=>({id,name,items:items.split(' ')}));

// Index both languages regardless of the current reading direction. Keep
// common names separate so a match can't span two unrelated titles.
const aliases = {
  shiraz: ['match 3','match three','candy crush','saffron','pomegranate','سه تایی','زعفران','انار'],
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
