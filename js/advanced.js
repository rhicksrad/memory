// The advanced English deck, for a player whose English is already good:
// phrasal verbs, idioms and harder everyday words. Each has its Farsi
// meaning, an example sentence in both languages, the exact words that fill
// the gap in the sentence, and three look-alike wrong answers in the same
// form. Farsi should be checked by a native speaker.
export const KINDS = {
  phrasal: ['فعل دوکلمه‌ای', 'Phrasal verb'],
  idiom: ['اصطلاح', 'Idiom'],
  word: ['کلمه', 'Word'],
};

const P = 'phrasal';
const I = 'idiom';
const W = 'word';

// [id, kind, English, Farsi meaning, example, Farsi example, gap answer, [wrong answers]]
const ROWS = [
  ['put-off', P, 'put off', 'به تعویق انداختن، عقب انداختن', 'We had to put off the trip until spring.', 'مجبور شدیم سفر را تا بهار عقب بیندازیم.', 'put off', ['put on', 'put up', 'put out']],
  ['look-after', P, 'look after', 'مراقبت کردن از', 'My daughter looks after the garden when I travel.', 'وقتی سفر می‌روم، دخترم از باغچه مراقبت می‌کند.', 'looks after', ['looks for', 'looks into', 'looks up']],
  ['run-out-of', P, 'run out of', 'تمام کردن، ته کشیدن', 'We’ve run out of sugar, so I’ll buy some.', 'شکرمان تمام شده، پس کمی می‌خرم.', 'run out of', ['run into', 'run over', 'run off with']],
  ['come-across', P, 'come across', 'اتفاقی پیدا کردن', 'I came across an old photo of my parents.', 'اتفاقی یک عکس قدیمی از پدر و مادرم پیدا کردم.', 'came across', ['came along', 'came over', 'came up']],
  ['get-over', P, 'get over', 'خوب شدن از، کنار آمدن با', 'It took her a week to get over the cold.', 'یک هفته طول کشید تا از سرماخوردگی خوب شود.', 'get over', ['get by', 'get on', 'get away']],
  ['give-up', P, 'give up', 'کنار گذاشتن، دست کشیدن از', 'He gave up sugar in his tea.', 'او شکر ریختن در چایش را کنار گذاشت.', 'gave up', ['gave in', 'gave away', 'gave out']],
  ['turn-down', P, 'turn down', 'کم کردن (صدا)؛ رد کردن', 'Could you turn down the radio, please?', 'لطفاً صدای رادیو را کم می‌کنید؟', 'turn down', ['turn up', 'turn over', 'turn in']],
  ['catch-up', P, 'catch up', 'از حال هم باخبر شدن', 'Let’s meet for tea and catch up.', 'بیا برای چای همدیگر را ببینیم و از حال هم باخبر شویم.', 'catch up', ['catch on', 'catch out', 'keep up']],
  ['figure-out', P, 'figure out', 'فهمیدن، سر درآوردن', 'I can’t figure out how this new phone works.', 'نمی‌توانم بفهمم این گوشی جدید چطور کار می‌کند.', 'figure out', ['fill out', 'hand out', 'carry out']],
  ['drop-by', P, 'drop by', 'سر زدن', 'My neighbor dropped by with some fresh bread.', 'همسایه‌ام با کمی نان تازه به ما سر زد.', 'dropped by', ['dropped off', 'dropped out', 'passed out']],
  ['set-off', P, 'set off', 'راه افتادن', 'We set off early to avoid the traffic.', 'زود راه افتادیم تا به ترافیک نخوریم.', 'set off', ['set up', 'set aside', 'set in']],
  ['bring-up', P, 'bring up', 'بزرگ کردن (بچه)', 'She brought up four children in Shiraz.', 'او چهار فرزند را در شیراز بزرگ کرد.', 'brought up', ['brought in', 'brought out', 'brought back']],
  ['take-after', P, 'take after', 'به کسی رفتن، شبیه کسی بودن', 'My grandson takes after his grandfather.', 'نوه‌ام به پدربزرگش رفته است.', 'takes after', ['takes over', 'takes on', 'takes in']],
  ['hold-on', P, 'hold on', 'صبر کردن (یک لحظه)', 'Hold on a moment, I’ll get a pen.', 'یک لحظه صبر کنید، یک خودکار بیاورم.', 'Hold on', ['Hold up', 'Hold off', 'Hang up']],
  ['pick-up', P, 'pick up', 'دنبال کسی رفتن، سوار کردن', 'Can you pick me up from the station?', 'می‌توانی از ایستگاه دنبالم بیایی؟', 'pick me up', ['pick me out', 'pick on me', 'put me up']],
  ['fill-in', P, 'fill in', 'پر کردن (فرم)', 'Please fill in this form at the front desk.', 'لطفاً این فرم را در پذیرش پر کنید.', 'fill in', ['fill up', 'fall in', 'give in']],
  ['call-back', P, 'call back', 'دوباره تماس گرفتن', 'The doctor’s office will call you back this afternoon.', 'مطب پزشک امروز بعدازظهر دوباره با شما تماس می‌گیرد.', 'call you back', ['call you off', 'call on you', 'call you in']],
  ['call-off', P, 'call off', 'لغو کردن', 'They called off the picnic because of the rain.', 'پیک‌نیک را به خاطر باران لغو کردند.', 'called off', ['called back', 'called up', 'called on']],
  ['look-forward-to', P, 'look forward to', 'مشتاقانه منتظر بودن', 'I’m looking forward to Nowruz.', 'مشتاقانه منتظر نوروز هستم.', 'looking forward to', ['looking up to', 'looking back on', 'looking out for']],
  ['get-along-with', P, 'get along with', 'رابطهٔ خوب داشتن با', 'She gets along well with her neighbors.', 'او با همسایه‌هایش رابطهٔ خوبی دارد.', 'gets along', ['gets away', 'gets around', 'gets over']],

  ['piece-of-cake', I, 'a piece of cake', 'خیلی آسان، مثل آب خوردن', 'The crossword was a piece of cake.', 'جدول کلمات متقاطع مثل آب خوردن بود.', 'a piece of cake', ['a pinch of salt', 'a cup of tea', 'a slice of bread']],
  ['under-the-weather', I, 'under the weather', 'کمی ناخوش، بی‌حال', 'I’m feeling a bit under the weather today.', 'امروز کمی حالم خوب نیست.', 'under the weather', ['over the moon', 'on the ball', 'out of the blue']],
  ['over-the-moon', I, 'over the moon', 'از خوشحالی در پوست خود نگنجیدن', 'She was over the moon when her grandson was born.', 'وقتی نوه‌اش به دنیا آمد، از خوشحالی در پوست خود نمی‌گنجید.', 'over the moon', ['under the weather', 'in hot water', 'on thin ice']],
  ['blue-moon', I, 'once in a blue moon', 'خیلی به ندرت', 'We eat out once in a blue moon.', 'ما خیلی به ندرت بیرون غذا می‌خوریم.', 'once in a blue moon', ['once upon a time', 'in the nick of time', 'at the drop of a hat']],
  ['break-the-ice', I, 'break the ice', 'یخ جمع را باز کردن', 'He told a funny story to break the ice.', 'یک داستان خنده‌دار تعریف کرد تا یخ جمع باز شود.', 'break the ice', ['break a leg', 'spill the beans', 'hit the road']],
  ['spill-the-beans', I, 'spill the beans', 'راز را لو دادن', 'Don’t spill the beans about the party!', 'دربارهٔ مهمانی چیزی لو نده!', 'spill the beans', ['break the ice', 'hit the sack', 'bite the bullet']],
  ['pull-my-leg', I, 'pull someone’s leg', 'سر به سر کسی گذاشتن', 'You’re pulling my leg!', 'داری سر به سرم می‌گذاری!', 'pulling my leg', ['pulling my hair', 'making my day', 'keeping my word']],
  ['nick-of-time', I, 'in the nick of time', 'درست سر بزنگاه', 'We reached the bus stop in the nick of time.', 'درست سر بزنگاه به ایستگاه اتوبوس رسیدیم.', 'in the nick of time', ['in the long run', 'once in a blue moon', 'at the drop of a hat']],
  ['arm-and-leg', I, 'cost an arm and a leg', 'خیلی گران تمام شدن', 'That new sofa cost an arm and a leg.', 'آن مبل جدید خیلی گران تمام شد.', 'an arm and a leg', ['a leg to stand on', 'an eye for an eye', 'a hand and a foot']],
  ['hit-the-road', I, 'hit the road', 'راه افتادن', 'It’s getting late; we should hit the road.', 'دیر شده، باید راه بیفتیم.', 'hit the road', ['hit the sack', 'hit the roof', 'hit the books']],
  ['hit-the-sack', I, 'hit the sack', 'رفتن به رختخواب', 'I’m tired, so I’m going to hit the sack.', 'خسته‌ام، پس می‌روم بخوابم.', 'hit the sack', ['hit the road', 'hit the roof', 'hit the books']],
  ['keep-an-eye-on', I, 'keep an eye on', 'حواس (کسی) به چیزی بودن', 'Could you keep an eye on the rice while I answer the door?', 'تا در را باز می‌کنم، حواست به برنج باشد؟', 'keep an eye on', ['keep a lid on', 'turn a blind eye to', 'see eye to eye with']],
  ['blessing-in-disguise', I, 'a blessing in disguise', 'خیری که اول شر به نظر می‌رسید', 'Missing that train was a blessing in disguise.', 'جا ماندن از آن قطار، در واقع به نفعمان شد. (عدو شود سبب خیر…)', 'a blessing in disguise', ['a storm in a teacup', 'a drop in the ocean', 'a wolf in sheep’s clothing']],
  ['apple-of-my-eye', I, 'the apple of my eye', 'نور چشم، عزیز دل', 'My granddaughter is the apple of my eye.', 'نوه‌ام نور چشم من است.', 'the apple of my eye', ['the salt of the earth', 'the talk of the town', 'the light of day']],
  ['drop-in-the-ocean', I, 'a drop in the ocean', 'قطره‌ای در دریا، خیلی ناچیز', 'Our donation is just a drop in the ocean.', 'کمک ما فقط قطره‌ای در دریاست.', 'a drop in the ocean', ['a piece of cake', 'a storm in a teacup', 'a blessing in disguise']],
  ['feeling-blue', I, 'feel blue', 'دلگیر بودن، دل‌گرفته بودن', 'She has been feeling blue since her friend moved away.', 'از وقتی دوستش رفته، دلش گرفته است.', 'feeling blue', ['seeing red', 'feeling green', 'out of the blue']],

  ['reluctant', W, 'reluctant', 'بی‌میل، دودل', 'He was reluctant to see the doctor.', 'دلش نمی‌خواست پیش پزشک برود.', 'reluctant', ['relevant', 'reliable', 'resilient']],
  ['grateful', W, 'grateful', 'سپاسگزار، قدردان', 'I’m so grateful for your help.', 'خیلی از کمکتان سپاسگزارم.', 'grateful', ['graceful', 'grumpy', 'greedy']],
  ['appointment', W, 'appointment', 'وقت قبلی، قرار ملاقات', 'I have a dentist appointment on Tuesday.', 'سه‌شنبه وقت دندانپزشکی دارم.', 'appointment', ['apartment', 'agreement', 'announcement']],
  ['prescription', W, 'prescription', 'نسخهٔ پزشک', 'The pharmacist filled my prescription.', 'داروساز نسخه‌ام را پیچید.', 'prescription', ['description', 'subscription', 'prediction']],
  ['neighborhood', W, 'neighborhood', 'محله', 'Our neighborhood has a lovely bakery.', 'محلهٔ ما یک نانوایی دوست‌داشتنی دارد.', 'neighborhood', ['childhood', 'brotherhood', 'likelihood']],
  ['receipt', W, 'receipt', 'رسید (خرید)', 'Keep the receipt in case you need to return it.', 'رسید را نگه دارید، شاید لازم شد پسش بدهید.', 'receipt', ['recipe', 'receiver', 'reception']],
  ['recipe', W, 'recipe', 'دستور پخت', 'This is my mother’s recipe for ghormeh sabzi.', 'این دستور پخت قورمه‌سبزی مادرم است.', 'recipe', ['receipt', 'remedy', 'record']],
  ['thoughtful', W, 'thoughtful', 'باملاحظه، سنجیده', 'What a thoughtful gift!', 'چه هدیهٔ سنجیده‌ای!', 'thoughtful', ['thoughtless', 'playful', 'doubtful']],
  ['exhausted', W, 'exhausted', 'خیلی خسته، از پا افتاده', 'After the wedding, everyone was exhausted.', 'بعد از عروسی، همه از پا افتاده بودند.', 'exhausted', ['excited', 'expected', 'extended']],
  ['nostalgic', W, 'nostalgic', 'دلتنگ گذشته', 'Old songs make me feel nostalgic.', 'آهنگ‌های قدیمی دلم را برای گذشته تنگ می‌کنند.', 'nostalgic', ['nervous', 'noticeable', 'nauseous']],
  ['generous', W, 'generous', 'دست‌ودل‌باز، بخشنده', 'Our host was very generous.', 'میزبانمان خیلی دست‌ودل‌باز بود.', 'generous', ['genuine', 'generic', 'jealous']],
  ['cautious', W, 'cautious', 'محتاط', 'Be cautious on the icy steps.', 'روی پله‌های یخ‌زده احتیاط کنید.', 'cautious', ['curious', 'conscious', 'courteous']],
  ['convenient', W, 'convenient', 'مناسب، راحت (از نظر وقت یا جا)', 'Is Thursday convenient for you?', 'پنجشنبه برایتان مناسب است؟', 'convenient', ['confident', 'consistent', 'convinced']],
  ['borrow', W, 'borrow', 'قرض گرفتن', 'May I borrow your umbrella?', 'می‌توانم چترتان را قرض بگیرم؟', 'borrow', ['lend', 'owe', 'steal']],
  ['lend', W, 'lend', 'قرض دادن', 'Could you lend me your car on Friday?', 'می‌توانی جمعه ماشینت را به من قرض بدهی؟', 'lend', ['borrow', 'owe', 'spend']],
  ['remind', W, 'remind', 'یادآوری کردن، یاد کسی انداختن', 'Please remind me to call my brother.', 'لطفاً یادم بینداز به برادرم زنگ بزنم.', 'remind', ['remember', 'remain', 'remark']],
  ['pharmacy', W, 'pharmacy', 'داروخانه', 'The pharmacy closes at nine.', 'داروخانه ساعت نه می‌بندد.', 'pharmacy', ['pharmacist', 'physician', 'factory']],
  ['sibling', W, 'sibling', 'خواهر یا برادر', 'I have three siblings, all older than me.', 'سه خواهر و برادر دارم که همه از من بزرگ‌ترند.', 'siblings', ['cousins', 'spouses', 'strangers']],
  ['memorable', W, 'memorable', 'به‌یادماندنی', 'Our trip to Isfahan was memorable.', 'سفرمان به اصفهان به‌یادماندنی بود.', 'memorable', ['memorial', 'miserable', 'movable']],
  ['wrinkled', W, 'wrinkled', 'چروک', 'Iron the shirt; it’s wrinkled.', 'پیراهن را اتو کن؛ چروک است.', 'wrinkled', ['twinkled', 'sprinkled', 'wrecked']],
  ['leftovers', W, 'leftovers', 'باقی‌ماندهٔ غذا', 'We had the leftovers for lunch.', 'باقی‌ماندهٔ غذای دیشب را برای ناهار خوردیم.', 'leftovers', ['handouts', 'layovers', 'makeovers']],
  ['errand', W, 'errand', 'کار بیرون (مثل خرید یا بانک)', 'I have a few errands to run this morning.', 'امروز صبح چند تا کار بیرون دارم.', 'errands', ['errors', 'arrows', 'events']],
  ['bargain', W, 'bargain', 'خرید ارزان و خوب', 'This rug was a real bargain.', 'این فرش واقعاً ارزان و خوب درآمد.', 'bargain', ['burden', 'budget', 'garbage']],
];

export const ADVANCED = ROWS.map(([id, kind, en, fa, ex, exFa, ans, wrong]) => ({ id: `x-${id}`, kind, en, fa, ex, exFa, ans, wrong }));

export function gapOf(item) {
  return item.ex.replace(item.ans, '_____');
}
