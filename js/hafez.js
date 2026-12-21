import { h } from './ui.js';
import { HAFEZ_DECK } from './hafez-deck.js';

const JOURNAL_KEY = 'keep-in-mind-hafez-journal-v1';
const POET_KEY = 'keep-in-mind-hafez-poet-v1';
const SIDE_KEY = 'keep-in-mind-hafez-side-v1';

// Only the paintings of Hafez that have film rotate, one per visit.
const POET_PORTRAITS = [
  { file: 'poet-01.webp', book: [38, 65, 22, 20], label: ['حیاط مهتابی شیراز', 'Moonlit Shiraz Courtyard'] },
  { file: 'poet-02.webp', book: [40, 57, 20, 20], label: ['دیوان بسته در دست حافظ', 'Offering the Bound Divān'] },
  { file: 'poet-03.webp', book: [29, 62, 21, 17], label: ['شب یلدای شیراز', 'Shab-e Yaldā Courtyard'] },
  { file: 'poet-04.webp', book: [36, 54, 18, 23], label: ['بهار نوروز شیراز', 'Nowruz Spring Blossoms'] },
  { file: 'poet-05.webp', book: [31, 72, 23, 20], label: ['گل و بلبل شیراز', 'Roses & Nightingale'] },
  { file: 'poet-09.webp', book: [29, 64, 21, 22], label: ['فانوس برفی شب یلدا', 'Snowy Yaldā Lantern'] },
];

const LIVE_ORACLE = typeof location !== 'undefined' && location.protocol === 'https:' && navigator.onLine !== false ? (document.querySelector('meta[name="oracle-origin"]')?.content || '') : '';
const ORACLE_KEY = 'N6On9JmeEkhr4ICdcl2kMx8P8rCCyq31';

const MOOD_NOTES = {
  lapis: [
    'این غزل شما را به آرامش، حضور دل و صبر مهربانانه فرا می‌خواند. آنچه دیر به نظر می‌رسد در سکوت و ثبات به ثمر می‌نشیند.',
    'This ghazal invites stillness, steady presence, and gentle patience. What feels slow on the surface is quietly ripening beneath.',
  ],
  pomegranate: [
    'نشانه‌ای از شادی، گشایش دل و دیدارهای گرم در راه است. زیبایی‌های سادهٔ همین امروز را دریابید و دل را به امید بسپارید.',
    'A warm omen of joy, open-heartedness, and welcome company. Notice the small sweetness already at hand today and trust the turn ahead.',
  ],
  gold: [
    'نور و روشن‌بینی همراه نیت شماست. گرهی که در ذهن داشتید با یک گام صادقانه و بی‌شتاب باز خواهد شد.',
    'Clarity and quiet light accompany your wish. A knot you have carried begins to loosen through one honest, unhurried step.',
  ],
  rose: [
    'سخن حافظ از مهر، آشتی و نرم‌خویی است. یک پیام مهربان یا بخششی کوچک بیش از هر تدبیری راه را هموار می‌کند.',
    'Hāfez speaks here of tenderness, kinship, and grace. A warm word or small act of generosity opens more doors than striving.',
  ],
  emerald: [
    'نوید بهار و تازگی در این فال نهفته است. گذشته را با لبخند بدرقه کنید و برای فصلی روشن‌تر آماده شوید.',
    'Spring and renewal run through these lines. Let an old weight rest behind you and make room for a fresher season.',
  ],
  turquoise: [
    'دل را به باد صبا بسپارید؛ خبری خوش یا آرامشی تازه از جایی که انتظارش را ندارید به سوی شما می‌آید.',
    'Trust the morning breeze; quiet relief or welcome news often arrives from a direction you had not been watching.',
  ],
};

// Classical Persian Symbolism & Imagery Guide (Earthly & Mystical layers)
const cleanSymbolText = (s) =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/[\u064b-\u0652\u0654-\u065f\u0670\u0640]/g, '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک');

const SYM_B1 = '(?:^|[\\s،؛؟!«»()\\[\\]—–\\-.,:؛/])';
const SYM_B2 = '(?=$|[\\s،؛؟!«»()\\[\\]—–\\-.,:؛/\\u200c])';

const HAFEZ_SYMBOLS = [
  {
    word: 'ساقی',
    say: 'sāqi',
    weight: 1.38,
    re: new RegExp(SYM_B1 + 'ساقی(?:ا|ان|ی|م|ت|ش)?' + SYM_B2, 'g'),
    litEn: 'Cupbearer',
    litFa: 'ساقی و پیاله‌گردان',
    earthEn: 'The host who pours wine at an evening gathering and keeps the circle warm and alive.',
    earthFa: 'میزبان بزم که پیاله می‌گرداند و مجلس دوستان را گرم و زنده نگه می‌دارد.',
    mysticEn: 'The spiritual guide—or grace itself—pouring awakened awareness into a ready heart.',
    mysticFa: 'مرشد و پیر طریقت یا فیض الهی که معرفت و شوق را در دلِ تشنه می‌ریزد.',
  },
  {
    word: 'می',
    say: 'mey',
    weight: 1.32,
    re: new RegExp(
      SYM_B1 + '(?:می(?:ی|ا)?(?=$|[\\s،؛؟!«»()\\[\\]—–\\-.,:؛/])|می\\u200c?(?:نوش|خوار|خواره|فروش|گسار|کده|پرست|آلود|زده|گون)[\\u0621-\\u06cc]*)',
      'g',
    ),
    litEn: 'Wine',
    litFa: 'باده و میِ ناب',
    earthEn: 'Real ruby wine that loosens worry, softens pride, and opens honest speech among friends.',
    earthFa: 'بادهٔ سرخ که غبار اندوه و تکلّف را می‌شوید و زبان دل را میان دوستان می‌گشاید.',
    mysticEn: 'Intoxicating love and self-forgetting—the moment the calculating ego steps aside.',
    mysticFa: 'مستیِ عشق و بی‌خودی از منیّت؛ لحظه‌ای که حسابگری کنار می‌رود و دل بیدار می‌شود.',
  },
  {
    word: 'شراب',
    say: 'sharāb',
    weight: 1.35,
    re: new RegExp(SYM_B1 + 'شراب(?:ی|ش|ت|م|ها|خانه|خوار|آلود)?' + SYM_B2, 'g'),
    litEn: 'Wine · Elixir',
    litFa: 'شراب و بادهٔ کهنه',
    earthEn: 'Aged tavern wine poured in defiance of hollow puritanism and joyless austerity.',
    earthFa: 'بادهٔ کهنه در برابر زهدِ خشک و ریایی؛ ستایش زنده بودن و شادی بی‌تظاهر.',
    mysticEn: 'The distilled essence of love that burns away pretense and leaves only sincerity.',
    mysticFa: 'عصارهٔ ناب عشق که پردهٔ تظاهر را می‌سوزاند و تنها راستی و صفا را باقی می‌گذارد.',
  },
  {
    word: 'رند',
    say: 'rend',
    weight: 1.45,
    re: new RegExp(SYM_B1 + 'رند(?:ی|ان|انه|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Wise rogue · Free spirit',
    litFa: 'آزادهٔ بی‌ریا و تیزبین',
    earthEn: 'A sharp-eyed outsider who refuses hypocrisy, laughs at pompous moralists, and hides kindness under mischief.',
    earthFa: 'تیزبینِ آزاده‌ای که تن به ریا نمی‌دهد، به زاهدان خودنما می‌خندد و نیکی را زیر پردهٔ بی‌قیدی پنهان می‌کند.',
    mysticEn: 'Hāfez’s highest ideal: a soul stripped of spiritual vanity, loyal to truth even when misunderstood.',
    mysticFa: 'بلندترین آرمان حافظ: جانی رها از خودبینی و تقوافروشی، که حتی اگر ملامتش کنند از راستی دست نمی‌کشد.',
  },
  {
    word: 'صبا',
    say: 'sabā',
    weight: 1.4,
    re: new RegExp(SYM_B1 + '(?:باد\\s+)?صبا(?:ی|یی)?' + SYM_B2, 'g'),
    litEn: 'Morning breeze',
    litFa: 'نسیم سحری و بادِ شرق',
    earthEn: 'The cool dawn wind blowing through Shiraz, carrying the scent of gardens and blossoms.',
    earthFa: 'نسیم خنک بامدادی که از باغ‌های شیراز می‌گذرد و عطر گل و سبزه را می‌آورد.',
    mysticEn: 'The unseen messenger between lover and Beloved—a sudden whisper of hope across distance.',
    mysticFa: 'پیک نامرئی میان عاشق و معشوق؛ نجوای ناگهانی امید و خبری که از دورترین فاصله به دل می‌رسد.',
  },
  {
    word: 'عشق',
    say: 'eshq',
    weight: 1.05,
    re: new RegExp(SYM_B1 + 'عشق(?:ی|ت|ش|م|باز|بازی|ورزی)?' + SYM_B2, 'g'),
    litEn: 'Love · Passion',
    litFa: 'عشق و دلدادگی',
    earthEn: 'Devotion that risks comfort and reputation, proving how alive a human heart can be.',
    earthFa: 'دلدادگیِ پرخطر که آسایش و نام را به بازی می‌گیرد و نشان می‌دهد دل آدمی تا کجا زنده است.',
    mysticEn: 'The primal fire of creation—harder than reason, wiser than caution, and the only true compass.',
    mysticFa: 'آتش نخستین آفرینش؛ دشوارتر از عقل، داناتر از مصلحت‌اندیشی و یگانه قطب‌نمای راه.',
  },
  {
    word: 'دل',
    say: 'del',
    weight: 1.0,
    re: new RegExp(
      SYM_B1 + '(?:(?:خوش|بی|یک|هم|تنگ|صاف|صاحب|پاک|زنده|سنگ)\\u200c?دل(?:ی|ان|م|ت|ش)?|دل(?:م|ت|ش|ها|هامان|های|ی|دار|بر|بران|کش|جو|خوش|تنگ|سوخته|آرام|نشین|نواز|فریب|ربا|شده|خسته|بسته|آویز|پذیر)?)' + SYM_B2,
      'g',
    ),
    litEn: 'Heart',
    litFa: 'دل و نهادِ آدمی',
    earthEn: 'The seat of longing, courage, grief, and private memory that no outer mask can fool.',
    earthFa: 'جایگاه شوق، دلتنگی، شهامت و رازهایی که هیچ نقابی نمی‌تواند فریبش دهد.',
    mysticEn: 'The polished sanctuary where the Unseen reflects itself—vast enough to hold both worlds.',
    mysticFa: 'خلوتگاه و آینهٔ غیب؛ گوهری که اگر زنگار از آن بزدایی هر دو جهان را در خود می‌بیند.',
  },
  {
    word: 'گل',
    say: 'gol',
    weight: 1.05,
    re: new RegExp(
      SYM_B1 + 'گل(?:ی|ها|های|ستان|شن|زار|برگ|رخ|عذار|اندام|گون|اب|چین|بدن|بوی|نار|فروش|نشان|فام|م|ت|ش)?' + SYM_B2,
      'g',
    ),
    litEn: 'Rose · Blossom',
    litFa: 'گلِ سرخ و شکوفه',
    earthEn: 'The brief splendour of spring in the garden—radiant today and scattered by wind tomorrow.',
    earthFa: 'شکوه کوتاه بهار در باغ؛ امروز خندان و درخشان و فردا بر بال باد.',
    mysticEn: 'Fleeting worldly beauty reminding us to cherish presence right now rather than cling to permanence.',
    mysticFa: 'جلوهٔ گذرای زیباییِ هستی که یادآور می‌شود همین دم را دریابیم و دل به ماندگاریِ ظاهر نبندیم.',
  },
  {
    word: 'بلبل',
    say: 'bolbol',
    weight: 1.38,
    re: new RegExp(SYM_B1 + 'بلبل(?:ی|ان|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Nightingale',
    litFa: 'بلبل و مرغ خوش‌خوان',
    earthEn: 'The dawn singer of Persian gardens, pouring out song even while thorns guard the rose.',
    earthFa: 'آوازخوان سحرگاهی باغ‌های ایران که با وجود خارها، دست از سرودن برای گل برنمی‌دارد.',
    mysticEn: 'The yearning soul—and the poet himself—whose longing turns ache into music.',
    mysticFa: 'جانِ مشتاق و خودِ شاعر، که فراق و دلتنگی را به نغمه و زیبایی بدل می‌کند.',
  },
  {
    word: 'آینه',
    say: 'āyeneh',
    weight: 1.44,
    re: new RegExp(SYM_B1 + 'آی?ینه(?:\\u200c?دار|\\u200c?وار|\\u200c?سان|ای|ها|ی|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Mirror',
    litFa: 'آینهٔ صیقل‌خورده',
    earthEn: 'A burnished metal mirror that shows the face plainly once dust and rust are wiped away.',
    earthFa: 'آینهٔ فلزی صیقل‌یافته که هرگاه غبار و زنگار از رویش برود، چهره را بی‌کم‌وکاست نشان می‌دهد.',
    mysticEn: 'A clear, unguarded heart—honest enough to reflect truth without flattery or distortion.',
    mysticFa: 'دلِ روشن و بی‌کدورت که بی‌تملق و تحریف، حقیقت را آن‌گونه که هست بازتاب می‌دهد.',
  },
  {
    word: 'پیر',
    say: 'pir',
    weight: 1.36,
    re: new RegExp(SYM_B1 + 'پیر(?:ی|ان|انه|مغان|طریقت|خرابات|میفروش|می\\u200cفروش|صومعه|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Elder · Master',
    litFa: 'پیر و راهنمای کارآزموده',
    earthEn: 'A seasoned elder—often the tavern master (Pir-e Moghān)—whose lived wisdom outweighs rigid rules.',
    earthFa: 'بزرگ دنیادیده—به‌ویژه پیر مغان—که تجربه و مروت او از قواعد خشک متعصبان فراتر است.',
    mysticEn: 'The inner compass of mature discernment that sees the true path through confusion.',
    mysticFa: 'قطب‌نمای درونیِ پختگی و بصیرت که در تاریکیِ تردید، راه راست را نشان می‌دهد.',
  },
  {
    word: 'خرابات',
    say: 'kharābāt',
    weight: 1.45,
    re: new RegExp(SYM_B1 + 'خرابات(?:ی|یان|م|ت|ش)?' + SYM_B2, 'g'),
    litEn: 'Ruins · Tavern',
    litFa: 'خرابات و کوی بی‌قیدان',
    earthEn: 'The lively tavern quarter at the edge of town where status, titles, and polite masks dissolve.',
    earthFa: 'کوی میخانه در حاشیهٔ شهر؛ جایی که القاب و منزلت‌ها فرو می‌ریزند و همه بی‌نقاب کنار هم می‌نشینند.',
    mysticEn: 'The “ruining” of self-importance—losing a narrow ego to discover a deeper freedom.',
    mysticFa: 'ویران شدنِ خودخواهی و منیّت؛ جایی که باید از خودبینی تهی شد تا به آزادی عمیق‌تر رسید.',
  },
  {
    word: 'سرو',
    say: 'sarv',
    weight: 1.36,
    re: new RegExp(SYM_B1 + 'سرو(?:ی|قد|ناز|آزاد|چمن|روان|سهی|خرامان|ستان|م|ت|ش)?' + SYM_B2, 'g'),
    litEn: 'Cypress',
    litFa: 'سروِ همیشه‌سبز',
    earthEn: 'The tall evergreen cypress of Shiraz, praised for grace, poise, and the Beloved’s upright stature.',
    earthFa: 'درخت بلند و همیشه‌سبز باغ‌های شیراز؛ نشانهٔ خوش‌قامتی، وقار و استواری یار.',
    mysticEn: 'Unbending inner freedom (sarv-e āzād)—standing serene and green through winter as well as spring.',
    mysticFa: 'آزادگی و استقامت درونی (سرو آزاد) که در سرمای زمستان هم سرسبزی و وقار خود را نمی‌بازد.',
  },
  {
    word: 'شمع',
    say: 'sham‘',
    weight: 1.38,
    re: new RegExp(SYM_B1 + 'شمع(?:ی|ها|دان|وار|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Candle',
    litFa: 'شمعِ شب‌افروز',
    earthEn: 'The warm flame lighting a night gathering, melting drop by drop to brighten everyone around it.',
    earthFa: 'شعلهٔ گرم شب‌نشینی که قطره قطره آب می‌شود تا مجلس دوستان را روشن نگه دارد.',
    mysticEn: 'Radiant presence that gives itself completely—teaching that real warmth always costs something.',
    mysticFa: 'حضور بخشنده و جان‌فشان؛ یادآور اینکه روشن کردن دل‌ها بی‌سوختن و گذشت ممکن نیست.',
  },
  {
    word: 'پروانه',
    say: 'parvāneh',
    weight: 1.44,
    re: new RegExp(SYM_B1 + 'پروانه(?:\\u200c?وار|ای|ها|ی|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Moth',
    litFa: 'پروانهٔ شمع‌گرد',
    earthEn: 'The night moth circling a lantern, drawn irresistibly toward the brightest point in the dark.',
    earthFa: 'پروانهٔ شب‌گرد که بی‌محابا گرد شعله می‌چرخد و به سوی روشن‌ترین نقطهٔ تاریکی کشیده می‌شود.',
    mysticEn: 'Wholehearted devotion that doesn’t bargain from a safe distance, choosing union over caution.',
    mysticFa: 'دلدادگی تمام‌عیار که از دور چانه نمی‌زند و وصال را بر احتیاط و مصلحت ترجیح می‌دهد.',
  },
  {
    word: 'میخانه',
    say: 'meykhāneh',
    weight: 1.42,
    re: new RegExp(SYM_B1 + 'می\\u200c?خانه(?:ای|ها|ی|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Winehouse · Tavern',
    litFa: 'میخانه و جایگاه باده',
    earthEn: 'A warm refuge of music, laughter, and candour away from the judging eyes of the pulpit.',
    earthFa: 'پناهگاه گرم نغمه، صمیمیت و راستی، دور از چشم عیب‌جوی مدعیان.',
    mysticEn: 'The meeting place of open hearts where honesty replaces performance and grace is shared freely.',
    mysticFa: 'خلوت دل‌های گشوده؛ جایی که صفا جای تظاهر را می‌گیرد و بخشش بی‌چشم‌داشت جاری است.',
  },
  {
    word: 'زلف',
    say: 'zolf',
    weight: 1.32,
    re: new RegExp(SYM_B1 + 'زلف(?:ی|ت|ش|م|ها|کان|ک|عنبر|سیاه|پریشان)?' + SYM_B2, 'g'),
    litEn: 'Lock of hair · Tress',
    litFa: 'زلف و گیسوی تاب‌دار',
    earthEn: 'Dark, perfumed curls framing the Beloved’s face—tangled, alluring, and impossible to untie in haste.',
    earthFa: 'گیسوان سیاه و معطر که چهرهٔ یار را قاب می‌گیرند؛ پرپیچ‌وتاب، دلربا و نیازمند شکیبایی.',
    mysticEn: 'The beautiful tangle of worldly mystery that both conceals and hints at the luminous face beneath.',
    mysticFa: 'پیچ‌وخم اسرار جهان که هم چهرهٔ حقیقت را می‌پوشاند و هم نشانهٔ نزدیکی به آن است.',
  },
  {
    word: 'یار',
    say: 'yār',
    weight: 1.08,
    re: new RegExp(SYM_B1 + 'یار(?:ی|ان|م|ت|ش|ا|وفادار|غار)?' + SYM_B2, 'g'),
    litEn: 'Beloved · Companion',
    litFa: 'یار و همراهِ همدل',
    earthEn: 'The cherished friend or lover whose presence turns an ordinary evening into a feast.',
    earthFa: 'دوست یا دلدار گرامی که حضورش یک شب ساده را به جشن و آرامش بدل می‌کند.',
    mysticEn: 'The Ultimate Companion—simultaneously intimate and elusive—whom every earthly love echoes.',
    mysticFa: 'همراه ازلی و معشوق حقیقی که نزدیک‌تر از جان است و هر عشق زمینی پژواکی از اوست.',
  },
  {
    word: 'جام',
    say: 'jām',
    weight: 1.34,
    re: new RegExp(SYM_B1 + 'جام(?:ی|ها|ش|ت|م|جم|باده|می)?' + SYM_B2, 'g'),
    litEn: 'Cup · Goblet',
    litFa: 'جام و پیاله',
    earthEn: 'The wine cup passed hand to hand, recalling legendary Jamshid’s world-revealing goblet (Jām-e Jam).',
    earthFa: 'پیالهٔ باده در دست دوستان و یادآور جام جهان‌نمای جمشید.',
    mysticEn: 'Your own attentive heart: what you search for across the whole world is already mirrored inside it.',
    mysticFa: 'دل آگاه خود تو؛ همان جام جهان‌نمایی که آنچه در سراسر جهان می‌جویی، در درونش پیدا می‌شود.',
  },
  {
    word: 'درویش',
    say: 'darvish',
    weight: 1.42,
    re: new RegExp(SYM_B1 + 'درویش(?:ی|ان|انه|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Dervish · Seeker',
    litFa: 'درویش و بی‌نیازِ قانع',
    earthEn: 'A humble wanderer rich in generosity, free from the anxious hunger for power and display.',
    earthFa: 'انسان فروتن و بخشنده که از حرص جاه و نمایش رهاست و به اندک خرسند است.',
    mysticEn: 'True sovereignty through simplicity—needing less so you can give and see more.',
    mysticFa: 'پادشاهی واقعی در سایهٔ بی‌نیازی؛ کمتر خواستن برای بیشتر دیدن و بخشیدن.',
  },
  {
    word: 'سحر',
    say: 'sahar',
    weight: 1.38,
    re: new RegExp(SYM_B1 + 'سحر(?:ی|گاه|گاهان|گه|خیز|خیزی|دم)?' + SYM_B2, 'g'),
    litEn: 'Pre-dawn · Daybreak',
    litFa: 'سحر و سپیده‌دم',
    earthEn: 'The hush just before sunrise when the city sleeps, tea brews, and the air feels freshly washed.',
    earthFa: 'سکوت پیش از طلوع، هنگامی که شهر در خواب است و هوا تازه و روشن می‌شود.',
    mysticEn: 'The threshold of renewal—a quiet hour when honest prayers, fresh resolve, and clarity arrive.',
    mysticFa: 'آستانهٔ گشایش و تازگی؛ ساعتی که راز دل شنیده می‌شود و گره از کار شب باز می‌گردد.',
  },
  {
    word: 'چنگ',
    say: 'chang',
    weight: 1.4,
    re: new RegExp(SYM_B1 + 'چنگ(?:ی|زن|نواز|ش|ت|م)?' + SYM_B2, 'g'),
    litEn: 'Persian harp',
    litFa: 'چنگ و سازِ زهیِ کهن',
    earthEn: 'The arched classical harp of Shiraz whose strings bend low like an elder bowing to sing.',
    earthFa: 'ساز خمیده و کهن بزم‌های شیراز که قامت خمیده‌اش چون پیری در حال زمزمه است.',
    mysticEn: 'Harmony born from tension—when life’s taut strings are tuned with grace instead of snapped.',
    mysticFa: 'هماهنگی برآمده از کشش و رنج؛ هنگامی که تارهای کشیدهٔ زندگی به جای گسستن، نغمه می‌سازند.',
  },
];

function scanSymbols(text, max = 4) {
  const cleaned = cleanSymbolText(text);
  if (!cleaned) return [];
  const scored = [];
  for (const sym of HAFEZ_SYMBOLS) {
    sym.re.lastIndex = 0;
    const hits = cleaned.match(sym.re);
    if (hits?.length) scored.push({ sym, score: hits.length * sym.weight });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, max).map((x) => x.sym);
}

function moodFor(poem) {
  return MOOD_NOTES[poem.palette] || MOOD_NOTES.lapis;
}

function isRtlMode() {
  return typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
}

function loadJournal() {
  try {
    const raw = JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, 24) : [];
  } catch {
    return [];
  }
}

function saveJournal(entries) {
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries.slice(0, 24)));
  } catch { /* ignore storage quota */ }
}

function makePaperSynth() {
  let ctx = null;
  let noiseBuf = null;
  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 0.055);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.7);
      }
    }
    return ctx;
  }
  return {
    tick(intensity = 0.7) {
      try {
        const ac = ensure();
        if (!ac) return;
        const now = ac.currentTime;
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1550 + Math.random() * 750;
        filter.Q.value = 1.6;
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.095 * intensity, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        src.connect(filter).connect(gain).connect(ac.destination);
        src.start(now);
        src.stop(now + 0.052);
      } catch { /* silent fallback */ }
    },
    chime() {
      try {
        const ac = ensure();
        if (!ac) return;
        const now = ac.currentTime;
        for (const [i, freq] of [293.66, 440, 587.33].entries()) {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, now + i * 0.08);
          gain.gain.linearRampToValueAtTime(0.055, now + i * 0.08 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.9);
          osc.connect(gain).connect(ac.destination);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.95);
        }
      } catch { /* silent fallback */ }
    },
    close() {
      try { ctx?.close(); } catch { /* ignore */ }
      ctx = null;
      noiseBuf = null;
    },
  };
}

let divanCache = null;
async function loadFullDivan() {
  if (divanCache) return divanCache;
  const res = await fetch(new URL('../assets/art/hafez/divan.json', import.meta.url).href);
  if (!res.ok) return null;
  divanCache = await res.json();
  return divanCache;
}

export function hafez(ctx) {
  const { root, level, num, t, win, save, rng } = ctx;
  const saved = ctx.state?.id === 'hafez' ? ctx.state : null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paper = makePaperSynth();

  let view = saved?.poemNumber ? 'reading' : 'book';
  let wish = saved?.wish || '';
  let currentPoem = saved?.poemNumber
    ? HAFEZ_DECK.find((p) => p.number === saved.poemNumber) || null
    : null;
  let showTranslit = !!saved?.showTranslit;
  let showComplete = false;
  let fullCouplets = null;
  let drawCount = saved?.drawCount || 0;
  let journal = loadJournal();
  let indexQuery = '';

  // Live bilingual AI state (strictly gated on LIVE_ORACLE)
  let aiReading = saved?.aiReading
    && currentPoem
    && saved.aiReading.number === currentPoem.number
    && (saved.aiReading.wish || '') === wish.trim()
    ? saved.aiReading
    : null;
  let aiLoading = false;
  let aiSeq = 0;
  let aiAbort = null;
  let followUpDraft = '';
  let followUpBusy = false;
  let followUpError = false;

  // 6-Player Family Circle state
  const CIRCLE_SIZE = 6;
  let circleActive = false;
  let circleTurn = 1;
  let circleDraws = [];

  // Optional real acoustic Persian Setar audio (CC BY-SA 3.0 by Leyth)
  let setarAudio = null;
  let setarOn = false;

  // Book riffling state
  let riffling = false;
  let settling = false;
  let riffleTimer = null;
  let settleTimer = null;
  let left = false;

  function abortAi() {
    aiSeq += 1;
    try { aiAbort?.abort(); } catch { /* ignore */ }
    aiAbort = null;
    aiLoading = false;
    followUpBusy = false;
  }

  function stopTimers() {
    clearInterval(riffleTimer);
    clearTimeout(settleTimer);
    riffleTimer = null;
    settleTimer = null;
    riffling = false;
    settling = false;
  }

  function stopSetar() {
    if (setarAudio) {
      setarAudio.pause();
      setarAudio.currentTime = 0;
    }
    setarOn = false;
  }

  function toggleSetar(btn) {
    if (!setarAudio) {
      setarAudio = new Audio(new URL('../assets/audio/setar.mp3', import.meta.url).href);
      setarAudio.loop = true;
      setarAudio.volume = 0.55;
    }
    if (setarOn) {
      setarAudio.pause();
      setarOn = false;
    } else {
      setarOn = true;
      setarAudio.play().catch(() => { setarOn = false; syncMusicBtn(btn); });
    }
    syncMusicBtn(btn);
  }

  function syncMusicBtn(btn) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(setarOn));
    btn.textContent = setarOn
      ? t(['توقف سه‌تار', 'Pause Setar'])
      : t(['نوای سه‌تار', 'Play Setar']);
  }

  function persist() {
    save({
      id: 'hafez',
      level,
      poemNumber: currentPoem?.number || null,
      wish: circleActive ? '' : wish,
      showTranslit,
      drawCount,
      aiReading: circleActive ? null : aiReading,
    });
  }

  function startCircle() {
    stopTimers();
    abortAi();
    circleActive = true;
    circleTurn = 1;
    circleDraws = [];
    wish = '';
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    currentPoem = null;
    nextPoet();
    view = 'book';
    render();
  }

  function exitCircle() {
    stopTimers();
    abortAi();
    circleActive = false;
    circleTurn = 1;
    circleDraws = [];
    wish = '';
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    view = 'book';
    render();
  }

  function passCircleTurn() {
    stopTimers();
    abortAi();
    wish = '';
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    if (circleTurn < CIRCLE_SIZE) {
      circleTurn += 1;
      nextPoet();
      view = 'book';
    } else {
      view = 'circle-summary';
    }
    render();
  }

  async function requestLiveHafez(poem) {
    if (!LIVE_ORACLE || navigator.onLine === false || !poem) return;
    const trimmedWish = wish.trim();
    if (aiReading && aiReading.number === poem.number && (aiReading.wish || '') === trimmedWish) return;

    abortAi();
    const seq = ++aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    aiLoading = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 38000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/hafez', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          ids: [poem.number],
          wish: trimmedWish,
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('oracle');
      const data = await res.json();
      if (!data?.live || (!data.readingFa && !data.readingEn)) throw new Error('empty');
      if (left || seq !== aiSeq) return;
      aiReading = {
        number: poem.number,
        wish: trimmedWish,
        omenEn: data.omenEn || '',
        omenFa: data.omenFa || '',
        readingEn: data.readingEn || data.reading || '',
        readingFa: data.readingFa || '',
        followUpQ: '',
        replyEn: '',
        replyFa: '',
      };
      aiLoading = false;
      persist();
      render();
    } catch {
      if (left || seq !== aiSeq) return;
      aiLoading = false;
      render();
    } finally {
      clearTimeout(timeout);
      if (aiAbort === controller) aiAbort = null;
    }
  }

  async function askFollowUp(e) {
    e.preventDefault();
    if (!LIVE_ORACLE || navigator.onLine === false || !currentPoem || !aiReading || aiReading.followUpQ || followUpBusy) return;
    const q = followUpDraft.trim().slice(0, 400);
    if (!q) return;

    const seq = aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    followUpBusy = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 35000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/hafez', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          ids: [currentPoem.number],
          wish: wish.trim(),
          priorReading: aiReading.readingEn || aiReading.readingFa,
          followUp: q,
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('oracle');
      const data = await res.json();
      if (!data?.live || (!data.replyFa && !data.replyEn)) throw new Error('empty');
      if (left || seq !== aiSeq) return;
      aiReading = {
        ...aiReading,
        followUpQ: q,
        replyEn: data.replyEn || data.reply || '',
        replyFa: data.replyFa || data.reply || '',
      };
      followUpDraft = '';
      followUpBusy = false;
      persist();
      render();
    } catch {
      if (left || seq !== aiSeq) return;
      followUpBusy = false;
      followUpError = true;
      render();
    } finally {
      clearTimeout(timeout);
      if (aiAbort === controller) aiAbort = null;
    }
  }

  function openPoem(poem, fromRiffle = false) {
    stopTimers();
    abortAi();
    let chosen = poem;
    if (circleActive && fromRiffle && circleDraws.some((d) => d.number === chosen.number)) {
      chosen = pickRandomPoem(chosen.number);
    }
    currentPoem = chosen;
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    showComplete = false;
    fullCouplets = null;
    view = 'leaf';
    if (fromRiffle) {
      drawCount += 1;
      paper.chime();
      if (circleActive && !circleDraws.some((d) => d.turn === circleTurn)) {
        circleDraws = [
          ...circleDraws,
          { turn: circleTurn, number: chosen.number, titleFa: chosen.titleFa, titleEn: chosen.titleEn },
        ];
      }
    }
    persist();
    render();
    if (LIVE_ORACLE && navigator.onLine !== false) {
      requestLiveHafez(chosen);
    }
  }

  function pickRandomPoem(excludeNumber = null) {
    const usedNumbers = circleActive ? new Set(circleDraws.map((d) => d.number)) : null;
    const pool = HAFEZ_DECK.filter((p) => p.number !== excludeNumber && (!usedNumbers || !usedNumbers.has(p.number)));
    const fallbackPool = pool.length ? pool : HAFEZ_DECK;
    const idx = Math.floor(Math.random() * fallbackPool.length);
    return fallbackPool[idx] || HAFEZ_DECK[0];
  }

  const shell = h('div', { class: 'hfz-shell', 'data-game': 'hafez' });
  let menuOpen = false;
  let side = (() => { try { return localStorage.getItem(SIDE_KEY) === 'en' ? 'en' : 'fa'; } catch { return 'fa'; } })();
  root.replaceChildren(shell);

  function renderTopBar() {
    const setarBtn = h('button', {
      type: 'button',
      class: 'hfz-chip',
      'aria-pressed': String(setarOn),
      onClick: () => toggleSetar(setarBtn),
    }, setarOn ? t(['توقف سه‌تار', 'Pause Setar']) : t(['نوای سه‌تار', 'Play Setar']));

    const bookBtn = h('button', {
      type: 'button',
      class: 'hfz-chip' + (view === 'book' && !circleActive ? ' is-active' : ''),
      'aria-pressed': String(view === 'book' && !circleActive),
      onClick: () => {
        stopTimers();
        if (circleActive) {
          exitCircle();
        } else {
          view = 'book';
          render();
        }
      },
    }, t(['دیوان', 'Book']));

    const circleBtn = h('button', {
      type: 'button',
      class: 'hfz-chip' + (circleActive ? ' is-active' : ''),
      'aria-pressed': String(circleActive),
      onClick: () => {
        if (circleActive) exitCircle();
        else startCircle();
      },
    }, t(['دورهمی ۶ نفره', 'Family Circle (6)']));

    const indexBtn = h('button', {
      type: 'button',
      class: 'hfz-chip' + (view === 'index' ? ' is-active' : ''),
      'aria-pressed': String(view === 'index'),
      onClick: () => { stopTimers(); view = 'index'; render(); },
    }, t(['فهرست غزل‌ها', 'Ghazals']));

    const journalBtn = h('button', {
      type: 'button',
      class: 'hfz-chip' + (view === 'journal' ? ' is-active' : ''),
      'aria-pressed': String(view === 'journal'),
      onClick: () => { stopTimers(); view = 'journal'; render(); },
    }, t(['دفترچه', 'Journal']) + (journal.length ? ' (' + num(journal.length) + ')' : ''));

    // Everything but the scene sits in one menu: the views, the setar and
    // the other reading rooms.
    const others = (ctx.rooms || []).map((room) => h('button', {
      type: 'button',
      class: 'hfz-chip hfz-room',
      onClick: () => { menuOpen = false; stopTimers(); ctx.openRoom(room.id); },
    }, t(room.title)));
    // The scenes cover the page, so the page's own controls are reached here.
    const pass = (label, selector) => document.querySelector(selector) && h('button', {
      type: 'button',
      class: 'hfz-chip hfz-pass',
      onClick: () => { menuOpen = false; render(); document.querySelector(selector)?.click(); },
    }, t(label));
    const page = view === 'book' || view === 'reading' ? [
      pass(['خانه', 'Home'], 'header .home'),
      pass(['راهنما', 'How to play'], '.game-tools .help, .help'),
      pass(['برگزیده', 'Favourite'], '.favorite'),
      pass(['English', 'فارسی'], 'header .language'),
    ].filter(Boolean) : [];
    const panel = h('div', { class: 'hfz-menu', hidden: !menuOpen },
      page.length ? h('div', { class: 'hfz-menu-group' }, ...page) : null,
      h('div', { class: 'hfz-menu-group', role: 'group', 'aria-label': t(['فال حافظ', 'Fāl-e Hāfez']) },
        bookBtn, indexBtn, journalBtn, circleBtn, setarBtn),
      others.length ? h('p', { class: 'hfz-menu-head' }, t(['فال‌های دیگر', 'Other oracles'])) : null,
      others.length ? h('div', { class: 'hfz-menu-group' }, ...others) : null,
    );
    const menuBtn = h('button', {
      type: 'button',
      class: 'hfz-chip hfz-menu-btn',
      'aria-expanded': String(menuOpen),
      onClick: () => {
        menuOpen = !menuOpen;
        panel.hidden = !menuOpen;
        menuBtn.setAttribute('aria-expanded', String(menuOpen));
        menuBtn.textContent = menuOpen ? t(['بستن', 'Close']) : t(['منو', 'Menu']);
      },
    }, menuOpen ? t(['بستن', 'Close']) : t(['منو', 'Menu']));
    for (const b of [bookBtn, indexBtn, journalBtn, circleBtn]) b.addEventListener('click', () => { menuOpen = false; }, true);
    return h('div', { class: 'hfz-bar', role: 'toolbar', 'aria-label': t(['بخش‌های فال حافظ', 'Fāl-e Hāfez views']) },
      menuBtn, panel);
  }

  function renderCircleBanner() {
    if (!circleActive) return null;
    const dots = Array.from({ length: CIRCLE_SIZE }, (_, i) => {
      const turnNo = i + 1;
      const done = circleDraws.some((d) => d.turn === turnNo);
      const current = turnNo === circleTurn;
      return h('span', {
        class: 'hfz-circle-dot' + (done ? ' is-done' : '') + (current ? ' is-current' : ''),
        'aria-hidden': 'true',
      }, num(turnNo));
    });
    return h('div', { class: 'hfz-circle-banner', role: 'status' },
      h('div', { class: 'hfz-circle-head' },
        h('strong', {}, t([
          `دورهمی ۶ نفره · نوبت ${num(circleTurn)} از ${num(CIRCLE_SIZE)}`,
          `Family Circle · Turn ${num(circleTurn)} of ${num(CIRCLE_SIZE)}`,
        ])),
        h('div', { class: 'hfz-circle-dots' }, ...dots),
      ),
      h('p', { class: 'hfz-circle-note' },
        t([
          'هر مهمان غزلی یگانه می‌گیرد؛ نیت‌ها خصوصی می‌ماند و در دفترچه ذخیره نمی‌شود.',
          'Each guest draws a unique ghazal; wishes stay private and are cleared between turns.',
        ])),
    );
  }

  let poetIdx = (() => {
    try {
      const prev = Number(localStorage.getItem(POET_KEY));
      const next = Number.isInteger(prev) && prev >= 0 ? (prev + 1) % POET_PORTRAITS.length : 0;
      localStorage.setItem(POET_KEY, String(next));
      return next;
    } catch {
      return 0;
    }
  })();

  function nextPoet() {
    poetIdx = (poetIdx + 1) % POET_PORTRAITS.length;
    try { localStorage.setItem(POET_KEY, String(poetIdx)); } catch {}
  }

  function poetHero(idx, small = false) {
    const p = POET_PORTRAITS[idx % POET_PORTRAITS.length];
    const hero = h('div', { class: 'hfz-hero-art' + (small ? ' hfz-hero-sm' : '') },
      h('img', {
        src: new URL(`../assets/art/hafez/${p.file}`, import.meta.url).href,
        alt: t(['حافظ شیرازی — ', 'Hāfez of Shiraz — ']) + t(p.label),
      }),
    );
    screenFilm(hero, p.file.replace('.webp', ''), small ? 'read' : 'greet');
    return hero;
  }

  // Hafez on film. Each painting of the poet has two clips that begin and end
  // on the painting: "greet" (eyes up, hand on heart, a welcome) and "read"
  // (he opens the Divan, reads, looks up). The page is redrawn often, so the
  // one video element lives here and is laid back over the fresh painting.
  // The clips that exist so far (assets/art/hafez/<name>.mp4).
  const FILMED = ['poet-01-greet','poet-01-read','poet-02-greet','poet-02-read','poet-03-greet','poet-03-read','poet-04-greet','poet-05-read','poet-09-greet','poet-09-read'];
  const filmEl = h('video', { muted: '', playsinline: '', 'aria-hidden': 'true' });
  filmEl.muted = true; filmEl.playsInline = true;
  let filmKey = '', filmLive = false;
  filmEl.addEventListener('ended', () => {
    filmLive = false;
    filmEl.classList.add('is-leaving');
    setTimeout(() => !filmLive && filmEl.remove(), 420);
  });
  filmEl.addEventListener('error', () => { filmLive = false; filmEl.remove(); });
  function screenFilm(hero, file, kind) {
    if (!FILMED.includes(`${file}-${kind}`)) kind = kind === 'greet' ? 'read' : 'greet';
    if (reduceMotion || !FILMED.includes(`${file}-${kind}`)) return;
    const key = `${file}/${kind}`;
    if (key !== filmKey) {
      filmKey = key;
      filmLive = true;
      filmEl.src = new URL(`../assets/art/hafez/${file}-${kind}.mp4`, import.meta.url).href;
    }
    if (!filmLive) return;
    filmEl.classList.remove('is-leaving');
    hero.querySelector('img').after(filmEl);
    // The hero is not in the page yet; start once it is.
    queueMicrotask(() => filmEl.isConnected && filmEl.play().catch(() => { filmLive = false; filmEl.remove(); }));
  }

  // The way in: one landscape scene. Hafez sits in his painting on one side,
  // the closed Divān waits on the other, and an optional wish sits small at
  // the bottom. Touching the book opens it straight to a page.
  function renderBookView() {
    const p = POET_PORTRAITS[poetIdx % POET_PORTRAITS.length];
    // The scene fills the screen: a wide version of the painting, with the
    // original in the middle where the film plays. The Divan in his hands
    // (p.book: left, top, width, height in percent) is what you touch.
    const touch = h('button', {
      type: 'button',
      class: 'hfz-op-touch hfz-first',
      style: `left:${p.book[0]}%;top:${p.book[1]}%;width:${p.book[2]}%;height:${p.book[3]}%`,
      'aria-label': t(['دیوان را بگشا', 'Open the Divān']),
      onClick: () => {
        if (settling) return;
        finishOpen(pickRandomPoem(currentPoem?.number));
      },
    });
    touch.addEventListener('contextmenu', (e) => e.preventDefault());
    const scene = h('div', { class: 'hfz-op-scene' },
      h('img', { src: new URL(`../assets/art/hafez/${p.file}`, import.meta.url).href, alt: '', draggable: 'false' }),
      touch,
    );
    screenFilm(scene, p.file.replace('.webp', ''), 'greet');
    const canvas = h('div', {
      class: 'hfz-op-canvas',
      style: `background-image:url('${new URL(`../assets/art/hafez/${p.file.replace('.webp', '-wide.webp')}`, import.meta.url).href}')`,
    }, scene);
    const status = h('p', { class: 'hfz-op-hint', role: 'status' });
    const cue = h('p', { class: 'hfz-op-cue' }, t(['دیوان را در دست او لمس کنید', 'Touch the book in his hands']));

    const bookEl = h('div', { class: 'hfz-divan-book' },
      h('span', { class: 'hfz-book-spine', 'aria-hidden': 'true' }),
      h('span', { class: 'hfz-book-cover' },
        h('span', { class: 'hfz-cover-frame' },
          h('span', { class: 'hfz-cover-fa', dir: 'rtl' }, 'دیوان حافظ'),
          h('span', { class: 'hfz-cover-en' }, 'Divān-e Hāfez'),
        ),
      ),
      h('span', { class: 'hfz-book-leaves', 'aria-hidden': 'true' },
        h('span', { class: 'hfz-leaf l1' }), h('span', { class: 'hfz-leaf l2' }), h('span', { class: 'hfz-leaf l3' })),
      h('span', { class: 'hfz-book-edge', 'aria-hidden': 'true' }),
      h('span', { class: 'hfz-ribbon', 'aria-hidden': 'true' }),
    );

    // The book falls open and its leaves turn for three to seven seconds
    // before it stops on a page.
    function finishOpen(targetPoem) {
      if (left || settling) return;
      try { document.documentElement.requestFullscreen?.()?.catch?.(() => {}); } catch { /* iPhone has none */ }
      paper.tick(0.75);
      if (reduceMotion) {
        openPoem(targetPoem, true);
        return;
      }
      settling = true;
      bookEl.classList.add('is-flipping');
      stageEl.classList.add('is-flipping');
      const total = 2600 + Math.random() * 4000, began = performance.now();
      const turn = () => {
        if (left || !settling) return;
        const p = (performance.now() - began) / total;
        if (p >= 1) {
          status.textContent = t(['دیوان باز می‌شود…', 'Opening the Divān…']);
          bookEl.classList.add('is-opening');
          settleTimer = setTimeout(() => { if (!left) openPoem(targetPoem, true); }, 420);
          return;
        }
        const passing = HAFEZ_DECK[Math.floor(Math.random() * HAFEZ_DECK.length)];
        status.textContent = t(['غزل ', 'Ghazal ']) + num(passing.sources?.[0] ?? passing.number);
        paper.tick(0.6);
        bookEl.style.setProperty('--turn', Math.round(420 + 480 * p * p) + 'ms');
        settleTimer = setTimeout(turn, 80 + 200 * p * p * p);
      };
      turn();
    }

    const wishInput = h('input', {
      type: 'text',
      class: 'hfz-op-wish',
      dir: 'auto',
      value: wish,
      maxlength: '180',
      autocomplete: 'off',
      'aria-label': t(['نیت شما (دلخواه)', 'Your intention (optional)']),
      placeholder: t(['نیت شما · دلخواه', 'Your intention · optional']),
      onInput: () => { wish = wishInput.value; },
    });
    const form = h('form', { class: 'hfz-op-form', onSubmit: (e) => { e.preventDefault(); wishInput.blur(); } }, wishInput);

    const home = h('button', {
      type: 'button',
      class: 'hfz-sp-icon',
      'aria-label': t(['خانه', 'Home']),
      onClick: () => document.querySelector('header.bar .home, header.bar button')?.click(),
    }, h('span', { 'aria-hidden': 'true' }, '‹'));

    // One gilt word in the other language flips the whole book, as the
    // page's own language button does (the scene covers the page header).
    const langMark = document.querySelector('header .language') && h('button', {
      type: 'button',
      class: 'hfz-op-lang',
      lang: t(['en', 'fa']),
      dir: t(['ltr', 'rtl']),
      'aria-label': t(['Read in English', 'Read in Persian']),
      onClick: () => {
        stopTimers();
        // The room mounts again in the new language; keep the same painting.
        try { localStorage.setItem(POET_KEY, String((poetIdx + POET_PORTRAITS.length - 1) % POET_PORTRAITS.length)); } catch {}
        document.querySelector('header .language')?.click();
      },
    }, t(['English', 'فارسی']));
    const stageEl = h('div', { class: 'hfz-sp-stage hfz-op', role: 'dialog', 'aria-label': t(['فال حافظ', 'Fāl-e Hāfez']) },
      h('div', { class: 'hfz-op-main' },
        canvas,
        h('div', { class: 'hfz-op-book', 'aria-hidden': 'true' }, h('div', { class: 'hfz-book-stage' }, bookEl), status)),
      // A shadow along the bottom holds the cue, the intention and the marks.
      h('div', { class: 'hfz-op-bar' }, home, cue, form, langMark, renderTopBar()),
      renderCircleBanner(),
    );
    return stageEl;
  }

  // The leaf as an open, illustrated Divān: its painting on the left page,
  // the whole ghazal on the right, in Persian or English by the ribbon.
  function wholeGhazal(poem) {
    const g = poem.sources?.[0] ?? poem.number;
    const lines = divanCache?.[g - 1];
    if (!lines) return null;
    const plain = (x) => (x || '').toLowerCase().replace(/[^a-zâ]/g, '');
    const mine = new Map(poem.couplets.map((c) => [plain(c.say), c]));
    let any = false;
    const out = lines.map(([fa, say]) => {
      const c = mine.get(plain(say));
      if (c) any = true;
      return { fa, say, en: c?.en || '', lit: !!c };
    });
    return any ? out : null;
  }

  function leafArt(poem) {
    const i = Math.max(0, HAFEZ_DECK.indexOf(poem));
    const x = i % 4, y = Math.floor((i % 16) / 4);
    const src = new URL(`../assets/art/hafez/leaves/plate${Math.floor(i / 16)}.webp`, import.meta.url).href;
    return h('span', {
      class: 'hfz-sp-artwork',
      role: 'img',
      'aria-label': t([poem.titleFa, poem.titleEn]),
      style: `background-image:url('${src}');background-position:${((256 * x + 2) / 772) * 100}% ${((384 * y + 3) / 1158) * 100}%`,
    });
  }

  // Which way the page is turning on the next draw: 'fwd', 'back' or ''.
  let turn = '';
  const turning = () => { const cls = turn ? ' hfz-turn-' + turn : ''; turn = ''; return cls; };
  const toLeaf = () => { stopTimers(); turn = 'back'; view = 'leaf'; render(); };

  // The interpretation is the next spread of the same book: the painting
  // stays on the left page, the reading is set on the right, and the page
  // turns back to the poem.
  // The reading is the next spread, set as two typeset pages of the same
  // book. The left page opens it (title, your wish, the key couplet between
  // gold rules, the leaf's plate as a vignette); the right carries the text.
  let inked = '';
  function renderReadingSpread() {
    const poem = currentPoem || HAFEZ_DECK[0];
    const g = poem.sources?.[0] ?? poem.number;
    const faNum = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
    const band = (...kids) => h('div', { class: 'hfz-rd-band' }, h('i', {}), h('span', {}, ...kids), h('i', {}));
    const back = h('button', { type: 'button', class: 'hfz-sp-icon', 'aria-label': t(['بازگشت به شعر', 'Back to the poem']), onClick: toLeaf },
      h('span', { 'aria-hidden': 'true' }, '‹'));
    const corner = h('button', { type: 'button', class: 'hfz-rd-corner', 'aria-label': t(['برگشتن به شعر', 'Turn back to the poem']), onClick: toLeaf });
    const [l1, l2] = poem.couplets;
    const quote = l1 ? h('blockquote', { class: 'hfz-rd-quote' },
      h('p', { lang: 'fa', dir: 'rtl' }, l1.fa, l2 ? h('br', {}) : null, l2 ? l2.fa : null),
      l1.en ? h('p', { lang: 'en', dir: 'ltr' }, l1.en + (l2?.en ? ' ' + l2.en : '')) : null) : null;
    // The ink settles once for each new page, not on every redraw.
    const key = poem.number + '/' + (aiReading && aiReading.number === poem.number ? 'live' : 'guide') + '/' + (isRtlMode() ? 'fa' : 'en');
    const fresh = key !== inked;
    inked = key;
    return h('div', { class: 'hfz-sp-stage hfz-sp-reading' + (fresh ? ' hfz-inked' : '') + turning(), role: 'dialog', 'aria-label': t(['تعبیر فال', 'Your reading']) },
      back,
      renderTopBar(),
      h('div', { class: 'hfz-spread', dir: 'ltr' },
        h('section', { class: 'hfz-sp-left hfz-rd-page', dir: t(['rtl', 'ltr']), lang: t(['fa', 'en']) },
          band(h('span', { lang: 'fa', dir: 'rtl' }, 'تعبیر فال')),
          h('div', { class: 'hfz-rd-body' },
            h('h2', { class: 'hfz-rd-title' }, t(['تعبیرِ ', 'Your reading of ']), h('b', {}, t([poem.titleFa, poem.titleEn]))),
            wish.trim() ? h('p', { class: 'hfz-rd-wish', dir: 'auto' }, wish.trim()) : null,
            quote,
            h('div', { class: 'hfz-rd-vig', 'aria-hidden': 'true' }, leafArt(poem))),
          h('div', { class: 'hfz-rd-foot' },
            h('span', { lang: 'fa' }, faNum(g * 2)),
            h('span', {}, t(['دیوان حافظ', 'The Divān of Hafez']))),
          corner),
        h('section', { class: 'hfz-sp-right hfz-sp-text hfz-rd-page', dir: t(['rtl', 'ltr']), lang: t(['fa', 'en']) },
          band(h('span', { lang: 'en', dir: 'ltr' }, 'for you'), ' · ', h('span', { lang: 'fa', dir: 'rtl' }, 'برای تو')),
          h('div', { class: 'hfz-sp-scroll' }, renderReadingView()),
          h('div', { class: 'hfz-rd-foot' },
            h('span', {}, t(['تعبیر فال', 'Your reading'])),
            h('span', { lang: 'fa' }, faNum(g * 2 + 1))),
        ),
      ),
    );
  }

  function renderLeafView() {
    const poem = currentPoem || HAFEZ_DECK[0];
    const g = poem.sources?.[0] ?? poem.number;
    if (!divanCache) loadFullDivan().then(() => { if (!left && view === 'leaf') render(); }).catch(() => {});
    const lines = wholeGhazal(poem) || poem.couplets.map((c) => ({ ...c, lit: true }));
    const rows = [];
    for (let i = 0; i < lines.length; i += 2) rows.push(lines.slice(i, i + 2));
    const isEn = side === 'en';
    const faNum = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
    const poemRows = rows.map((r) => h('div', { class: 'hfz-sp-bayt' + (r.some((l) => l.lit) ? ' hfz-lit' : '') + (isEn ? ' hfz-sp-en' : '') },
      ...r.map((l) => isEn
        ? h('span', { class: 'hfz-sp-say' }, l.en ? h('span', {}, l.en) : null, h('small', {}, l.say))
        : h('span', { class: 'hfz-sp-say', lang: 'fa', dir: 'rtl' }, l.fa))));
    const notes = (poem.words || []).map((w, i) => h('span', {},
      h('b', {}, isEn ? String(i + 1) : faNum(i + 1)), ' ',
      h('span', { lang: 'fa', dir: 'rtl' }, w.fa), ' · ', h('span', { dir: 'ltr' }, w.en)));
    const flipTo = isEn ? 'fa' : 'en';
    const ribbon = h('button', {
      type: 'button',
      class: 'hfz-sp-ribbon',
      'aria-label': isEn ? 'فارسی' : 'English',
      onClick: () => { side = flipTo; try { localStorage.setItem(SIDE_KEY, flipTo); } catch {} render(); },
    }, isEn ? 'فا' : 'EN');
    const back = h('button', {
      type: 'button',
      class: 'hfz-sp-icon',
      'aria-label': t(['بازگشت', 'Back']),
      onClick: () => { stopTimers(); abortAi(); nextPoet(); if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {}); view = 'book'; render(); },
    }, h('span', { 'aria-hidden': 'true' }, '‹'));
    const next = h('button', {
      type: 'button',
      class: 'hfz-sp-next hfz-first',
      onClick: () => { turn = 'fwd'; view = 'reading'; persist(); render(); },
    }, t(['تعبیر', 'Reading']), h('span', { 'aria-hidden': 'true' }, ' ›'));
    return h('div', { class: 'hfz-sp-stage' + turning(), role: 'dialog', 'aria-label': t([poem.titleFa, poem.titleEn]) },
      back,
      h('div', { class: 'hfz-spread', dir: 'ltr' },
        h('section', { class: 'hfz-sp-left' },
          h('div', { class: 'hfz-sp-art' }, leafArt(poem)),
          h('div', { class: 'hfz-sp-caption' },
            h('div', {}, h('b', {}, t([poem.titleFa, poem.titleEn])), h('small', {}, t(['غزل ', 'Ghazal ']) + num(g))),
            next)),
        h('section', { class: 'hfz-sp-right', dir: isEn ? 'ltr' : 'rtl', lang: isEn ? 'en' : 'fa' },
          ribbon,
          h('div', { class: 'hfz-sp-head' },
            h('span', {}, isEn ? 'The Divān of Hafez' : 'دیوان حافظ'),
            h('span', {}, isEn ? 'Leaf ' + (HAFEZ_DECK.indexOf(poem) + 1) : 'برگ ' + faNum(HAFEZ_DECK.indexOf(poem) + 1))),
          h('h2', {}, isEn ? 'Ghazal ' + g : 'غزل ' + faNum(g)),
          h('div', { class: 'hfz-sp-poem' }, ...poemRows),
          notes.length ? h('div', { class: 'hfz-sp-notes' }, ...notes) : null,
        ),
      ),
    );
  }

  function renderSymbolsGuide(poem) {
    const sourceText = poem.couplets.map((c) => c.fa).join('\n')
      + (fullCouplets ? '\n' + fullCouplets.map((pair) => pair[0]).join('\n') : '');
    const hits = scanSymbols(sourceText, 4);
    if (!hits.length) return null;

    // On the reading spread the notes lie open as red-ink glosses.
    return h('details', { class: 'hfz-symbols', open: view === 'reading' ? '' : null },
      h('summary', { class: 'hfz-symbols-summary' },
        h('span', { class: 'hfz-symbols-title' },
          h('span', { class: 'hfz-symbols-main' }, t(['شرح نمادهای غزل', 'Classical Symbols in This Ghazal'])),
          h('span', {
            class: 'hfz-symbols-sub',
            lang: isRtlMode() ? 'en' : 'fa',
            dir: isRtlMode() ? 'ltr' : 'rtl',
          }, isRtlMode() ? 'Classical Symbols in This Ghazal' : 'شرح نمادهای غزل'),
        ),
        h('em', { class: 'hfz-symbols-count' }, num(hits.length)),
      ),
      h('div', { class: 'hfz-symbol-grid' },
        ...hits.map((s) =>
          h('section', { class: 'hfz-symbol-card' },
            h('header', { class: 'hfz-symbol-head' },
              h('b', { lang: 'fa', dir: 'rtl' }, s.word),
              h('span', { class: 'hfz-symbol-say', dir: 'ltr' }, s.say),
              h('span', { class: 'hfz-symbol-lit' },
                h('span', { dir: 'ltr' }, s.litEn),
                h('span', { class: 'hfz-bi-dot', 'aria-hidden': 'true' }, '·'),
                h('span', { lang: 'fa', dir: 'rtl' }, s.litFa),
              ),
            ),
            h('div', { class: 'hfz-symbol-layers' },
              h('div', { class: 'hfz-symbol-layer' },
                h('span', { class: 'hfz-symbol-tag' },
                  h('span', { dir: 'ltr' }, 'Earthly'),
                  h('span', { class: 'hfz-bi-dot', 'aria-hidden': 'true' }, '·'),
                  h('span', { lang: 'fa', dir: 'rtl' }, 'ظاهر'),
                ),
                h('p', { lang: 'en', dir: 'ltr' }, s.earthEn),
                h('p', { lang: 'fa', dir: 'rtl' }, s.earthFa),
              ),
              h('div', { class: 'hfz-symbol-layer hfz-symbol-mystic' },
                h('span', { class: 'hfz-symbol-tag' },
                  h('span', { dir: 'ltr' }, 'Mystical'),
                  h('span', { class: 'hfz-bi-dot', 'aria-hidden': 'true' }, '·'),
                  h('span', { lang: 'fa', dir: 'rtl' }, 'عرفانی'),
                ),
                h('p', { lang: 'en', dir: 'ltr' }, s.mysticEn),
                h('p', { lang: 'fa', dir: 'rtl' }, s.mysticFa),
              ),
            ),
          ),
        ),
      ),
    );
  }

  function renderReflectionSection(poem) {
    const rtl = isRtlMode();
    const hasLive = !!(aiReading && aiReading.number === poem.number && (aiReading.readingFa || aiReading.readingEn));
    const liveText = hasLive
      ? (rtl ? (aiReading.readingFa || aiReading.readingEn) : (aiReading.readingEn || aiReading.readingFa))
      : '';
    const liveOmen = hasLive
      ? (rtl ? (aiReading.omenFa || aiReading.omenEn) : (aiReading.omenEn || aiReading.omenFa))
      : '';
    const paras = liveText ? liveText.split(/\n{2,}/).filter(Boolean) : [];

    const nodes = [
      h('div', { class: 'hfz-ref-head' },
        h('h3', { class: 'hfz-subhead' },
          hasLive
            ? t(['تفسیر زندهٔ حافظ', 'Live Reflection from Hāfez'])
            : t(['تفسیر و پیام غزل', 'Reflection'])),
        aiLoading
          ? h('span', { class: 'hfz-ai-pill', role: 'status' }, t(['در حال پرسش از حافظ…', 'Asking Hāfez…']))
          : hasLive
            ? h('span', { class: 'hfz-ai-pill is-live' }, t(['✦ زنده', '✦ Live']))
            : null,
      ),
    ];

    if (hasLive && paras.length) {
      if (liveOmen) {
        nodes.push(h('p', { class: 'hfz-ai-omen', dir: rtl ? 'rtl' : 'ltr' }, liveOmen));
      }
      paras.forEach((p, idx) => {
        if (idx === paras.length - 1 && paras.length > 1) {
          nodes.push(
            h('div', { class: 'hfz-step-box', dir: rtl ? 'rtl' : 'ltr' },
              h('strong', {}, t(['گام کوچک برای امروز:', 'Take this with you:'])),
              h('p', {}, p),
            ),
          );
        } else {
          nodes.push(h('p', { class: 'hfz-ref-para', dir: rtl ? 'rtl' : 'ltr' }, p));
        }
      });

      if (LIVE_ORACLE) {
        if (aiReading.followUpQ && (aiReading.replyFa || aiReading.replyEn)) {
          const replyText = rtl
            ? (aiReading.replyFa || aiReading.replyEn)
            : (aiReading.replyEn || aiReading.replyFa);
          nodes.push(
            h('div', { class: 'hfz-followup-answer' },
              h('p', { class: 'hfz-followup-q', dir: 'auto' },
                h('strong', {}, t(['پرسش شما: ', 'Your question: '])), aiReading.followUpQ),
              h('p', { class: 'hfz-ref-para', dir: rtl ? 'rtl' : 'ltr' }, replyText),
            ),
          );
        } else if (navigator.onLine !== false) {
          const fqId = 'hfz-followup-input';
          const fqInput = h('textarea', {
            id: fqId,
            class: 'hfz-followup-input',
            rows: '2',
            maxlength: '400',
            dir: 'auto',
            readonly: followUpBusy,
            placeholder: t(['یک پرسش کوتاه دربارهٔ این غزل بپرسید…', 'Ask one brief follow-up question about this poem…']),
            onInput: () => { followUpDraft = fqInput.value; },
          });
          fqInput.value = followUpDraft;

          nodes.push(
            h('form', { class: 'hfz-followup-form', onSubmit: askFollowUp },
              h('label', { class: 'hfz-followup-label', for: fqId },
                t(['یک پرسش تکمیلی از حافظ', 'Ask Hāfez one follow-up question'])),
              fqInput,
              followUpError
                ? h('p', { class: 'hfz-followup-err', role: 'status' },
                  t(['پاسخ آماده نشد — دوباره تلاش کنید.', 'Could not reach Hāfez just now — please try once more.']))
                : null,
              h('div', { class: 'hfz-followup-actions' },
                h('button', {
                  type: 'submit',
                  class: 'hfz-btn-ghost',
                  disabled: followUpBusy,
                }, followUpBusy
                  ? t(['در حال پاسخ…', 'Listening…'])
                  : t(['بپرس ✦', 'Ask Once ✦'])),
              ),
            ),
          );
        }
      }
    } else {
      nodes.push(h('p', { class: 'hfz-ref-para' }, t(moodFor(poem))));
    }

    return h('section', { class: 'hfz-reflection' }, ...nodes);
  }

  function renderReadingView() {
    const poem = currentPoem || HAFEZ_DECK[0];
    const inJournal = journal.some((j) => j.number === poem.number && j.wish === wish.trim());

    // One language on screen at a time, with one flip.
    const coupletNodes = poem.couplets.map((c) =>
      h('div', { class: 'hfz-couplet' },
        h('p', { class: 'hfz-en', dir: 'ltr' }, c.en),
        showTranslit && c.say ? h('p', { class: 'hfz-say', dir: 'ltr' }, c.say) : null,
      ),
    );
    const flipBtn = (key, label) => h('button', {
      type: 'button',
      'aria-pressed': String(side === key),
      lang: key,
      onClick: () => { side = key; try { localStorage.setItem(SIDE_KEY, key); } catch {} render(); },
    }, label);
    const flip = h('div', { class: 'hfz-flip', role: 'group', 'aria-label': t(['زبان شعر', 'Language of the poem']) },
      flipBtn('fa', 'فارسی'), flipBtn('en', 'English'));

    const wordsBlock = poem.words?.length
      ? h('div', { class: 'hfz-words', 'aria-label': t(['واژه‌های کلیدی غزل', 'Key words in this ghazal']) },
        ...poem.words.map((w) =>
          h('span', { class: 'hfz-word-chip' },
            h('strong', { dir: 'rtl' }, w.fa),
            ' · ',
            h('span', { dir: 'ltr' }, w.en),
          ),
        ),
      )
      : null;

    const completeSection = h('div', { class: 'hfz-complete-wrap' });
    if (showComplete && fullCouplets) {
      completeSection.append(
        h('div', { class: 'hfz-complete-box', dir: 'rtl' },
          h('h3', { class: 'hfz-subhead' }, t(['متن کامل غزل از دیوان حافظ', 'Complete Persian Ghazal'])),
          ...fullCouplets.map((pair) => h('p', { class: 'hfz-full-line' }, pair[0])),
        ),
      );
    }

    const toggleCompleteBtn = h('button', {
      type: 'button',
      class: 'hfz-btn-ghost',
      onClick: async () => {
        if (showComplete) {
          showComplete = false;
          render();
          return;
        }
        const all = await loadFullDivan().catch(() => null);
        if (all && all[poem.number - 1]) {
          fullCouplets = all[poem.number - 1];
          showComplete = true;
          render();
        }
      },
    }, showComplete
      ? t(['بستن متن کامل', 'Hide full ghazal'])
      : t(['متن کامل غزل (دیوان)', 'Read full Persian ghazal']));

    const translitBtn = h('button', {
      type: 'button',
      class: 'hfz-btn-ghost',
      'aria-pressed': String(showTranslit),
      onClick: () => {
        showTranslit = !showTranslit;
        persist();
        render();
      },
    }, showTranslit
      ? t(['پنهان کردن آوانویسی', 'Hide pronunciation'])
      : t(['نمایش آوانویسی', 'Show pronunciation']));

    const saveJournalBtn = h('button', {
      type: 'button',
      class: 'hfz-btn-ghost',
      disabled: inJournal,
      onClick: () => {
        journal = [
          { number: poem.number, titleFa: poem.titleFa, titleEn: poem.titleEn, wish: wish.trim(), at: Date.now() },
          ...journal,
        ].slice(0, 24);
        saveJournal(journal);
        render();
      },
    }, inJournal ? t(['در دفترچه ذخیره شد ✓', 'Saved in Journal ✓']) : t(['ذخیره در دفترچه', 'Save to Journal']));

    const againBtn = h('button', {
      type: 'button',
      class: 'hfz-btn-primary hfz-first',
      onClick: () => {
        abortAi();
        nextPoet();
        view = 'book';
        render();
      },
    }, t(['نیت و فال تازه', 'Draw Another Poem']));

    const finishBtn = h('button', {
      type: 'button',
      class: 'hfz-btn-ghost',
      onClick: () => win({ score: Math.max(1, drawCount) }),
    }, t(['پایان و ثبت یادگاری', 'Finish & Collect Keepsake']));

    const circlePassBtn = circleActive
      ? h('button', {
        type: 'button',
        class: 'hfz-btn-primary hfz-first',
        onClick: passCircleTurn,
      }, circleTurn < CIRCLE_SIZE
        ? t([
          `نوبت مهمان ${num(circleTurn + 1)} از ${num(CIRCLE_SIZE)}`,
          `Pass to Guest ${num(circleTurn + 1)} of ${num(CIRCLE_SIZE)}`,
        ])
        : t(['نمایش خلاصهٔ دورهمی ۶ نفره', 'View Circle Summary']))
      : null;

    const circleExitBtn = circleActive
      ? h('button', {
        type: 'button',
        class: 'hfz-btn-ghost',
        onClick: exitCircle,
      }, t(['پایان دورهمی', 'End Circle']))
      : null;

    const readingBanner = poetHero(poetIdx, true);

    return h('article', { class: 'hfz-page' },
      renderCircleBanner(),
      readingBanner,
      h('header', { class: 'hfz-page-head' },
        h('span', { class: 'hfz-ghazal-num' }, t(['غزل ', 'Ghazal ']) + num(poem.sources?.[0] ?? poem.number)),
        h('h2', { class: 'hfz-poem-title', dir: 'rtl' }, poem.titleFa),
        h('p', { class: 'hfz-poem-sub', dir: 'ltr' }, poem.titleEn),
      ),
      wish.trim()
        ? h('p', { class: 'hfz-wish-echo' },
          h('strong', {}, t(['نیت شما: ', 'Your wish: '])), wish.trim())
        : null,
      flip,
      side === 'fa' ? h('div', { class: 'hfz-printed', dir: 'rtl', lang: 'fa' },
        h('p', { class: 'hfz-printed-head' }, 'غزل ' + (poem.sources?.[0] ?? poem.number).toLocaleString('fa-IR', { useGrouping: false })),
        ...poem.couplets.reduce((rows, c, i) => {
          if (i % 2 === 0) rows.push(h('p', { class: 'hfz-print-bayt' }, h('span', { class: 'hfz-m1' }, c.fa)));
          else rows.at(-1).append(h('span', { class: 'hfz-m2' }, c.fa));
          return rows;
        }, [])) : h('div', { class: 'hfz-couplets' }, ...coupletNodes),
      renderReflectionSection(poem),
      renderSymbolsGuide(poem),
      wordsBlock,
      h('div', { class: 'hfz-tools-row' }, toggleCompleteBtn, translitBtn, circleActive ? null : saveJournalBtn),
      completeSection,
      circleActive
        ? h('div', { class: 'hfz-actions' }, circlePassBtn, circleExitBtn)
        : h('div', { class: 'hfz-actions' }, againBtn, finishBtn),
      h('p', { class: 'hfz-credit' },
        t(['موسیقی سه‌تار: لیث (CC BY-SA 3.0) · غزل‌ها از گنجور', 'Setar audio: Leyth (CC BY-SA 3.0) · Poems via Ganjoor'])),
    );
  }

  function renderIndexView() {
    const searchInput = h('input', {
      type: 'search',
      class: 'hfz-wish-input',
      dir: 'auto',
      value: indexQuery,
      'aria-label': t(['جست‌وجو در ۷۸ غزل حافظ', 'Search 78 ghazals of Hāfez']),
      placeholder: t(['جست‌وجو بر اساس واژه یا شمارهٔ غزل…', 'Search by word or ghazal number…']),
      onInput: () => {
        indexQuery = searchInput.value;
        const grid = shell.querySelector('.hfz-index-grid');
        if (grid) grid.replaceChildren(...buildIndexItems());
      },
    });

    function buildIndexItems() {
      const term = indexQuery.trim().toLowerCase();
      const filtered = HAFEZ_DECK.filter((p) => !term
        || String(p.number).includes(term)
        || p.titleFa.includes(term)
        || p.titleEn.toLowerCase().includes(term)
        || p.couplets.some((c) => c.fa.includes(term) || c.en.toLowerCase().includes(term)));
      if (!filtered.length) {
        return [h('p', { class: 'hfz-empty' }, t(['غزلی با این عبارت پیدا نشد.', 'No matching ghazal found.']))];
      }
      return filtered.map((p) =>
        h('button', {
          type: 'button',
          class: 'hfz-index-card',
          onClick: () => openPoem(p, false),
        },
          h('span', { class: 'hfz-index-num' }, t(['غزل ', 'Ghazal ']) + num(p.number)),
          h('strong', { class: 'hfz-index-fa', dir: 'rtl' }, p.titleFa),
          h('span', { class: 'hfz-index-en', dir: 'ltr' }, p.titleEn),
        ),
      );
    }

    return h('div', { class: 'hfz-panel' },
      searchInput,
      h('div', { class: 'hfz-index-grid' }, ...buildIndexItems()),
    );
  }

  function renderJournalView() {
    if (!journal.length) {
      return h('div', { class: 'hfz-panel' },
        h('p', { class: 'hfz-empty' },
          t(['هنوز فالی ذخیره نکرده‌اید. پس از باز کردن دیوان می‌توانید هر غزل را اینجا نگه دارید.',
            'No saved poems yet. After opening the Divān, tap Save to Journal to keep a poem here.'])),
        h('div', { class: 'hfz-actions' },
          h('button', { type: 'button', class: 'hfz-btn-primary hfz-first', onClick: () => { view = 'book'; render(); } },
            t(['بازگشت به دیوان', 'Return to the Divān']))),
      );
    }
    return h('div', { class: 'hfz-panel' },
      h('div', { class: 'hfz-index-grid' },
        ...journal.map((entry, idx) => {
          const poem = HAFEZ_DECK.find((p) => p.number === entry.number) || HAFEZ_DECK[0];
          return h('div', { class: 'hfz-journal-row' },
            h('button', {
              type: 'button',
              class: 'hfz-index-card',
              onClick: () => { wish = entry.wish || ''; openPoem(poem, false); },
            },
              h('span', { class: 'hfz-index-num' }, t(['غزل ', 'Ghazal ']) + num(entry.number)),
              h('strong', { class: 'hfz-index-fa', dir: 'rtl' }, entry.titleFa),
              entry.wish ? h('span', { class: 'hfz-journal-wish' }, entry.wish) : h('span', { class: 'hfz-index-en' }, entry.titleEn),
            ),
            h('button', {
              type: 'button',
              class: 'hfz-del-btn',
              'aria-label': t(['حذف از دفترچه', 'Remove from journal']),
              onClick: () => {
                journal.splice(idx, 1);
                saveJournal(journal);
                render();
              },
            }, '×'),
          );
        }),
      ),
    );
  }

  function renderCircleSummaryView() {
    return h('div', { class: 'hfz-panel' },
      poetHero(poetIdx, true),
      h('header', { class: 'hfz-page-head' },
        h('span', { class: 'hfz-ghazal-num' }, t(['دورهمی ۶ نفره کامل شد', 'Family Circle Complete'])),
        h('h2', { class: 'hfz-poem-title' }, t(['شش غزل یگانهٔ امشب', 'Tonight’s Six Unique Ghazals'])),
        h('p', { class: 'hfz-poem-sub' },
          t([
            'هر شش مهمان غزل ویژهٔ خود را خواندند و نیت‌های خصوصی پاک شد.',
            'All six guests received a unique ghazal and private wishes were cleared.',
          ])),
      ),
      h('div', { class: 'hfz-index-grid' },
        ...circleDraws.map((item) => {
          const poem = HAFEZ_DECK.find((p) => p.number === item.number) || HAFEZ_DECK[0];
          return h('button', {
            type: 'button',
            class: 'hfz-index-card',
            onClick: () => {
              wish = '';
              openPoem(poem, false);
            },
          },
            h('span', { class: 'hfz-index-num' },
              `${t(['مهمان ', 'Guest '])}${num(item.turn)} · ${t(['غزل ', 'Ghazal '])}${num(item.number)}`),
            h('strong', { class: 'hfz-index-fa', dir: 'rtl' }, item.titleFa),
            h('span', { class: 'hfz-index-en', dir: 'ltr' }, item.titleEn),
          );
        }),
      ),
      h('div', { class: 'hfz-actions' },
        h('button', {
          type: 'button',
          class: 'hfz-btn-primary hfz-first',
          onClick: startCircle,
        }, t(['آغاز دورهمی تازه', 'Start New Circle'])),
        h('button', {
          type: 'button',
          class: 'hfz-btn-ghost',
          onClick: exitCircle,
        }, t(['بازگشت به دیوان', 'Return to Divān'])),
        h('button', {
          type: 'button',
          class: 'hfz-btn-ghost',
          onClick: () => win({ score: CIRCLE_SIZE }),
        }, t(['پایان و ثبت یادگاری', 'Finish & Collect Keepsake'])),
      ),
    );
  }

  function render() {
    const body = view === 'circle-summary'
      ? renderCircleSummaryView()
      : view === 'reading'
        ? renderReadingSpread()
        : view === 'leaf'
          ? renderLeafView()
        : view === 'index'
          ? renderIndexView()
          : view === 'journal'
            ? renderJournalView()
            : renderBookView();
    shell.replaceChildren(...(view === 'book' || view === 'leaf' || view === 'reading' ? [] : [renderTopBar()]), body);
    if (view !== 'book' && !history.state?.hfz) history.pushState({ ...history.state, hfz: 1 }, '');
  }
  // The phone's back gesture returns to the book instead of leaving the room.
  function onPop() {
    if (left || view === 'book') return;
    stopTimers();
    if (circleActive && view === 'reading') return render();
    if (view === 'reading' && currentPoem) { turn = 'back'; view = 'leaf'; return render(); }
    view = 'book';
    render();
  }
  addEventListener('popstate', onPop);

  render();

  if (view === 'reading' && currentPoem && !aiReading && LIVE_ORACLE && navigator.onLine !== false) {
    requestLiveHafez(currentPoem);
  }

  return () => {
    left = true;
    if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
    removeEventListener('popstate', onPop);
    abortAi();
    stopTimers();
    stopSetar();
    paper.close();
  };
}
