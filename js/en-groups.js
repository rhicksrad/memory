import { mix } from './puzzles.js';

// Each hand draws a group from each column. The words are disjoint across
// columns, so a new combination never puts the same tile in two answers.
const everyday = [
  ['انواع کفش', 'Footwear', 'Boots Flats Heels Clogs Pumps'],
  ['مرکبات', 'Citrus fruits', 'Lime Lemon Orange Pomelo Yuzu'],
  ['وسایل چای', 'Tea service', 'Cup Saucer Pot Spoon Tray'],
  ['دنیای فیلم', 'At the movies', 'Cast Plot Script Scene Screen'],
  ['بخش‌های خانه', 'Parts of a home', 'Hall Den Study Attic Porch'],
  ['مواد شیرینی‌پزی', 'Baking ingredients', 'Flour Egg Sugar Yeast Butter'],
  ['سازها', 'Instruments', 'Flute Harp Piano Cello Violin'],
  ['انواع پارچه', 'Fabrics', 'Silk Linen Satin Denim Velvet'],
  ['ادویه‌ها', 'Spices', 'Cumin Pepper Ginger Clove Nutmeg'],
  ['سنگ‌های زینتی', 'Gems', 'Pearl Opal Ruby Topaz Jade'],
  ['ظروف و کارد و چنگال', 'Table settings', 'Plate Fork Knife Bowl Glass'],
  ['بیلیارد', 'At the pool table', 'Cue Chalk Rack Pocket Ball'],
  ['گل‌ها', 'Flowers', 'Lily Rose Tulip Poppy Daisy'],
  ['پوشاک', 'Clothing', 'Shirt Skirt Coat Scarf Dress'],
  ['رقص‌ها', 'Dances', 'Tango Waltz Salsa Swing Rumba'],
  ['خوراکی‌های پختنی', 'Baked treats', 'Tart Pie Muffin Cake Scone'],
];

const world = [
  ['جانوران دریایی', 'Sea creatures', 'Clam Crab Prawn Squid Shark'],
  ['شهرهای کانادا', 'Canadian cities', 'Ottawa Regina Surrey London Guelph'],
  ['شهرهای ایران', 'Iranian cities', 'Tehran Shiraz Tabriz Qom Yazd'],
  ['آب و هوا', 'Weather', 'Rain Hail Snow Fog Sleet'],
  ['گربه‌سانان', 'Cats', 'Tiger Puma Lion Lynx Cat'],
  ['درختان', 'Trees', 'Cedar Oak Maple Pine Elm'],
  ['خزندگان', 'Reptiles', 'Snake Gecko Skink Lizard Cobra'],
  ['پهنه‌های آب', 'Bodies of water', 'Lake River Ocean Sea Pond'],
  ['پرندگان آوازخوان', 'Songbirds', 'Finch Robin Wren Thrush Lark'],
  ['اقامتگاه‌ها', 'Places to stay', 'Motel Hotel Inn Cabin Lodge'],
  ['پرندگان آبزی', 'Water birds', 'Swan Duck Goose Heron Stork'],
  ['کنار ساحل', 'By the beach', 'Sand Shell Tide Wave Surf'],
  ['قایق‌ها', 'Watercraft', 'Canoe Ferry Yacht Raft Kayak'],
  ['پستانداران آبزی', 'Aquatic mammals', 'Whale Orca Seal Otter Walrus'],
  ['پایتخت‌های اروپا', 'European capitals', 'Paris Rome Madrid Dublin Berlin'],
  ['سبزیجات', 'Vegetables', 'Carrot Peas Kale Leek Celery'],
];

const language = [
  ['شیوه‌های راه رفتن', 'Ways to walk', 'Stroll March Pace Hike Stride'],
  ['شیوه‌های نگاه کردن', 'Ways to look', 'Stare Gaze Peek Glance Peer'],
  ['روش‌های پختن', 'Ways to cook', 'Boil Bake Roast Grill Fry'],
  ['شیوه‌های خندیدن', 'Ways to laugh', 'Laugh Giggle Roar Howl Cackle'],
  ['پیش از light', 'Before “light”', 'Moon Day Star Sun Spot'],
  ['به معنی کوچک', 'Small in size', 'Tiny Little Mini Wee Petite'],
  ['پیش از room', 'Before “room”', 'Bed Bath Class Rest Show'],
  ['راه‌های سفر', 'Ways to travel', 'Fly Ride Sail Drive Cycle'],
  ['پس از tooth', 'After “tooth”', 'Paste Ache Brush Pick Less'],
  ['به معنی تند', 'Means fast', 'Quick Rapid Swift Speedy Brisk'],
  ['حرکت‌های ورزشی', 'Exercise moves', 'Bend Twist Lift Jump Squat'],
  ['پیش از book', 'Before “book”', 'Note Text Cook Scrap Year'],
  ['کارهای خیاطی', 'With a needle', 'Stitch Hem Quilt Darn Sew'],
  ['پس از hand', 'After “hand”', 'Bag Print Shake Stand Cuff'],
  ['روش‌های بریدن', 'Ways to cut', 'Chop Slice Trim Dice Cube'],
  ['پیش از ball', 'Before “ball”', 'Base Foot Basket Volley Soft'],
];

export function linkPuzzle(round) {
  const cycle = Math.floor(round / everyday.length);
  const groups = [everyday, world, language].map((column, i) => {
    const row = (round * [1, 5, 7][i] + cycle * i) % column.length;
    const [fa, en, list] = column[row];
    const words = list.split(' ');
    words.splice((cycle + row + i) % words.length, 1);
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

// Search words have their own rotation. The two short lists advance by two
// and the long list by one, so a daily board has fresh targets for six weeks.
const four = mix(
  `PEAR ROSE SOUP SALT LIME RICE CAKE MILK MINT PLUM
   BLUE PINK GOLD TEAL SNOW MOON STAR LAKE TIDE SAND
   WAVE WIND RAIN TREE LEAF BIRD LION BEAR SEAL SWAN
   DUCK CRAB FISH LAMB FAWN TAIL PAWS NEST GULL REEF
   SHOE HEEL BOOT SOCK COAT SILK BELT RING WOOL LACE
   POOL BALL WALK HIKE SWIM BIKE SONG HARP FILM BOOK
   PLAY DATE LOVE HAND EYES HOME ROOM DOOR WALL DESK
   LAMP BOWL FORK TRAY VASE GIFT YARN SOAP BATH BELL
   DAWN PARK BOAT SAIL`.split(/\s+/),
  411,
);
const five = mix(
  `APPLE GRAPE PEACH MANGO MELON BERRY LEMON OLIVE HONEY SUGAR
   SPICE BREAD CREAM SAUCE ONION BASIL THYME TOAST SPOON PLATE
   TABLE CHAIR GLASS CLOCK LIGHT PHOTO PIANO MUSIC DANCE MOVIE
   PEARL SCARF DRESS SKIRT SHIRT BOOTS HEELS SATIN PURSE WATCH
   BEACH SHELL CORAL OCEAN WHALE SHARK SHORE RIVER FERRY YACHT
   CLOUD SUNNY STORM WATER TRAIL MAPLE CEDAR TULIP DAISY GRASS
   HORSE MOUSE TIGER ROBIN PUPPY PANDA SHEEP ZEBRA SNAIL GOOSE
   PILOT PLANE TRAIN HOTEL TOWER BRICK HOUSE HEART NURSE SMILE
   DREAM LAUGH COUCH BRUSH WALTZ KAYAK`.split(/\s+/),
  521,
);
const six = mix(
  `SALMON MUSSEL SHRIMP DINNER PICNIC BUTTER COFFEE TEAPOT COOKIE CHERRY
   ORANGE BANANA PEPPER BASKET GARLIC GINGER MARKET CARROT GARDEN FLOWER
   SPRING SUMMER WINTER SUNSET ISLAND BRIDGE MARINA TRAVEL CAMERA FLIGHT
   TICKET PALACE MUSEUM VIOLIN DANCER SINGER FAMILY FRIEND KITTEN RABBIT
   TURTLE SANDAL VELVET JACKET PILLOW CANDLE WINDOW`.split(/\s+/),
  633,
);

function runs(length, step) {
  const paths = [];
  for (let i = 0; i < 36; i++) {
    const endColumn = (i % 6) + (length - 1) * (step === 1 ? 1 : step - 6);
    if (endColumn < 0 || endColumn > 5 || i + step * (length - 1) >= 36) continue;
    paths.push(Array.from({ length }, (_, j) => i + j * step));
  }
  return paths;
}

// Keep both diagonal directions and at least one horizontal and vertical word.
// Try other starts when one placement boxes in a later word.
export function wordSearch(round) {
  const pair = (pool) => [pool[(2 * round) % pool.length], pool[(2 * round + 1) % pool.length]];
  const words = [six[round % six.length], ...pair(five), ...pair(four)];
  const axis = round % 2 ? 1 : 6;
  const diagonal = round % 4 < 2 ? 7 : 5;
  const directions = [axis, 7 - axis, diagonal, 12 - diagonal, round % 8 < 4 ? 6 : 1];
  const options = words.map((word, i) => mix(runs(word.length, directions[i]), round * 831 + i * 37));
  const lines = [];
  const place = (board) => {
    const i = lines.length;
    if (i === words.length) return board;
    const word = words[i];
    for (const path of options[i]) {
      if (path.some((k, j) => board[k] && board[k] !== word[j])) continue;
      const next = board.slice();
      path.forEach((k, j) => (next[k] = word[j]));
      lines.push({ word, path });
      const result = place(next);
      if (result) return result;
      lines.pop();
    }
  };
  const board = place(Array(36).fill(''));
  const filler = mix([...'ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ'], round * 393);
  return { board: board.map((c, i) => c || filler[i]), lines: mix(lines, round * 151) };
}
