import { first, vocabulary } from './everyday.js';
import { englishHints, farsiHints } from './word-clues.js';

export function wordClue(answer, en) {
  return en ? englishHints[answer] : (clues[answer] ?? farsiHints[answer]);
}

// A stable shuffle keeps a partly solved board in place after a reload.
export function mix(items, seed) {
  const a = items.slice();
  let n = (seed + 91371) >>> 0;
  for (let i = a.length - 1; i > 0; i--) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((n / 4294967296) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const alphabet = Array.from('آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی');
const eligible = vocabulary.flatMap(([fa], i) =>
  [4, 5].includes(fa.length) && [...fa].every((c) => alphabet.includes(c)) ? [i] : [],
);
export const wordCount = eligible.length;
const latin = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const englishWords = vocabulary.flatMap(([, word], i) => (/^[a-z]{4,7}$/i.test(word) ? [i] : []));
export const englishWordCount = englishWords.length;
export function hiddenWord(round, en = false) {
  const words = en ? englishWords : eligible;
  const pool = mix(words, Math.floor(round / words.length) + 73);
  // Both languages open on the same picture and use their own spelling.
  if (en && round < words.length) {
    const start = pool.findIndex((i) => vocabulary[i][1] === 'Dolphin');
    if (start >= 0) [pool[0], pool[start]] = [pool[start], pool[0]];
  }
  const index = pool[round % words.length];
  const answer = en ? vocabulary[index][1].toUpperCase() : vocabulary[index][0];
  const keys = en ? latin : alphabet;
  const letters = [...new Set([...answer, ...mix(keys, round + 257)])].slice(0, 12);
  return {
    id: first + index,
    answer,
    clue: wordClue(answer, en),
    letters: letters.sort((a, b) => keys.indexOf(a) - keys.indexOf(b)),
  };
}

// Spend exact matches first, then each remaining occurrence only once.
export function evaluateGuess(answer, guess) {
  const left = [...answer];
  const marks = [...guess].map((c, i) => {
    if (c !== answer[i]) return 'absent';
    left[i] = null;
    return 'fixed';
  });
  for (let i = 0; i < guess.length; i++) {
    if (marks[i] === 'fixed') continue;
    const at = left.indexOf(guess[i]);
    if (at < 0) continue;
    left[at] = null;
    marks[i] = 'move';
  }
  return marks;
}

export function wordView(game, en = false) {
  const puzzle = hiddenWord(game.round, en);
  const { answer } = puzzle;
  const locked = [...answer].map((_, i) => game.fixed.includes(i));
  const available = [...answer].filter((_, i) => !locked[i]);
  const guess = [...game.input];
  const slots = [...answer].map((letter, i) => (locked[i] ? letter : guess.shift() || ''));
  return { ...puzzle, locked, slots, available, solved: available.length === 0 };
}

export function playLetter(game, action, en = false) {
  const { answer, available, locked, letters, slots, solved } = wordView(game, en);
  if (solved) return;
  if (action === 'hint') {
    if (game.clue) {
      // Keep correctly placed letters, even when a mistake comes before them.
      // Reveal just one more square, and leave the rest for the player.
      const reveal = slots.findIndex((letter, i) => letter !== answer[i]);
      game.fixed = slots.flatMap((letter, i) => (letter === answer[i] || i === reveal ? [i] : []));
      game.input = '';
    }
    game.last = '';
    game.clue = true;
  } else if (action === 'undo') {
    game.input = game.input.slice(0, -1);
    game.last = '';
  } else if (action === 'check' && !slots.includes('')) {
    game.last = slots.join('');
    const marks = evaluateGuess(answer, game.last);
    game.fixed = marks.flatMap((m, i) => (m === 'fixed' ? [i] : []));
    game.used = [...new Set([...game.used, ...game.last])].join('');
    game.input = '';
  } else if (
    letters.includes(action) &&
    game.input.length < available.length &&
    (!game.used.includes(action) || available.includes(action))
  ) {
    game.last = '';
    game.input += action;
  }
}

// Each hand-written family has five candidates. Rotate the omitted word and the
// neighbouring families independently so the same four answers don't recur.
const families = [
  [
    ['پیش از «خانه»', 'Before خانه', 'کتاب آشپز گل بیمار چاپ'],
    ['پس از «دست»', 'After دست', 'کش بند خط ساز مزد'],
    ['پیش از «دار»', 'Before دار', 'پول نام باغ مغازه دام'],
    ['پس از «آب»', 'After آب', 'شار انبار پاش نما میوه'],
    ['پس از «دل»', 'After دل', 'تنگ شاد سوز باز گرم'],
    ['پیش از «گاه»', 'Before گاه', 'دانش فروش کار نمایش خواب'],
    ['پس از «سر»', 'After سر', 'درد بند آشپز باز نخ'],
    ['پیش از «بان»', 'Before بان', 'باغ در نگه دید مرز'],
    ['پس از «هم»', 'After هم', 'سفر کلاس راه صدا زبان'],
    ['پیش از «دان»', 'Before دان', 'قند نمک شمع گل یخ'],
    ['پس از «خوش»', 'After خوش', 'حال بخت رنگ بو خط'],
    ['پس از «بی»', 'After بی', 'قرار خواب صدا نمک گناه'],
    ['پیش از «فروش»', 'Before فروش', 'کفش میوه کتاب سبزی گل'],
    ['پس از «راه»', 'After راه', 'آهن رو بند ساز نما'],
    ['پیش از «ساز»', 'Before ساز', 'ساعت عینک طلا آهنگ فیلم'],
    ['پس از «باز»', 'After باز', 'گشت تاب دید نشر خوانی'],
  ],
  [
    ['سازهای ایرانی', 'Persian instruments', 'تار سنتور کمانچه دف تنبک'],
    ['رشته‌کوه‌ها', 'Mountain ranges', 'البرز زاگرس آلپ هیمالیا آند'],
    ['شیرینی‌های ایرانی', 'Persian sweets', 'گز سوهان باقلوا قطاب زولبیا'],
    ['نام ماه‌های ایرانی', 'Persian months', 'مهر آذر تیر دی بهمن'],
    ['شهرهای ساحلی خزر', 'Caspian cities', 'رامسر انزلی چالوس نوشهر تنکابن'],
    ['سفرهٔ هفت‌سین', 'Haft-sin items', 'سرکه سماق سمنو سنجد سیر'],
    ['شاعران فارسی‌زبان', 'Persian poets', 'حافظ سعدی فردوسی مولوی خیام'],
    ['سکه و پول', 'Currencies', 'ریال دلار یورو پوند لیر'],
    ['خورش‌های ایرانی', 'Persian stews', 'فسنجان قیمه کرفس بامیه بادمجان'],
    ['محله‌های تهران', 'Tehran neighbourhoods', 'تجریش ونک نیاوران دربند الهیه'],
    ['رقص‌های دونفره', 'Partner dances', 'والس تانگو سالسا چاچا رومبا'],
    ['سنگ‌های زینتی', 'Gemstones', 'یاقوت عقیق فیروزه زمرد الماس'],
    ['خوانندگان ایرانی', 'Persian singers', 'هایده حمیرا مهستی گوگوش دلکش'],
    ['جزیره‌های ایران', 'Iranian islands', 'کیش قشم هرمز هنگام خارک'],
    ['پارچه‌ها', 'Fabrics', 'مخمل حریر کتان ساتن ترمه'],
    ['شهرهای کانادا', 'Canadian cities', 'تورنتو ونکوور اتاوا مونترال کلگری'],
  ],
  [
    ['هم نام، هم گل', 'Names and flowers', 'لاله نرگس نسرین یاسمن سوسن'],
    ['رنگ‌هایی از میوه', 'Fruit colours', 'آلبالویی لیمویی هلویی زیتونی پرتقالی'],
    ['در بازی بیلیارد', 'At the pool table', 'چوب گچ توپ میز مثلث'],
    ['در کیف پرستار', 'Nursing supplies', 'باند سرنگ گاز پنبه چسب'],
    ['هم نام، هم پرنده', 'Names and birds', 'هما شاهین پرستو درنا طاووس'],
    ['کنار سماور', 'Tea service', 'استکان نعلبکی قوری قندان سینی'],
    ['در سالن سینما', 'At the cinema', 'پرده بلیت صندلی اکران تماشاگر'],
    ['آنچه می‌دوزیم', 'Sewing details', 'دکمه زیپ آستر جیب یقه'],
    ['در ساحل', 'At the beach', 'صدف ماسه موج مرجان جزر'],
    ['پرندگان آبزی', 'Water birds', 'قو اردک غاز پلیکان مرغابی'],
    ['رنگ‌های میوه‌ای', 'Fruit and colour', 'نارنجی عنابی اناری گیلاسی خرمایی'],
    ['حرکت‌های ورزشی', 'Exercise movements', 'شنا درازونشست اسکات کشش پرش'],
    ['همراه برنج', 'Rice dishes', 'ته‌چین ته‌دیگ کته چلو پلو'],
    ['در فرودگاه', 'At the airport', 'گذرنامه چمدان پرواز باند خلبان'],
    ['ادویه‌های معطر', 'Fragrant spices', 'دارچین زعفران هل زیره زنجبیل'],
    ['بخش‌های یک کفش', 'Parts of a shoe', 'پاشنه کفی رویه زیره پنجه'],
  ],
];

// A deal repeats after every row, relative column offset and omission rotate.
export const linkCount = families[0].length ** 2 * 5;
export function linkPuzzle(round) {
  const groups = families.map((column, i) => {
    const row = (round * [1, 5, 7][i] + Math.floor(round / 16) * i) % column.length;
    const [fa, en, list] = column[row];
    const words = list.split(' ');
    words.splice((Math.floor(round / 16) + row + i) % 5, 1);
    return { title: [fa, en], words };
  });
  return {
    groups,
    order: mix(
      Array.from({ length: 12 }, (_, i) => i),
      round + 36,
    ),
  };
}

export function playLink(game, action, puzzle = linkPuzzle(game.round)) {
  const { order } = puzzle;
  const group = (id) => Math.floor(id / 4);
  if (action === 'hint') {
    const next = [0, 1, 2].find((i) => !game.solved.includes(i));
    // The first hint names a group. More hints supply one tile at a time.
    const partial = game.picks.filter((i) => group(i) === next);
    if (game.clue === next && partial.length < 4)
      partial.push(order.find((i) => group(i) === next && !partial.includes(i)));
    game.picks = partial;
    game.clue = next;
    game.miss = false;
    return;
  }
  if (action === 'check' && game.picks.length === 4) {
    const i = group(game.picks[0]);
    if (game.picks.every((id) => group(id) === i)) {
      game.solved.push(i);
      if (game.clue === i) delete game.clue;
      game.picks = [];
    } else game.miss = true;
    return;
  }
  if (!order.includes(action) || game.solved.includes(group(action))) return;
  if (game.picks.includes(action)) game.picks = game.picks.filter((id) => id !== action);
  else if (game.picks.length < 4) game.picks.push(action);
  else if (game.miss) game.picks = [action];
  else return;
  game.miss = false;
}

// Persian clues use a different description from the illustrated English phrase.
export const clues = {
  صدا: 'آنچه با گوش می‌شنوید',
  آبی: 'رنگ آسمان صاف',
  حنا: 'رنگ گیاهی برای مو و دست',
  سیب: 'میوه‌ای که در هفت‌سین می‌گذارند',
  موز: 'میوه‌ای زرد با پوست ضخیم',
  انگور: 'میوه‌ای که خشک شود کشمش می‌شود',
  انار: 'میوهٔ دانه‌سرخ شب یلدا',
  هلو: 'میوه‌ای با پوست مخملی',
  گیلاس: 'میوه‌ای شبیه آلبالو، ولی شیرین‌تر',
  کیوی: 'میوه‌ای با پوست قهوه‌ای و مغز سبز',
  خیار: 'سبز و ترد، در سالاد شیرازی',
  هویج: 'ریشه‌ای نارنجی برای آب‌گیری',
  پیاز: 'خرد کردنش اشک در می‌آورد',
  سیر: 'بوته‌ای با چند حبه',
  کاهو: 'با سکنجبین می‌چسبد',
  قارچ: 'کلاه دارد و در خاک می‌روید',
  ذرت: 'بلالش را روی آتش می‌پزند',
  نان: 'سنگک و بربری، دو نوع از آن',
  کره: 'روی برنج داغ آب می‌شود',
  پنیر: 'همراه نان و گردو در صبحانه',
  شیر: 'هم نوشیدنی، هم سلطان جنگل',
  عسل: 'سوغات کندو',
  گردو: 'مغز آن شبیه مغز انسان است',
  خرما: 'میوهٔ نخل',
  زیتون: 'میوهٔ معروف رودبار',
  انجیر: 'میوه‌ای شیرین با دانه‌های ریز فراوان',
  کتری: 'آب را در آن جوش می‌آورند',
  قهوه: 'نوشیدنی تلخ و خوش‌عطر',
  قندان: 'کنار استکان، پر از حبه',
  پارچ: 'ظرف دسته‌دار برای ریختن آب',
  بشقاب: 'ظرف تخت سر سفره',
  چنگال: 'همراه قاشق، با چند دندانه',
  کاسه: 'ظرف گود آش',
  وردنه: 'خمیر را با آن پهن می‌کنند',
  ملاقه: 'برای کشیدن سوپ از قابلمه',
  آبکش: 'ظرف سوراخ‌دار برای برنج',
  رنده: 'پنیر را با آن ریز می‌کنند',
  کفگیر: 'برای کشیدن پلو',
  پلوپز: 'دستگاه برقی پخت برنج',
  یخچال: 'جای خنک نگهداری خوراکی‌ها',
  برنج: 'پایهٔ ته‌چین و چلو',
  سالاد: 'مخلوط سبزیجات با چاشنی',
  سوپ: 'پیش‌غذای گرم و آبکی',
  کیک: 'خوراکی شمع‌دار جشن تولد',
  روسری: 'پوشش چهارگوش سر',
  جوراب: 'پوشش پا درون کفش',
  چتر: 'بالای سر زیر باران',
  حوله: 'برای خشک کردن تن',
  شانه: 'هم بخشی از بدن، هم وسیلهٔ مرتب کردن مو',
  آینه: 'تصویر خود را در آن می‌بینید',
  سشوار: 'با باد گرم مو را خشک می‌کند',
  عطر: 'چند قطره برای خوشبویی',
  مسواک: 'برای تمیز کردن دندان‌ها',
  صابون: 'کف می‌کند و دست را تمیز می‌کند',
  شامپو: 'برای شستن مو',
  بالش: 'زیر سر هنگام خواب',
  پتو: 'روانداز گرم شب',
  پنجره: 'راه ورود نور به اتاق',
  پرده: 'جلوی پنجره آویزان می‌شود',
  اتو: 'چروک لباس را صاف می‌کند',
  جارو: 'برای جمع کردن گرد و خاک از زمین',
  سطل: 'ظرف دسته‌دار آب یا زباله',
  اسفنج: 'نرم و پر از سوراخ، برای شستن ظرف',
  آبپاش: 'ظرفی برای آب دادن به گل‌ها',
  رادیو: 'صدا دارد، تصویر ندارد',
  گربه: 'خانگی، سبیل‌دار و اهل خرخر',
  خرگوش: 'گوش‌دراز و هویج‌دوست',
  سنجاب: 'دم پشمالو دارد و فندق جمع می‌کند',
  خرس: 'جانور درشت و عسل‌دوست',
  طوطی: 'پرنده‌ای که حرف تقلید می‌کند',
  جغد: 'پرندهٔ شب‌بیدار',
  اردک: 'پرنده‌ای با نوک پهن و پای پرده‌دار',
  اسب: 'یار سوارکار',
  گاو: 'شیر می‌دهد و نشخوار می‌کند',
  خروس: 'سحرخیزِ تاج‌دار',
  روباه: 'نماد حیله در قصه‌ها',
  گوزن: 'جانوری با شاخ‌های شاخه‌شاخه',
  پاندا: 'خرس سیاه و سفید بامبوخور',
  فیل: 'جانور خرطوم‌دار',
  زرافه: 'بلندگردن آفریقا',
  گورخر: 'شبیه اسب با راه‌راه سیاه و سفید',
  حلزون: 'خانه‌اش را به دوش می‌کشد',
  نهنگ: 'بزرگ‌ترین پستاندار دریا',
  دلفین: 'پستاندار بازیگوش دریا',
  خرچنگ: 'کنار ساحل به پهلو راه می‌رود',
  لاله: 'گل سرخ جام‌مانند',
  نرگس: 'گل خوشبوی سفید با قلب زرد',
  سنبل: 'گل خوشه‌ای سفرهٔ نوروز',
  یاس: 'گل سفید خوش‌عطر حیاط',
  نعناع: 'سبزی معطر روی آش رشته',
  ریحان: 'سبزی معطر کنار کباب',
  شوید: 'سبزی معطر باقالی‌پلو',
  نخل: 'درخت خرما',
  کوه: 'دماوند یکی از آن‌هاست',
  موج: 'در ساحل می‌شکند',
  جزیره: 'خشکی میان آب',
  آبشار: 'جایی که آب از بلندی فرو می‌ریزد',
  ماه: 'هم در آسمان، هم در تقویم',
  ابر: 'باران از آن می‌بارد',
  باران: 'قطره‌های آب از آسمان',
  چمدان: 'همسفرِ پر از لباس',
  نقشه: 'راه‌ها و شهرها را نشان می‌دهد',
  ماشین: 'خودرو به زبان روزمره',
  قطار: 'روی ریل حرکت می‌کند',
  نیمکت: 'جای نشستن در پارک',
  تمشک: 'میوهٔ ریز بوته‌های خاردار جنگل',
  انبه: 'میوهٔ گرمسیری با هستهٔ بزرگ و تخت',
  ماهی: 'همراه سبزی‌پلوی شب عید',
  ماست: 'سفید و لبنی، همراه خیار',
  عدس: 'حبوبات ریز در آش و پلو',
  نخود: 'حبه‌های اصلی حمص',
  مربا: 'میوهٔ پخته با شکر',
  شکلات: 'شیرینی کاکائویی',
  بستنی: 'دسر سرد قیفی',
  بادام: 'مغز کشیده و اشکی آجیل',
  فندق: 'مغز گرد و کوچک آجیل',
  گلدان: 'خانهٔ گل روی طاقچه',
  کتاب: 'دو جلد و برگ‌های فراوان',
  گیتار: 'ساز زهی با شش سیم',
  پیانو: 'ساز با کلیدهای سیاه و سفید',
};

const answers = Object.keys(clues);
const spines = answers.filter((w) => w.length === 5);
export function crossword(round) {
  const centre = mix(spines, 91)[round % spines.length];
  const entries = [{ word: centre, cells: [10, 11, 12, 13, 14] }];
  // Columns count from the right. Alternate the direction of the long spine.
  for (const x of [0, 2, 4]) {
    const choices = mix(answers, (round + 4) * 119 + x * 733).filter(
      (w) => !entries.some((t) => t.word === w) && w.includes(centre[x]),
    );
    for (const word of choices) {
      const cross = [...word].findIndex((c, i) => c === centre[x] && i <= 2 && word.length - i <= 3);
      if (cross < 0) continue;
      entries.push({ word, cells: [...word].map((_, i) => (2 - cross + i) * 5 + x) });
      break;
    }
  }
  return entries.map(({ word, cells }) => ({
    word,
    clue: clues[word],
    across: round % 2 ? word !== centre : word === centre,
    cells: round % 2 ? cells.map((i) => (i % 5) * 5 + Math.floor(i / 5)) : cells,
    bank: mix([...new Set([...word, ...mix(alphabet, round + cells[0] + 47)])].slice(0, 8), round + 61),
  }));
}

export function crossView(game, makeCrossword = crossword) {
  const entries = makeCrossword(game.round);
  const known = Array(25).fill('');
  for (const e of entries)
    e.cells.forEach((i, j) => {
      if (game.fixed.includes(i)) known[i] = e.word[j];
    });
  const entry = entries[game.at];
  const empty = entry.cells.filter((i) => !known[i]);
  const cells = [...known];
  [...game.input].forEach((c, i) => {
    cells[empty[i]] = c;
  });
  const done = entries.every((e) => e.cells.every((i) => known[i]));
  return { entries, entry, cells, empty, done };
}
export function playCross(game, action, makeCrossword = crossword) {
  const { entries, entry, cells, empty, done } = crossView(game, makeCrossword);
  if (done) return;
  const reset = () => {
    game.input = '';
    game.miss = false;
  };
  if (typeof action === 'number') {
    const list = entries
      .map((e, i) => (e.cells.includes(action) && e.cells.some((c) => !game.fixed.includes(c)) ? i : -1))
      .filter((i) => i >= 0);
    const at = list.find((i) => i !== game.at);
    if (at != null) {
      game.at = at;
      reset();
    }
    return;
  }
  if (action === 'undo') {
    game.input = game.input.slice(0, -1);
    game.miss = false;
    return;
  }
  if (action === 'hint') {
    // Keep correct letters in their own squares, even after a gap or a mistake.
    // Reveal only the first unresolved square and leave the rest for the player.
    let revealed = false;
    for (const i of empty) {
      if (cells[i] !== entry.word[entry.cells.indexOf(i)]) {
        if (revealed) continue;
        revealed = true;
      }
      game.fixed.push(i);
    }
  } else if (action === 'check' && empty.length === game.input.length) {
    if (entry.cells.map((i) => cells[i]).join('') !== entry.word) {
      game.miss = true;
      return;
    }
    game.fixed.push(...empty);
  } else {
    if (entry.bank.includes(action)) {
      if (game.miss) reset();
      if (game.input.length < empty.length) game.input += action;
    }
    return;
  }
  reset();
  if (entry.cells.every((i) => game.fixed.includes(i))) {
    const next = entries.findIndex((e) => e.cells.some((i) => !game.fixed.includes(i)));
    if (next >= 0) game.at = next;
  }
}

export function wordSearch(round) {
  const list = mix(answers, round * 79 + 782).slice(0, 5);
  const board = Array(36).fill('');
  const lines = [];
  for (const [idx, word] of list.entries()) {
    const paths = [];
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ])
      for (let i = 0; i < 36; i++) {
        const x = i % 6,
          y = Math.floor(i / 6),
          end = x + dx * (word.length - 1);
        if (end < 0 || end > 5 || y + dy * (word.length - 1) > 5) continue;
        const path = [...word].map((_, j) => i + j * (dx + 6 * dy));
        if (path.every((k, j) => !board[k] || board[k] === word[j])) paths.push(path);
      }
    if (!paths.length) continue;
    const preferred = paths.filter((p) => p[1] - p[0] === [1, 6, 7, 5][idx % 4]);
    const path = mix(preferred.length ? preferred : paths, 73 * round + idx * 153)[0];
    path.forEach((k, j) => (board[k] = word[j]));
    lines.push({ word, path });
  }
  if (lines.length < 5) {
    // A board can get boxed in. Put one word on each of five shuffled rows.
    board.fill('');
    lines.length = 0;
    const rows = mix([0, 1, 2, 3, 4, 5], round + 311);
    for (const [i, word] of list.entries()) {
      const start = 6 * rows[i] + ((round + i) % (7 - word.length));
      const path = [...word].map((c, j) => {
        board[start + j] = c;
        return start + j;
      });
      lines.push({ word, path });
    }
  }
  const pool = mix([...alphabet, ...alphabet], round * 393);
  return { lines, board: board.map((c, i) => c || pool[i]) };
}

export function selectEnd(game, index, puzzle = wordSearch(game.round)) {
  const { board, lines } = puzzle;
  const start = game.start;
  game.hint = false;
  game.miss = false;
  if (start == null) {
    game.start = index;
    return;
  }
  delete game.start;
  if (start === index) return;
  const dx = (index % 6) - (start % 6),
    dy = Math.floor(index / 6) - Math.floor(start / 6);
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (!dx || !dy || Math.abs(dx) === Math.abs(dy)) {
    const path = Array.from(
      { length: steps + 1 },
      (_, i) => start + i * (Math.sign(dx) + 6 * Math.sign(dy)),
    );
    const word = path.map((i) => board[i]).join('');
    const n = lines.findIndex((l) => l.word === word || l.word === [...word].reverse().join(''));
    if (n >= 0) {
      game.found[n] = path;
      return;
    }
  }
  game.miss = true;
}
