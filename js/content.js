// Built-in content. Kept plain and adult: no cartoons, no baby talk.

// What the player can say they want to practice. Each goal maps to a kind of
// card they can add.
export const GOALS = [
  { id: 'person', label: 'Names and faces', art: 'goals/person', icon: 'faces', unit: ['person', 'people'] },
  { id: 'place', label: 'Where I keep things', art: 'goals/place', icon: 'keys', unit: ['place', 'places'] },
  { id: 'routine', label: 'My week and routines', art: 'goals/routine', icon: 'calendar', unit: ['routine', 'routines'] },
  { id: 'fact', label: 'Other things I want to remember', art: 'goals/fact', icon: 'note', unit: ['thing', 'things'] },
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
export const CATEGORY_ART = {
  Fruit: 'fruit', Vegetables: 'vegetables', 'Herbs and spices': 'herbs', Trees: 'trees', Flowers: 'flowers', Birds: 'birds',
  Furniture: 'furniture', 'In the kitchen': 'kitchen', Tools: 'tools', Transport: 'transport', Sports: 'sports',
  'Musical instruments': 'instruments', Clothing: 'clothing', Weather: 'weather', Colors: 'colors',
};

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

// "Where did it go?": four painted rooms, six places each. x, y, w, h are
// the place's box on the painting, in percent.
export const ROOMS = [
  {
    id: 'living', name: 'the living room',
    places: [
      { name: 'Chest of drawers', prep: 'in the', x: 4, y: 45, w: 20, h: 40 },
      { name: 'Bookshelf', prep: 'on the', x: 26, y: 10, w: 17, h: 60 },
      { name: 'Basket', prep: 'in the', x: 44, y: 70, w: 14, h: 22 },
      { name: 'Fruit bowl', prep: 'in the', x: 58, y: 56, w: 14, h: 16 },
      { name: 'Windowsill', prep: 'on the', x: 60, y: 18, w: 18, h: 22 },
      { name: 'Armchair', prep: 'on the', x: 78, y: 46, w: 20, h: 40 },
    ],
  },
  {
    id: 'hallway', name: 'the hallway',
    places: [
      { name: 'Coat pocket', prep: 'in the', x: 4, y: 14, w: 16, h: 50 },
      { name: 'Hall table', prep: 'on the', x: 22, y: 48, w: 18, h: 22 },
      { name: 'Shoe rack', prep: 'on the', x: 22, y: 74, w: 18, h: 20 },
      { name: 'Mirror shelf', prep: 'on the', x: 44, y: 16, w: 16, h: 30 },
      { name: 'Letter tray', prep: 'in the', x: 62, y: 22, w: 14, h: 18 },
      { name: 'Handbag', prep: 'in the', x: 78, y: 50, w: 18, h: 30 },
    ],
  },
  {
    id: 'bedroom', name: 'the bedroom',
    places: [
      { name: 'Bedside table', prep: 'on the', x: 4, y: 50, w: 16, h: 30 },
      { name: 'Wardrobe', prep: 'in the', x: 22, y: 8, w: 20, h: 70 },
      { name: 'Dresser', prep: 'on the', x: 44, y: 52, w: 18, h: 26 },
      { name: 'Jewelry box', prep: 'in the', x: 50, y: 36, w: 12, h: 14 },
      { name: 'Pillow', prep: 'under the', x: 64, y: 42, w: 18, h: 20 },
      { name: 'Chair', prep: 'on the', x: 84, y: 50, w: 14, h: 36 },
    ],
  },
  {
    id: 'kitchen', name: 'the kitchen',
    places: [
      { name: 'Kitchen drawer', prep: 'in the', x: 6, y: 58, w: 18, h: 16 },
      { name: 'Cupboard', prep: 'in the', x: 6, y: 8, w: 22, h: 34 },
      { name: 'Bread bin', prep: 'in the', x: 30, y: 44, w: 14, h: 16 },
      { name: 'Windowsill', prep: 'on the', x: 46, y: 22, w: 20, h: 20 },
      { name: 'By the kettle', prep: '', x: 68, y: 44, w: 14, h: 18 },
      { name: 'Biscuit tin', prep: 'in the', x: 82, y: 20, w: 14, h: 16 },
    ],
  },
];

export const OBJECTS = [
  { name: 'keys', art: 'objects/keys' },
  { name: 'glasses', art: 'objects/glasses' },
  { name: 'wallet', art: 'objects/wallet' },
  { name: 'phone', art: 'objects/phone' },
  { name: 'watch', art: 'objects/watch' },
  { name: 'letter', art: 'objects/letter' },
  { name: 'pen', art: 'objects/pen' },
  { name: 'umbrella', art: 'objects/umbrella' },
];

// Quick find: painted everyday things with clearly different shapes and colors.
export const FINDS = ['apple', 'teacup', 'lemon', 'rose', 'bell', 'pear', 'goldfish', 'plum', 'sunflower', 'kettle', 'butterfly', 'acorn'];
