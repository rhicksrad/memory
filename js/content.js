// Built-in content. Kept plain and adult: no cartoons, no baby talk.

// What the player can say they want to practice. Each goal maps to a kind of
// card they can add.
export const GOALS = [
  { id: 'person', label: 'Names and faces', icon: '🧑', unit: ['person', 'people'] },
  { id: 'place', label: 'Where I keep things', icon: '🔑', unit: ['place', 'places'] },
  { id: 'routine', label: 'My week and routines', icon: '🗓️', unit: ['routine', 'routines'] },
  { id: 'fact', label: 'Other things I want to remember', icon: '📝', unit: ['thing', 'things'] },
];

export function goalById(id) {
  return GOALS.find((g) => g.id === id);
}

export const REASONS = [
  'To keep up with my family',
  'To stay independent',
  'To keep my mind active',
  'Because I enjoy it',
];

export const PLAY_TIMES = ['After breakfast', 'Late morning', 'After lunch', 'Mid-afternoon', 'In the evening'];

// A ready-made deck for days the player does not want to add anything:
// finishing familiar sayings is verbal recall with no right-or-wrong pressure.
export const SAYINGS = [
  ['An apple a day…', 'keeps the doctor away'],
  ['Every cloud…', 'has a silver lining'],
  ['The early bird…', 'catches the worm'],
  ['Don’t count your chickens…', 'before they hatch'],
  ['A stitch in time…', 'saves nine'],
  ['Too many cooks…', 'spoil the broth'],
  ['Where there’s a will…', 'there’s a way'],
  ['Better late…', 'than never'],
  ['Actions speak louder…', 'than words'],
  ['Many hands…', 'make light work'],
  ['Rome wasn’t built…', 'in a day'],
  ['Birds of a feather…', 'flock together'],
  ['A watched pot…', 'never boils'],
  ['Don’t judge a book…', 'by its cover'],
  ['Absence makes the heart…', 'grow fonder'],
  ['Laughter is…', 'the best medicine'],
];

// Word sort: groups of related categories. Easy rounds mix categories from
// different groups; harder rounds use categories from the same group.
export const WORD_GROUPS = {
  food: {
    Fruit: ['apple', 'pear', 'banana', 'cherry', 'plum', 'orange', 'grape', 'peach', 'lemon', 'melon', 'apricot', 'mango'],
    Vegetables: ['carrot', 'potato', 'cabbage', 'onion', 'leek', 'pea', 'turnip', 'lettuce', 'parsnip', 'celery', 'spinach', 'broccoli'],
    'Herbs and spices': ['mint', 'basil', 'thyme', 'parsley', 'pepper', 'ginger', 'nutmeg', 'sage', 'cinnamon', 'rosemary', 'dill', 'clove'],
  },
  nature: {
    Trees: ['oak', 'birch', 'willow', 'pine', 'maple', 'elm', 'ash', 'beech', 'cedar', 'chestnut', 'yew', 'poplar'],
    Flowers: ['rose', 'daisy', 'tulip', 'lily', 'daffodil', 'poppy', 'violet', 'iris', 'orchid', 'pansy', 'sunflower', 'marigold'],
    Birds: ['robin', 'sparrow', 'owl', 'swan', 'eagle', 'crow', 'pigeon', 'heron', 'wren', 'blackbird', 'gull', 'thrush'],
  },
  home: {
    Furniture: ['chair', 'table', 'sofa', 'wardrobe', 'bed', 'bookcase', 'dresser', 'stool', 'desk', 'bench', 'cabinet', 'armchair'],
    'In the kitchen': ['kettle', 'teapot', 'saucepan', 'ladle', 'whisk', 'colander', 'toaster', 'grater', 'mug', 'oven', 'spatula', 'pitcher'],
    Tools: ['hammer', 'saw', 'drill', 'wrench', 'chisel', 'pliers', 'screwdriver', 'trowel', 'rake', 'spade', 'clamp', 'mallet'],
  },
  outdoors: {
    Transport: ['bus', 'train', 'bicycle', 'ferry', 'tram', 'taxi', 'truck', 'scooter', 'canoe', 'airplane', 'van', 'yacht'],
    Sports: ['tennis', 'golf', 'basketball', 'rugby', 'bowling', 'football', 'hockey', 'rowing', 'baseball', 'billiards', 'darts', 'swimming'],
    'Musical instruments': ['piano', 'violin', 'trumpet', 'flute', 'drum', 'cello', 'guitar', 'harp', 'clarinet', 'organ', 'banjo', 'oboe'],
  },
  wardrobe: {
    Clothing: ['coat', 'scarf', 'sweater', 'shirt', 'skirt', 'jeans', 'cardigan', 'blouse', 'waistcoat', 'dress', 'jacket', 'vest'],
    Weather: ['rain', 'snow', 'fog', 'sleet', 'hail', 'drizzle', 'frost', 'thunder', 'breeze', 'sunshine', 'gale', 'mist'],
    Colors: ['red', 'blue', 'green', 'yellow', 'purple', 'brown', 'gray', 'pink', 'navy', 'scarlet', 'olive', 'teal'],
  },
};

// Places game: places around a home and everyday things to put in them.
export const PLACES = [
  { name: 'Drawer', prep: 'in', icon: '🗄️' },
  { name: 'Bookshelf', prep: 'on', icon: '📚' },
  { name: 'Basket', prep: 'in', icon: '🧺' },
  { name: 'Coat pocket', prep: 'in', icon: '🧥' },
  { name: 'Fruit bowl', prep: 'in', icon: '🥣' },
  { name: 'Bedside table', prep: 'on', icon: '🛏️' },
  { name: 'Handbag', prep: 'in', icon: '👜' },
  { name: 'Windowsill', prep: 'on', icon: '🪟' },
];

export const OBJECTS = [
  { name: 'keys', icon: '🔑' },
  { name: 'glasses', icon: '👓' },
  { name: 'wallet', icon: '👛' },
  { name: 'phone', icon: '📱' },
  { name: 'watch', icon: '⌚' },
  { name: 'letter', icon: '✉️' },
  { name: 'pen', icon: '🖊️' },
  { name: 'umbrella', icon: '☂️' },
];

// Quick find: clear, distinct everyday symbols.
export const SYMBOLS = ['🍎', '🌼', '⚓', '🔔', '🎈', '🐟', '☕', '🔑', '🌙', '⭐', '🍋', '🎩', '🚲', '🏠', '🌲', '✂️'];
