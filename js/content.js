// Built-in content, in Farsi and English. Kept plain and adult: no cartoons,
// no baby talk. Farsi text should be checked by a native speaker before
// wider release.

// What the player can say they want to practice. Each goal but "english"
// maps to a kind of card they can add.
export const GOALS = [
  { id: 'english', fa: 'کلمه‌های انگلیسی', en: 'English words', art: 'cards/pairs', unit: ['word', 'words'] },
  { id: 'person', fa: 'نام‌ها و چهره‌ها', en: 'Names and faces', art: 'goals/person', unit: ['person', 'people'], faUnit: 'نفر' },
  { id: 'place', fa: 'جای وسایلم', en: 'Where I keep things', art: 'goals/place', unit: ['place', 'places'], faUnit: 'جا' },
  { id: 'routine', fa: 'برنامهٔ هفته و کارهای روزانه', en: 'My week and routines', art: 'goals/routine', unit: ['routine', 'routines'], faUnit: 'برنامه' },
  { id: 'word', fa: 'کلمه‌های خودم', en: 'My own word pairs', art: 'cards/pairs', unit: ['word pair', 'word pairs'], faUnit: 'کلمه' },
  { id: 'fact', fa: 'چیزهای دیگری که می‌خواهم یادم بماند', en: 'Other things I want to remember', art: 'goals/fact', unit: ['thing', 'things'], faUnit: 'مورد' },
];

export function goalById(id) {
  return GOALS.find((g) => g.id === id);
}

export const REASONS = [
  { id: 'family', fa: 'برای اینکه با خانواده‌ام در ارتباط بمانم', en: 'To keep up with my family' },
  { id: 'english', fa: 'برای اینکه انگلیسی‌ام بهتر شود', en: 'To get better at English' },
  { id: 'independent', fa: 'برای اینکه روی پای خودم بمانم', en: 'To stay independent' },
  { id: 'active', fa: 'برای اینکه ذهنم فعال بماند', en: 'To keep my mind active' },
  { id: 'enjoy', fa: 'چون از آن لذت می‌برم', en: 'Because I enjoy it' },
];

// The reason is stored as a preset id, or as the player's own words.
export function reasonText(r) {
  if (!r) return null;
  const preset = REASONS.find((x) => x.id === r || x.en === r);
  return preset ? { fa: preset.fa, en: preset.en } : { fa: r, en: '' };
}

export const PLAY_TIMES = [
  { id: 'breakfast', fa: 'بعد از صبحانه', en: 'After breakfast', time: '09:00' },
  { id: 'morning', fa: 'اواخر صبح', en: 'Late morning', time: '11:00' },
  { id: 'lunch', fa: 'بعد از ناهار', en: 'After lunch', time: '13:30' },
  { id: 'afternoon', fa: 'عصر، وقت چای', en: 'Afternoon tea time', time: '16:00' },
  { id: 'evening', fa: 'شب', en: 'In the evening', time: '19:00' },
];

export function playTime(id) {
  return PLAY_TIMES.find((t) => t.id === id || t.en === id) || null;
}

// "Who are they to you?" for people the player adds. Learning these in
// English is practice in itself.
export const RELATIONS = [
  ['همسرم', 'my husband'],
  ['همسرم', 'my wife'],
  ['پسرم', 'my son'],
  ['دخترم', 'my daughter'],
  ['نوه‌ام', 'my grandson'],
  ['نوه‌ام', 'my granddaughter'],
  ['برادرم', 'my brother'],
  ['خواهرم', 'my sister'],
  ['عروسم', 'my daughter-in-law'],
  ['دامادم', 'my son-in-law'],
  ['دوستم', 'my friend'],
  ['همسایه‌ام', 'my neighbor'],
  ['پزشکم', 'my doctor'],
];

// Persian sayings, each with an English saying that means much the same.
// The player finishes the Persian line, then sees the English one.
export const SAYINGS = [
  ['قطره قطره جمع گردد…', 'وانگهی دریا شود', 'Every little drop makes the ocean.'],
  ['نابرده رنج…', 'گنج میسر نمی‌شود', 'No pain, no gain.'],
  ['از تو حرکت…', 'از خدا برکت', 'God helps those who help themselves.'],
  ['کار نیکو کردن…', 'از پر کردن است', 'Practice makes perfect.'],
  ['یک دست…', 'صدا ندارد', 'It takes two to tango.'],
  ['عاقبت جوینده…', 'یابنده بود', 'Seek and you shall find.'],
  ['جوجه را آخر پاییز…', 'می‌شمارند', 'Don’t count your chickens before they hatch.'],
  ['کبوتر با کبوتر، باز با باز…', 'کند همجنس با همجنس پرواز', 'Birds of a feather flock together.'],
  ['از دل برود…', 'هر آنکه از دیده برفت', 'Out of sight, out of mind.'],
  ['صبر تلخ است…', 'ولیکن بر شیرین دارد', 'Patience is bitter, but its fruit is sweet.'],
  ['دیر رسیدن بهتر از…', 'هرگز نرسیدن است', 'Better late than never.'],
  ['دوست آن باشد که گیرد دست دوست…', 'در پریشان‌حالی و درماندگی', 'A friend in need is a friend indeed.'],
];

// Word sort. Each word is [English, Farsi]. Easy rounds mix categories from
// different groups; harder rounds use categories from the same group.
export const CATEGORY_ART = {
  Fruit: 'fruit', Vegetables: 'vegetables', 'Herbs and spices': 'herbs', Trees: 'trees', Flowers: 'flowers', Birds: 'birds',
  Furniture: 'furniture', 'In the kitchen': 'kitchen', Tools: 'tools', Transport: 'transport', Sports: 'sports',
  'Musical instruments': 'instruments', Clothing: 'clothing', Weather: 'weather', Colors: 'colors',
};

export const CATEGORY_FA = {
  Fruit: 'میوه', Vegetables: 'سبزیجات', 'Herbs and spices': 'سبزی و ادویه', Trees: 'درخت‌ها', Flowers: 'گل‌ها', Birds: 'پرنده‌ها',
  Furniture: 'اثاث خانه', 'In the kitchen': 'در آشپزخانه', Tools: 'ابزار', Transport: 'وسیلهٔ نقلیه', Sports: 'ورزش‌ها',
  'Musical instruments': 'سازها', Clothing: 'لباس', Weather: 'هوا', Colors: 'رنگ‌ها',
};

export const WORD_GROUPS = {
  food: {
    Fruit: [['apple', 'سیب'], ['pear', 'گلابی'], ['pomegranate', 'انار'], ['grape', 'انگور'], ['peach', 'هلو'], ['apricot', 'زردآلو'], ['fig', 'انجیر'], ['quince', 'به'], ['cherry', 'گیلاس'], ['watermelon', 'هندوانه'], ['orange', 'پرتقال'], ['melon', 'خربزه']],
    Vegetables: [['carrot', 'هویج'], ['potato', 'سیب‌زمینی'], ['onion', 'پیاز'], ['eggplant', 'بادمجان'], ['tomato', 'گوجه‌فرنگی'], ['cucumber', 'خیار'], ['cabbage', 'کلم'], ['spinach', 'اسفناج'], ['garlic', 'سیر'], ['lettuce', 'کاهو'], ['pea', 'نخودفرنگی'], ['pumpkin', 'کدو حلوایی']],
    'Herbs and spices': [['mint', 'نعناع'], ['basil', 'ریحان'], ['parsley', 'جعفری'], ['dill', 'شوید'], ['saffron', 'زعفران'], ['turmeric', 'زردچوبه'], ['cinnamon', 'دارچین'], ['cardamom', 'هل'], ['sumac', 'سماق'], ['tarragon', 'ترخون'], ['cumin', 'زیره'], ['ginger', 'زنجبیل']],
  },
  nature: {
    Trees: [['cypress', 'سرو'], ['plane tree', 'چنار'], ['willow', 'بید'], ['pine', 'کاج'], ['oak', 'بلوط'], ['walnut tree', 'درخت گردو'], ['poplar', 'سپیدار'], ['palm', 'نخل'], ['olive tree', 'درخت زیتون'], ['elm', 'نارون'], ['maple', 'افرا'], ['mulberry tree', 'درخت توت']],
    Flowers: [['rose', 'گل سرخ'], ['tulip', 'لاله'], ['jasmine', 'یاس'], ['narcissus', 'نرگس'], ['hyacinth', 'سنبل'], ['violet', 'بنفشه'], ['lily', 'سوسن'], ['poppy', 'شقایق'], ['sunflower', 'آفتابگردان'], ['daisy', 'گل مینا'], ['geranium', 'شمعدانی'], ['orchid', 'ارکیده']],
    Birds: [['sparrow', 'گنجشک'], ['nightingale', 'بلبل'], ['pigeon', 'کبوتر'], ['crow', 'کلاغ'], ['eagle', 'عقاب'], ['owl', 'جغد'], ['swallow', 'پرستو'], ['parrot', 'طوطی'], ['peacock', 'طاووس'], ['stork', 'لک‌لک'], ['duck', 'اردک'], ['hoopoe', 'هدهد']],
  },
  home: {
    Furniture: [['chair', 'صندلی'], ['table', 'میز'], ['sofa', 'مبل'], ['bed', 'تخت'], ['wardrobe', 'کمد لباس'], ['bookcase', 'کتابخانه'], ['shelf', 'قفسه'], ['stool', 'چهارپایه'], ['desk', 'میز تحریر'], ['bench', 'نیمکت'], ['armchair', 'مبل راحتی'], ['cabinet', 'کابینت']],
    'In the kitchen': [['kettle', 'کتری'], ['teapot', 'قوری'], ['samovar', 'سماور'], ['pot', 'قابلمه'], ['frying pan', 'ماهیتابه'], ['ladle', 'ملاقه'], ['plate', 'بشقاب'], ['spoon', 'قاشق'], ['fork', 'چنگال'], ['knife', 'چاقو'], ['glass', 'لیوان'], ['oven', 'فر']],
    Tools: [['hammer', 'چکش'], ['saw', 'اره'], ['drill', 'دریل'], ['wrench', 'آچار'], ['pliers', 'انبردست'], ['screwdriver', 'پیچ‌گوشتی'], ['shovel', 'بیل'], ['rake', 'شن‌کش'], ['scissors', 'قیچی'], ['needle', 'سوزن'], ['tape measure', 'متر'], ['ladder', 'نردبان']],
  },
  outdoors: {
    Transport: [['bus', 'اتوبوس'], ['train', 'قطار'], ['bicycle', 'دوچرخه'], ['car', 'ماشین'], ['taxi', 'تاکسی'], ['truck', 'کامیون'], ['motorcycle', 'موتورسیکلت'], ['airplane', 'هواپیما'], ['boat', 'قایق'], ['ship', 'کشتی'], ['subway', 'مترو'], ['helicopter', 'هلیکوپتر']],
    Sports: [['football', 'فوتبال'], ['volleyball', 'والیبال'], ['basketball', 'بسکتبال'], ['tennis', 'تنیس'], ['swimming', 'شنا'], ['running', 'دو'], ['cycling', 'دوچرخه‌سواری'], ['skiing', 'اسکی'], ['chess', 'شطرنج'], ['table tennis', 'پینگ‌پنگ'], ['mountain climbing', 'کوهنوردی'], ['horse riding', 'اسب‌سواری']],
    'Musical instruments': [['tar', 'تار'], ['setar', 'سه‌تار'], ['santur', 'سنتور'], ['daf', 'دف'], ['tombak', 'تنبک'], ['ney', 'نی'], ['kamancheh', 'کمانچه'], ['piano', 'پیانو'], ['violin', 'ویولن'], ['guitar', 'گیتار'], ['flute', 'فلوت'], ['drum', 'طبل']],
  },
  wardrobe: {
    Clothing: [['coat', 'پالتو'], ['scarf', 'شال‌گردن'], ['sweater', 'ژاکت'], ['shirt', 'پیراهن'], ['skirt', 'دامن'], ['trousers', 'شلوار'], ['hat', 'کلاه'], ['shoes', 'کفش'], ['socks', 'جوراب'], ['gloves', 'دستکش'], ['headscarf', 'روسری'], ['jacket', 'کاپشن']],
    Weather: [['rain', 'باران'], ['snow', 'برف'], ['wind', 'باد'], ['fog', 'مه'], ['cloud', 'ابر'], ['sunshine', 'آفتاب'], ['storm', 'طوفان'], ['hail', 'تگرگ'], ['frost', 'یخبندان'], ['rainbow', 'رنگین‌کمان'], ['dew', 'شبنم'], ['heat', 'گرما']],
    Colors: [['red', 'قرمز'], ['blue', 'آبی'], ['green', 'سبز'], ['yellow', 'زرد'], ['black', 'مشکی'], ['white', 'سفید'], ['brown', 'قهوه‌ای'], ['purple', 'بنفش'], ['pink', 'صورتی'], ['gray', 'خاکستری'], ['gold', 'طلایی'], ['turquoise', 'فیروزه‌ای']],
  },
};

// "Where did it go?": five painted rooms, six places each. x, y, w, h are
// the place's box on the painting, in percent. Each place has its English
// and Farsi name and preposition, so every sentence is a small lesson in
// "in", "on", "under" and "by".
export const ROOMS = [
  {
    id: 'sitting', en: 'the sitting room', fa: 'اتاق پذیرایی',
    places: [
      { en: 'Window ledge', fa: 'لبهٔ پنجره', prep: 'on the', faPrep: 'روی', x: 6, y: 41, w: 17, h: 27 },
      { en: 'Wall niche', fa: 'طاقچه', prep: 'in the', faPrep: 'توی', x: 32.6, y: 18.5, w: 10.4, h: 33 },
      { en: 'Wooden chest', fa: 'صندوق چوبی', prep: 'in the', faPrep: 'توی', x: 25.3, y: 62, w: 17, h: 22 },
      { en: 'Samovar tray', fa: 'سینی سماور', prep: 'on the', faPrep: 'توی', x: 43, y: 52, w: 12.5, h: 36 },
      { en: 'Cushion', fa: 'پشتی', prep: 'by the', faPrep: 'کنار', x: 56, y: 59, w: 25, h: 35 },
      { en: 'Stool', fa: 'چهارپایه', prep: 'on the', faPrep: 'روی', x: 81.5, y: 70, w: 14, h: 24.5 },
    ],
  },
  {
    id: 'living', en: 'the living room', fa: 'اتاق نشیمن',
    places: [
      { en: 'Bookshelf', fa: 'قفسهٔ کتاب', prep: 'on the', faPrep: 'روی', x: 6, y: 9, w: 20, h: 62 },
      { en: 'Basket', fa: 'سبد', prep: 'in the', faPrep: 'توی', x: 21, y: 71, w: 13, h: 22 },
      { en: 'Chest of drawers', fa: 'دراور', prep: 'in the', faPrep: 'توی', x: 31, y: 49, w: 22, h: 21 },
      { en: 'Fruit bowl', fa: 'ظرف میوه', prep: 'in the', faPrep: 'توی', x: 54, y: 72, w: 13, h: 15 },
      { en: 'Windowsill', fa: 'لبهٔ پنجره', prep: 'on the', faPrep: 'روی', x: 63, y: 28, w: 20, h: 21 },
      { en: 'Armchair', fa: 'مبل راحتی', prep: 'on the', faPrep: 'روی', x: 70, y: 50, w: 27, h: 40 },
    ],
  },
  {
    id: 'hallway', en: 'the hallway', fa: 'راهرو',
    places: [
      { en: 'Handbag', fa: 'کیف دستی', prep: 'in the', faPrep: 'توی', x: 13, y: 54, w: 12, h: 19 },
      { en: 'Coat pocket', fa: 'جیب پالتو', prep: 'in the', faPrep: 'توی', x: 28, y: 19, w: 12, h: 45 },
      { en: 'Shoe rack', fa: 'جاکفشی', prep: 'on the', faPrep: 'روی', x: 27, y: 73, w: 18, h: 20 },
      { en: 'Hall table', fa: 'میز راهرو', prep: 'on the', faPrep: 'روی', x: 46, y: 56, w: 20, h: 17 },
      { en: 'Mirror shelf', fa: 'طاقچهٔ آینه', prep: 'on the', faPrep: 'روی', x: 66, y: 9, w: 16, h: 38 },
      { en: 'Letter tray', fa: 'سینی نامه‌ها', prep: 'in the', faPrep: 'توی', x: 78, y: 47, w: 18, h: 13 },
    ],
  },
  {
    id: 'bedroom', en: 'the bedroom', fa: 'اتاق خواب',
    places: [
      { en: 'Wardrobe', fa: 'کمد لباس', prep: 'in the', faPrep: 'توی', x: 1, y: 4, w: 18, h: 90 },
      { en: 'Jewelry box', fa: 'جعبهٔ جواهرات', prep: 'in the', faPrep: 'توی', x: 22, y: 48, w: 11, h: 13 },
      { en: 'Dresser', fa: 'دراور', prep: 'in the', faPrep: 'توی', x: 20, y: 62, w: 17, h: 30 },
      { en: 'Chair', fa: 'صندلی', prep: 'on the', faPrep: 'روی', x: 38, y: 46, w: 20, h: 40 },
      { en: 'Pillow', fa: 'بالش', prep: 'under the', faPrep: 'زیر', x: 62, y: 42, w: 23, h: 19 },
      { en: 'Bedside table', fa: 'میز کنار تخت', prep: 'on the', faPrep: 'روی', x: 86, y: 37, w: 12, h: 28 },
    ],
  },
  {
    id: 'kitchen', en: 'the kitchen', fa: 'آشپزخانه',
    places: [
      { en: 'Cupboard', fa: 'کابینت', prep: 'in the', faPrep: 'توی', x: 1, y: 1, w: 39, h: 34 },
      { en: 'Biscuit tin', fa: 'قوطی بیسکویت', prep: 'in the', faPrep: 'توی', x: 62, y: 8, w: 18, h: 16 },
      { en: 'Bread bin', fa: 'نان‌دان', prep: 'in the', faPrep: 'توی', x: 16, y: 48, w: 19, h: 24 },
      { en: 'Kettle', fa: 'کتری', prep: 'by the', faPrep: 'کنار', x: 58, y: 42, w: 17, h: 33 },
      { en: 'Windowsill', fa: 'لبهٔ پنجره', prep: 'on the', faPrep: 'روی', x: 82, y: 47, w: 17, h: 21 },
      { en: 'Kitchen drawer', fa: 'کشوی آشپزخانه', prep: 'in the', faPrep: 'توی', x: 2, y: 82, w: 32, h: 15 },
    ],
  },
];

export const OBJECTS = [
  { en: 'keys', fa: 'کلیدها', plural: true, art: 'objects/keys' },
  { en: 'glasses', fa: 'عینک', plural: true, art: 'objects/glasses' },
  { en: 'wallet', fa: 'کیف پول', art: 'objects/wallet' },
  { en: 'phone', fa: 'گوشی', art: 'objects/phone' },
  { en: 'watch', fa: 'ساعت مچی', art: 'objects/watch' },
  { en: 'letter', fa: 'نامه', art: 'objects/letter' },
  { en: 'pen', fa: 'خودکار', art: 'objects/pen' },
  { en: 'umbrella', fa: 'چتر', art: 'objects/umbrella' },
];

// Quick find: painted everyday things with clearly different shapes and
// colors, named in both languages.
export const FINDS = [
  { id: 'apple', en: 'apple', fa: 'سیب' },
  { id: 'teacup', en: 'teacup', fa: 'فنجان' },
  { id: 'lemon', en: 'lemon', fa: 'لیمو' },
  { id: 'rose', en: 'rose', fa: 'گل سرخ' },
  { id: 'bell', en: 'bell', fa: 'زنگ' },
  { id: 'pear', en: 'pear', fa: 'گلابی' },
  { id: 'goldfish', en: 'goldfish', fa: 'ماهی قرمز' },
  { id: 'plum', en: 'plum', fa: 'آلو' },
  { id: 'sunflower', en: 'sunflower', fa: 'آفتابگردان' },
  { id: 'kettle', en: 'kettle', fa: 'کتری' },
  { id: 'butterfly', en: 'butterfly', fa: 'پروانه' },
  { id: 'acorn', en: 'acorn', fa: 'میوهٔ بلوط' },
];

const at = (p) => `${p.prep} ${p.en.toLowerCase()}`;
const verb = (o) => (o.plural ? 'are' : 'is');

// One short sentence per object, in both languages.
export function sentence(o, p) {
  return [`${o.fa} ${p.faPrep} ${p.fa} است.`, `The ${o.en} ${verb(o)} ${at(p)}.`];
}
