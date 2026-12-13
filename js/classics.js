import * as english from './classics-en.js';
import { sets, vocabulary } from './everyday.js';
import { alphabet, clues, mix } from './puzzles.js';

// A finite house word list shared by three games. No network or typed input.
// A pair of players may agree to accept an extra word on their own board.
const racks = `
گلستان زمستان تابستان بهارستان دبستان دبیرستان دوستان گلخانه گلکاری باغبانی
گلدانی گلابی انارستان گردنبند انگشتر ماهیگیر دریانورد ناخدا کشتی مسافرت
هواپیما فرودگاه چمدان جهانگرد گردشگر مسافر بندرگاه رستوران آشپزخانه شیرینی
پرتقال نارنگی زعفران تهدیگ برنج دارچین زرشک بادمجان لیموترش سماور
استکان صبحانه ناهار شامگاه دوربین سینما نمایش ستاره آسمان خورشید
بارانی زمینی پرستار بیمار پزشک درمان بیمارستان زندگی خانواده پرنده
پروانه قناری بلبل پیانو آهنگ ترانه خواننده نوازنده موسیقی بیلیارد
کفشدوز فروشگاه بازار ساحل مرجان شنزار کوهستان جنگل چشمه مهتاب
`
  .trim()
  .split(/\s+/)
  .filter((w) => w.length <= 7);
const words = `
آباد آبان آبی آتش آرد آرام آرامش آرزو آرش آسمان آهن آهنگ آواز آهو آینه آوا آفتاب آزاد
ابر اتاق ادب اسم اسب امید ایران آدم ایوان ابرو اجاق اجازه اردک ارمغان اشک اشاره امان امام امروز امشب امور انگور انار اندام انسان اندازه اندک انتها اول این ایران ایمان ایشان ابرها افسانه استاد انبار امیر اسیر افسر انگشت اوج ابر
باد بار بال بام بان بافت باغ باب باز بازار بازی باخت باران بانو بالا برگ برف برق برنج برند بره برادر بچه بخش بخت بذر بدن بدی برش بوس بوی بید بین بینی بیت بند برگشت بست بسته بلبل بلند بنفش بهار بهشت بهمن بیمار بیست بیش بود بودن بیل بستر بزرگ باغبان ببر برد بردن بشقاب بلا بلبلی بندر بادمجان باریک بهانه بهانه بابا بهتر بادام بردار برنا باربر برکت بندگی بوت باران
پاک پارس پارک پدر پنجره پله پول پوست پست پرش پری پره پرده پاره پلو پیاز پارچه پستان پسته پنبه پیام پنیر پویا پارو پشت پیر پیش پسر پدران پیک پلیس پرواز پاشنه پاسخ پناه پرستاری پرستو پاداش پادشاه پایین پایتخت پروین پیمان پنجم پنج پرتقال
تار تاب تاس تاج تند تبریز ترش تازه تکان تکه ترس تپه تیم توپ تیر توت تنه تنور ترانه تهران تهی تماشا تمام تنبل تنها تاریخ تمرین تنفس تصویر توری تالار تنش توان تاوان تیره تراز ترازو تبر توانست تخت تنگ ترمه تشنه تولد
جان جام جای جارو جاده جوان جهان جواب جور جوی جنگ جنگل جیب جلو جمله جمع جعبه جشن جایزه جنوب جمهوری جمعه جانور جسم
چای چمن چوب چهره چاره چشمه چشم چرخ چیپس چنگ چراغ چاه چیز چادر چتر چسب چهار چانه
حال حالت حیاط چشم حنا حوض حسرت حساب حرف حلقه حرکت هنر حلیم حسن حجم حاصل حاضر
خانه خواهر خاله خواب خنده خوان خوب خوش خود خدا خبر خرس خیره خاک خشک خیس خون خرما خیار خرد خرید خریدار آخر خرگوش خواستن خسته خالی خیال خوراک خامه خمیر خزان
دار دال دام دان داد دانه دانش دانشگاه داغ دست دسته درخت درس دریا دور دیر دود دیده دندان دولت دوست دشمن دعا دستور دهان درد دیوان دلبر دیشب دختر دیگر دنیا دوش دامن دایی داداش دکان دماغ دلدار دشت دشت دوازده دلپذیر دین داستان دلیر دفتر درست دید دیدن دلگرم دادگاه دیوار داخل دکتر دختران دلیل درمان دارو دلشاد دوم دانا دوری دارا درآمد
راه راز رام ران رقص رنگ روز رود روح رای ریز ریش رویا رسیدن ریشه رفت رفتن رخت رسم راست روشن رایانه روان راحت روی روزی روزگار روزنامه رها روباه روبان روسری رستوران رودخانه رادیو رشته راستی رسید رسوا رعد رنج ریحان ریال رشت راس راننده
زنانه زبان زمین زرد زنگ زمان زور زیبا زندگی زنده زود زنبور زیر سبز زمستان زین زخم زاده زیاد زیور زنجیر زرافه زابل
سار سال ساز سنگ سهند سود سیب سیر سوار سوال سفر سلام سایه ساعت سفید سیاه سبزی سبد سینه سرخ سرما سکه سگ سوز سان ساده سرد سیل ساک سبز سوت ساق ساقه سالم سمنو سیما سین سما سماور سحر سبب سارا سرای سرا سرود سری سیراب سینی سکوت ساندویچ ستاره سرزمین سفره سپر سپید سراغ سرباز سلامتی سنگین ستایش
شاد شام شیر شال شهر شیشه شکر شانه شور شمع شمال شروع شادی شبنم شعر شاید شنیدن شما شوهر شاه شش شدن شیرین شربت شناس شادمان شنا شاهی شتر شنوا شلوار شاخه شکار شاداب شاگرد شناگر شاهد شجاع شطرنج
صبح صدا صورت صندلی صبر صدف صنعت صدای صحنه صلح صابون صاحب صحرای صحرا صاف صفا صادق
طلا طوطی طالب طلب طعم طناب طاق عطر عمر عمل عسل عزیز علم عروس عید عینک عشق عادت عکس عمو عمه عادل عقل عالی عالم غذا غروب غاز
فرد فرش فصل فکر فال فیل فیلم فرهاد فروش فنجان فردا فرمان ورزش فرود فامیل فندق فریاد فرصت فراز فرار
قلب قند قلم قهر قایق قهوه قوری قرمز قصر قیمت قدیم قدم قصه قرن قوانین قناری قطار قفس قاشق
کار کارت کاج کاش کام کامل کاسه کوه کاه کود کیف کتاب کودک کشور کلاه کبوتر کنار کمر کلید کلاس کلام کرم کره کوچک کوچه کفش کاغذ کنید کند کویر کدو کدام کباب کیک کوتاه کفگیر کهنه کردن کاشت کوک کوچه کمان کمک کیش کابل کیوان
گلستان گاز گام گاو گوش گریه گیسو گران گنج گلدان گلاب گلبرگ گوسفند گربه گندم گردو گوجه گردش گرم گروه گرسنه گور گیلان گاهی گمان گفته گرفتن گشت گونه گلشن گلزار گلایه گره گاه گرد
لال لالایی لاله لبخند لذت لباس لبه لیمو لانه لیوان لازم لوازم لای لواش لجباز لوله لنگ لاغر لیلا لندن لمس لنگر
مادر مار ماه مال ماهی مرد میز موز موش مرغ موی مهر مهم مهمان مردم منو مسجد منزل ماند ماندن مریم میدان مدرسه ماشین مثل ملکه میوه موج مرز مات مسابقه مادران میل مینا میخ مژده مداد مروارید مخصوص مرجان مرگ مزار مسکن مثال مانا میدان مایه ماما مغز مکتب مترو ماست مرداد مست نام مادران محبت مهربان مورد مدرن
نان نام نور ناز نوا نیم نیک ناب نانوا نرم نفس نقش نوش نشان نمک ناهار نامه نیاز نوک نگین نان شیرین نیمه نیا نوه نخست نوبت نار نسترن نرگس نارنج نسیم نزدیک نیز نقد نقره نخود نگار نگاه نگاهبان نوشت نوشتن نیست نادر نبات نهنگ نخل نوید نگران نیرو
ورزش وزن وطن وقت ونک واژه وسایل ولی وارد ویژه وسیله وعده ونکوور وسط وضع وجود
هوا هفت هشت هزار همراه همه هنر هنرمند هرگز هند هلو هندوانه هسته هست همیشه هدف هنوز هتل هفته هدیه همسایه همسر همکار هوش هویج هیزم هما هلال
یاد یار یاس یخچال یکی یلدا یاری یکتا یزد یادگار یاقوت یونان یکشنبه یاران
`;
const lexicon = [
  ...new Set([
    ...Object.keys(clues),
    ...racks,
    ...words.trim().split(/\s+/),
    ...vocabulary.map(([s]) => s),
  ]),
].filter((w) => w.length >= 3 && w.length <= 7 && [...w].every((c) => alphabet.includes(c)));
const latin = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const libraries = [
  { lexicon, racks, extra: [...'سانرمکبتردیالونش'] },
  { lexicon: english.lexicon, racks: english.racks, extra: [...'AEIOUTRSNLDTSEAR'] },
].map((library) => ({
  ...library,
  small: library.lexicon.filter((word) => word.length === 3),
  four: library.lexicon.filter((word) => word.length === 4),
  cache: new Map(),
}));
const fit = (word, letters) => {
  const pool = letters.slice(),
    path = [];
  for (const c of word) {
    const i = pool.indexOf(c);
    if (i < 0) return null;
    pool[i] = '';
    path.push(i);
  }
  return path;
};
export function adjacent(i, j) {
  return i !== j && Math.abs((i % 4) - (j % 4)) <= 1 && Math.abs((i >> 2) - (j >> 2)) <= 1;
}
function trace(word, letters, path = []) {
  if (word.length === path.length) return path;
  for (let i = 0; i < 16; i++) {
    if (letters[i] !== word[path.length] || path.includes(i) || (path.length && !adjacent(i, path.at(-1))))
      continue;
    const rest = trace(word, letters, [...path, i]);
    if (rest) return rest;
  }
  return null;
}

export function wordBoard(mode, round, en = false) {
  const { cache, racks, extra, four, lexicon } = libraries[+en];
  if (cache.get(mode)?.round === round) return cache.get(mode);
  const trail = mode === 'trail';
  const seed = round * 173 + (mode === 'duet' ? 8803 : 929);
  let best;
  for (let t = 0; t < 16; t++) {
    const n = seed + 97 * t;
    const base = racks[round % racks.length];
    const letters = trail
      ? mix(four, n)
          .slice(0, 4)
          .flatMap((w, i) => (i % 2 ? [...w].reverse() : [...w]))
      : mix([...base, ...mix(extra, n)].slice(0, 7), n * 17);
    const solutions = lexicon
      .filter((w) => letters.includes(w[0]))
      .flatMap((word) => {
        const path = trail ? trace(word, letters) : fit(word, letters);
        return path ? [{ word, path }] : [];
      })
      .sort((a, b) => b.word.length - a.word.length);
    if (!best || best.solutions.length < solutions.length) best = { round, letters, solutions };
    if (best.solutions.length >= 14 || (!trail && base.length === 7)) break;
  }
  // A future list change should never strand a player short of the target.
  if (round && best.solutions.length < 6) return wordBoard(mode, 0, en);
  cache.set(mode, best);
  return best;
}

export function newBoard(round = 0) {
  return { round, path: [], found: [], points: [0, 0], turn: 0 };
}
export function playBoard(mode, g, action, en = false) {
  if (g.done) return;
  const { letters, solutions } = wordBoard(mode, g.round, en);
  const duel = mode === 'duet';
  const word = g.path.map((i) => letters[i]).join('');
  if (action === 'accept' && !g.ask) return;
  g.ask = false;
  g.notice = null;
  if (typeof action === 'number') {
    if (action === g.path.at(-1)) g.path.pop();
    else if (
      !g.path.includes(action) &&
      letters[action] &&
      g.path.length < 7 &&
      (mode !== 'trail' || !g.path.length || adjacent(action, g.path.at(-1)))
    )
      g.path.push(action);
    return;
  }
  if (action === 'undo') {
    g.path.pop();
    return;
  }
  if (action === 'clear') {
    g.path = [];
    return;
  }
  if (action === 'finish' && !duel) {
    g.done = true;
    return;
  }
  if (action === 'hint' && !duel) {
    const next = solutions.find(
      (s) => !g.found.includes(s.word) && s.path.slice(0, g.path.length).every((x, i) => x === g.path[i]),
    );
    if (next && next.word === word) {
      g.notice = 'ready';
      return;
    }
    if (next) g.path.push(next.path[g.path.length]);
    else g.path = [solutions.find((s) => !g.found.includes(s.word)).path[0]];
    return;
  }
  if (action === 'pass' && duel) {
    g.path = [];
    g.turn++;
  } else if ((action === 'check' || action === 'accept') && word.length >= 3) {
    if (g.found.includes(word)) {
      g.notice = 'repeat';
      return;
    }
    if (!solutions.some((s) => s.word === word) && action !== 'accept') {
      g.ask = duel;
      g.notice = 'outside';
      return;
    }
    g.found.push(word);
    if (duel) {
      g.points[g.turn % 2] += word.length + (g.path.includes(g.turn % 7) ? 2 : 0);
      g.turn++;
    }
    g.path = [];
  }
  g.done = duel ? g.turn >= 6 : g.found.length === solutions.length;
}

// Find a four-step route, keeping branches so other valid solutions work too.
const differs = (w, v) => [...w].filter((c, i) => c !== v[i]).length === 1;
function prepareRoutes(small) {
  const neighbours = new Map(small.map((w) => [w, small.filter((v) => differs(w, v))]));
  const routes = small
    .map((goal) => {
      const distance = new Map([[goal, 0]]);
      let row = [goal];
      for (let d = 1; d <= 4; d++) {
        row = [...new Set(row.flatMap((w) => neighbours.get(w)).filter((w) => !distance.has(w)))];
        row.forEach((w) => distance.set(w, d));
      }
      return { goal, distance, row: row.filter((w) => neighbours.get(w).length >= 3) };
    })
    .filter((r) => r.row.length);
  return { routes, neighbours };
}
export function ladder(g, en = false) {
  const library = libraries[+en];
  const { routes, neighbours } = (library.ladders ??= prepareRoutes(library.small));
  const { goal, row, distance } = routes[g.round % routes.length];
  const start = mix(row, 352 + g.round * 79)[0];
  const current = g.steps.at(-1) || start;
  const choices = mix(
    neighbours.get(current).filter((w) => w !== start && !g.steps.includes(w)),
    g.round + g.steps.length * 47,
  );
  const tip = choices.find((w) => distance.get(w) === distance.get(current) - 1);
  const options = mix(
    [...new Set([tip, ...choices].filter(Boolean))].slice(0, 6),
    g.round + 832 * g.steps.length,
  );
  return { goal, start, current, tip, options, done: current === goal };
}
export function playLadder(g, action, en = false) {
  const { options, done } = ladder(g, en);
  if (done) return;
  g.hint = false;
  if (action === 'undo') g.steps.pop();
  else if (action === 'hint') g.hint = true;
  else if (g.steps.length < 4 && options.includes(action)) g.steps.push(action);
}

// Short traditional sayings. A number always stands for the same letter.
const sayings = `
ماهی را هر وقت از آب بگیری تازه است
هر گلی بویی دارد
جوینده یابنده است
سحرخیز باش تا کامروا شوی
کار نیکو کردن از پر کردن است
خواستن توانستن است
یک دست صدا ندارد
از تو حرکت از خدا برکت
دور از چشم دور از دل
هر که بامش بیش برفش بیشتر
با یک گل بهار نمی‌شود
باد آورده را باد می‌برد
قطره قطره جمع گردد وانگهی دریا شود
هر سخن جایی و هر نکته مکانی دارد
هر گردی گردو نیست
آشپز که دو تا شد آش یا شور است یا بی‌نمک
درخت هر چه پربارتر افتاده‌تر
جوجه را آخر پاییز می‌شمارند
نابرده رنج گنج میسر نمی‌شود
خنده بر هر درد بی‌درمان دواست
هر چیزی به جای خویش نیکوست
بار کج به منزل نمی‌رسد
آفتاب پشت ابر نمی‌ماند
با زبان خوش مار را از سوراخ بیرون می‌کشند
کوه به کوه نمی‌رسد آدم به آدم می‌رسد
جلوی ضرر را هر وقت بگیری منفعت است
آب در کوزه و ما تشنه لبان می‌گردیم
از دل برود هر آن که از دیده برفت
سالی که نکوست از بهارش پیداست
مرغ همسایه غاز است
عاقبت جوینده یابنده بود
هنر نزد ایرانیان است و بس
دو صد گفته چون نیم کردار نیست
سنگ بزرگ نشانه نزدن است
گل بی خار نیست
دیوار موش دارد موش هم گوش
هر چه کنی به خود کنی
شاهنامه آخرش خوش است
نرود میخ آهنین در سنگ
از این ستون تا آن ستون فرج است
`
  .replaceAll('\u200c', '')
  .trim()
  .split('\n');
export function cipher(round, en = false) {
  const list = en ? english.sayings : sayings;
  const phrase = list[round % list.length];
  const letters = mix([...new Set(phrase.replaceAll(' ', ''))], round * 929 + 78);
  const keys = (en ? latin : alphabet).filter((c) => letters.includes(c));
  return { phrase, letters, keys };
}
export function playCipher(g, action, en = false) {
  const { letters } = cipher(g.round, en);
  if (g.done) return;
  if (typeof action === 'number') {
    g.at = action;
    g.miss = false;
    return;
  }
  if (action === 'undo') {
    delete g.map[g.at];
    return;
  }
  if (action === 'check') {
    for (const [i, c] of letters.entries())
      if (g.map[i] !== c) {
        g.at = i;
        g.miss = true;
        return;
      }
    g.done = true;
    return;
  }
  const c = action === 'hint' ? letters[g.at] : action;
  if (!letters.includes(c)) return;
  for (const i in g.map) if (g.map[i] === c) delete g.map[i];
  g.map[g.at] = c;
  g.miss = false;
  const next = letters.findIndex((_, i) => !g.map[i]);
  if (next !== -1) g.at = next;
}

// Keep the original Persian shuffle. The English deck uses English examples
// with the answer blanked out, never an English answer over a Persian keypad.
const mystery = mix(
  vocabulary.filter(([w]) => w.length >= 5 && w.length <= 9 && [...w].every((c) => alphabet.includes(c))),
  193,
);
const englishMystery = mix(
  vocabulary.filter(([, label]) => /^[a-z]{5,9}$/i.test(label)),
  193,
);
const dolphin = englishMystery.findIndex(([, label]) => label === 'Dolphin');
if (dolphin > 0) englishMystery.unshift(...englishMystery.splice(dolphin, 1));

export function covered(round, en = false) {
  const deck = en ? englishMystery : mystery;
  const card = deck[round % deck.length];
  const [fa, label, , example] = card;
  const word = en ? label.toUpperCase() : fa;
  const clue = en
    ? example.replace(new RegExp(label, 'gi'), '____')
    : (clues[fa] ?? sets[Math.floor(vocabulary.indexOf(card) / 6)].title[0]);
  const letters = en ? latin : alphabet;
  const keys = mix(
    [...new Set([...word, ...mix(letters, round + 241)])].slice(0, 20),
    round * 153 + 21,
  ).sort((a, b) => letters.indexOf(a) - letters.indexOf(b));
  return { word, en: label, fa, clue, keys };
}
export function playCovered(g, c, en = false) {
  const { word, keys } = covered(g.round, en);
  if (c === 'hint') c = [...word].find((k) => !g.used.includes(k));
  if (!keys.includes(c) || g.used.includes(c)) return;
  g.used += c;
  if (!word.includes(c)) g.misses++;
  g.done = [...word].every((k) => g.used.includes(k));
}
