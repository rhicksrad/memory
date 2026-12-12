// The English word deck: everyday things from a Persian home, each with a
// painting, the Farsi word, the English word and a guide to saying the
// English word, written in Persian letters.
const ALL = [
  // Around the house
  { id: 'tea', en: 'tea', fa: 'چای', say: 'تی', art: 'words/tea' },
  { id: 'samovar', en: 'samovar', fa: 'سماور', say: 'سَموار', art: 'words/samovar' },
  { id: 'bread', en: 'bread', fa: 'نان', say: 'بْرِد', art: 'words/bread' },
  { id: 'rice', en: 'rice', fa: 'برنج', say: 'رایس', art: 'words/rice' },
  { id: 'egg', en: 'egg', fa: 'تخم‌مرغ', say: 'اِگ', art: 'words/egg' },
  { id: 'teacup', en: 'teacup', fa: 'فنجان', say: 'تی‌کاپ', art: 'finds/teacup' },
  { id: 'kettle', en: 'kettle', fa: 'کتری', say: 'کِتِل', art: 'finds/kettle' },
  { id: 'rug', en: 'rug', fa: 'فرش', say: 'راگ', art: 'words/rug' },
  { id: 'cushion', en: 'cushion', fa: 'پشتی', say: 'کوشِن', art: 'words/cushion' },
  { id: 'chair', en: 'chair', fa: 'صندلی', say: 'چِر', art: 'words/chair' },
  { id: 'mirror', en: 'mirror', fa: 'آینه', say: 'میرِر', art: 'words/mirror' },
  { id: 'candle', en: 'candle', fa: 'شمع', say: 'کَندِل', art: 'words/candle' },
  { id: 'clock', en: 'clock', fa: 'ساعت دیواری', say: 'کْلاک', art: 'words/clock' },
  { id: 'book', en: 'book', fa: 'کتاب', say: 'بوک', art: 'words/book' },
  { id: 'bell', en: 'bell', fa: 'زنگ', say: 'بِل', art: 'finds/bell' },
  // Things we carry
  { id: 'keys', en: 'keys', fa: 'کلیدها', say: 'کیز', art: 'objects/keys' },
  { id: 'glasses', en: 'glasses', fa: 'عینک', say: 'گْلَسِز', art: 'objects/glasses' },
  { id: 'wallet', en: 'wallet', fa: 'کیف پول', say: 'والِت', art: 'objects/wallet' },
  { id: 'phone', en: 'phone', fa: 'گوشی', say: 'فون', art: 'objects/phone' },
  { id: 'watch', en: 'watch', fa: 'ساعت مچی', say: 'واچ', art: 'objects/watch' },
  { id: 'letter', en: 'letter', fa: 'نامه', say: 'لِتِر', art: 'objects/letter' },
  { id: 'pen', en: 'pen', fa: 'خودکار', say: 'پِن', art: 'objects/pen' },
  { id: 'umbrella', en: 'umbrella', fa: 'چتر', say: 'آمبْرِلا', art: 'objects/umbrella' },
  // Fruit and food
  { id: 'apple', en: 'apple', fa: 'سیب', say: 'اَپِل', art: 'finds/apple' },
  { id: 'pomegranate', en: 'pomegranate', fa: 'انار', say: 'پامِگْرَنِت', art: 'words/pomegranate' },
  { id: 'pear', en: 'pear', fa: 'گلابی', say: 'پِر', art: 'finds/pear' },
  { id: 'lemon', en: 'lemon', fa: 'لیمو', say: 'لِمِن', art: 'finds/lemon' },
  { id: 'plum', en: 'plum', fa: 'آلو', say: 'پْلام', art: 'finds/plum' },
  { id: 'grapes', en: 'grapes', fa: 'انگور', say: 'گْرِیپس', art: 'words/grapes' },
  { id: 'watermelon', en: 'watermelon', fa: 'هندوانه', say: 'واتِرمِلِن', art: 'words/watermelon' },
  { id: 'cucumber', en: 'cucumber', fa: 'خیار', say: 'کیوکامبِر', art: 'words/cucumber' },
  { id: 'dates', en: 'dates', fa: 'خرما', say: 'دِیتس', art: 'words/dates' },
  { id: 'pistachio', en: 'pistachios', fa: 'پسته', say: 'پیستَشیوز', art: 'words/pistachio' },
  { id: 'walnut', en: 'walnut', fa: 'گردو', say: 'وال‌نات', art: 'words/walnut' },
  // Garden and sky
  { id: 'rose', en: 'rose', fa: 'گل سرخ', say: 'رُز', art: 'finds/rose' },
  { id: 'tulip', en: 'tulip', fa: 'لاله', say: 'تولیپ', art: 'words/tulip' },
  { id: 'hyacinth', en: 'hyacinth', fa: 'سنبل', say: 'هایاسینث', art: 'words/hyacinth' },
  { id: 'sunflower', en: 'sunflower', fa: 'آفتابگردان', say: 'سان‌فلاوِر', art: 'finds/sunflower' },
  { id: 'butterfly', en: 'butterfly', fa: 'پروانه', say: 'باتِرفْلای', art: 'finds/butterfly' },
  { id: 'nightingale', en: 'nightingale', fa: 'بلبل', say: 'نایتینگِیل', art: 'words/nightingale' },
  { id: 'goldfish', en: 'goldfish', fa: 'ماهی قرمز', say: 'گُلدفیش', art: 'finds/goldfish' },
  { id: 'cat', en: 'cat', fa: 'گربه', say: 'کَت', art: 'words/cat' },
  { id: 'moon', en: 'moon', fa: 'ماه', say: 'مون', art: 'words/moon' },
];

// Pictures still being painted. Their words join the deck when the art lands.
const PENDING = new Set(['rice', 'rug', 'cushion', 'chair', 'mirror', 'candle', 'clock', 'book', 'walnut', 'tulip', 'nightingale', 'cat', 'moon']);
export const VOCAB = ALL.filter((v) => !PENDING.has(v.id));

export function vocabById(id) {
  return VOCAB.find((v) => v.id === id);
}

// How many choices to show, by level. Never more than four.
export const PAIR_LEVELS = [
  { choices: 2, picture: true },
  { choices: 3, picture: true },
  { choices: 3, picture: false },
  { choices: 4, picture: false },
];
