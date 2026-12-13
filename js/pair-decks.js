import { groups } from './chapters.js';
import { shuffle } from './ui.js';

export const matchSizes = [8, 12, 16, 24, 30];

// Stable negative IDs belong solely to the shoe shop. A saved deal stays playable
// as the word catalogue grows. Each drawing is a self-contained, mirrorable tile.
function shoe(fa, en, light, color, dark, drawing) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <defs>
      <linearGradient id="leather" x1="0" x2=".35" y2="1">
        <stop stop-color="${light}"/><stop offset=".55" stop-color="${color}"/>
        <stop offset="1" stop-color="${dark}"/>
      </linearGradient>
      <linearGradient id="trim" x1=".3" x2=".5" y2="1">
        <stop stop-color="#fffbd9"/><stop offset=".53" stop-color="#ffcc6f"/>
        <stop offset="1" stop-color="#a95824"/>
      </linearGradient>
    </defs>
    <g stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" stroke="${dark}" fill="url(#leather)">
      ${drawing}
    </g>
  </svg>`;
  return [fa, en, 'data:image/svg+xml,' + encodeURIComponent(svg)];
}

export const pairShoes = {
  [-1]: shoe(
    'کفش اسکیت چرخ‌دار',
    'Roller skate',
    '#a3f8df',
    '#009d9a',
    '#044254',
    `
    <path fill="#574063" d="M18 60h67v10l-5 8H20z"/>
    <g fill="#ed4f42" stroke="#963533">
      <circle cx="30" cy="78" r="12"/><circle cx="72" cy="78" r="12"/>
      <circle cx="30" cy="78" r="5" fill="#ffdb6e"/><circle cx="72" cy="78" r="5" fill="#ffdb6e"/>
    </g>
    <path d="M12 16Q30 22 45 10L57 39Q62 45 81 47Q94 49 90 62Q49 69 13 63Q9 51 12 39Z"/>
    <path fill="#fff0c8" d="M11 16Q29 18 46 8L49 16Q33 26 12 24ZM11 58Q48 63 90 56L91 64Q58 72 12 66Z"/>
    <path fill="#ffc64c" d="M28 29L32 37L42 38L35 44L37 54L28 49L20 54L22 44L15 38L25 37Z"/>
    <path fill="none" stroke="#fffadf" stroke-width="4" d="M49 22l-9 4m12 3l-9 4m12 3l-9 4m16 2l-8 6"/>
  `,
  ),
  [-2]: shoe(
    'کفش نوک‌برگشته',
    'Curled slipper',
    '#ffe685',
    '#f5a51d',
    '#923608',
    `
    <path fill="#8c3421" d="M7 54Q13 35 54 46L44 71L9 68Z"/>
    <path d="M7 52Q27 62 48 37Q54 51 71 45Q90 39 79 21C105 25 98 59 73 72Q56 81 10 69Z"/>
    <path fill="url(#trim)" d="M9 64Q76 82 94 40Q86 87 10 72Z"/>
    <path fill="none" stroke="#fff6b9" stroke-width="3" d="M10 52Q28 62 48 37Q55 52 75 44"/>
    <path fill="#087381" d="M51 42L57 50L67 54L58 59L53 68L47 60L37 56L46 51Z"/>
    <circle fill="#fffccf" cx="52" cy="55" r="4"/>
    <circle fill="#c83824" cx="78" cy="21" r="7"/>
  `,
  ),
  [-3]: shoe(
    'کفش باله',
    'Pointe shoe',
    '#ffe7e1',
    '#ef82a3',
    '#983350',
    `
    <path d="M22 60Q31 23 56 15Q74 9 83 22C89 35 60 68 49 90L30 89Z"/>
    <path fill="#983350" d="M32 59C35 42 57 18 69 22C83 28 56 59 44 71Z"/>
    <path fill="#f6b2bd" d="M28 55Q36 62 50 62L45 72Q36 71 25 63M31 46L74 46L66 55L28 54Z"/>
    <path fill="#ffced3" d="M51 20Q49 32 81 42L74 51Q38 39 41 27ZM25 72Q51 65 72 24L80 30Q58 74 27 80Z"/>
    <path d="M49 27C8 27 15 -1 32 10Q44 14 49 27C61 -4 84 16 49 27Z"/>
    <path stroke="#fff8ec" stroke-width="3" fill="none" d="M33 82L44 84M23 22Q16 13 26 13"/>
  `,
  ),
  [-4]: shoe(
    'کفش چوبی',
    'Wooden clog',
    '#a4ddff',
    '#3964cb',
    '#132a67',
    `
    <path fill="url(#trim)" d="M9 55L92 57L88 71Q57 83 33 69L24 73L9 70Z"/>
    <path d="M9 57Q7 45 15 37C28 42 43 31 54 24Q59 33 75 36Q97 39 92 60Q65 72 9 57Z"/>
    <path fill="#172558" d="M14 37Q19 22 54 24Q35 45 14 37Z"/>
    <path fill="none" stroke="#fffbd9" stroke-width="3" d="M12 38Q26 47 54 24M12 53Q62 67 88 56"/>
    <path fill="#74cf93" d="M53 56Q31 54 31 44Q47 43 53 56Q59 42 75 43Q68 56 53 56Z"/>
    <path fill="#f64a4d" stroke="#fff5a2" d="M51 48Q42 46 44 34L50 38L54 31L58 38L64 34Q64 50 51 48Z"/>
  `,
  ),
  [-5]: shoe(
    'چکمهٔ کابویی',
    'Cowboy boot',
    '#efa665',
    '#a95122',
    '#4d241c',
    `
    <path fill="#4d291f" d="M15 72L93 75L89 83Q73 94 33 80L31 90H14Z"/>
    <path d="M9 11Q24 5 37 19Q43 7 58 9L48 52Q54 65 76 67Q93 66 94 80Q74 87 44 78Q38 74 14 76L17 53Z"/>
    <path fill="#227b75" d="M12 14Q28 12 36 24Q44 12 54 12L49 36L34 53L17 36Z"/>
    <path fill="none" stroke="#ffcc79" stroke-width="2.6" d="M15 19Q28 18 35 31Q42 19 51 17M18 39L34 56L49 38M17 68Q28 57 39 65Q60 80 77 73"/>
    <path fill="url(#trim)" d="M34 26L38 33L45 34L39 39L40 46L34 42L27 46L29 39L23 34L31 33Z"/>
  `,
  ),
  [-6]: shoe(
    'دمپایی لاانگشتی',
    'Flip-flop',
    '#dbcaff',
    '#9368ca',
    '#432071',
    `
    <path d="M14 66C35 47 26 11 62 9C95 6 95 37 74 53Q59 63 48 81C32 111 1 87 14 66Z"/>
    <path fill="#ceb3ee" d="M17 68Q28 54 34 33L70 50Q52 63 44 79C29 99 6 86 17 68Z"/>
    <path fill="none" stroke="#fff9f4" stroke-width="8" d="M26 55Q30 33 64 28Q68 38 58 61"/>
    <path fill="#ff7460" stroke="#c93d4d" d="M64 20C62 4 81 12 72 24C89 16 88 38 72 31C83 46 63 51 64 35C56 50 43 33 56 29C39 26 54 10 64 20Z"/>
    <circle fill="#ffe070" cx="64" cy="27" r="6"/>
  `,
  ),
  [-7]: shoe(
    'کتانی ساق‌دار',
    'High-top',
    '#ff9793',
    '#d32b33',
    '#76142a',
    `
    <path d="M8 62L14 23Q30 24 47 16L60 42Q71 50 83 52L91 67L12 74Z"/>
    <path fill="#fff9ed" d="M7 62Q49 67 92 60L94 72Q57 83 7 75Z"/>
    <path fill="#fff9ed" d="M62 64Q64 49 76 50Q96 49 92 61Z"/>
    <path fill="none" stroke="#fff0db" stroke-width="3.3" d="M49 25L41 30M52 31L44 36M55 37L47 42M59 43L52 48M65 47L58 53"/>
    <circle fill="#fff8e9" cx="28" cy="44" r="13"/>
    <path fill="#284272" stroke="none" d="M28 33L31 40L39 41L33 46L35 54L28 49L21 54L23 46L17 41L25 40Z"/>
    <path fill="none" d="M10 69Q50 74 91 67"/>
  `,
  ),
};

// Start each board with an illustration from its own edition. Keep the
// familiar eight pairs on smaller boards and add the new designs to big ones.
export function dealPairs(size, isSample) {
  if (!matchSizes.includes(size)) throw new RangeError('Unsupported board size');
  const [first, ...others] = shuffle(groups[3]);
  const extras = isSample ? [94, 97, 100, 117] : [106, 107, 108, 260];
  const bigger = isSample ? [88, 89, 91, 92, 95, 99, 112] : Object.keys(pairShoes).map(Number);
  const pool = [...others, ...extras, ...(size > 16 ? bigger : [])];
  const ids = [first, ...shuffle(pool).slice(0, size / 2 - 1)];
  return shuffle(ids.flatMap((id) => [id, id]));
}
