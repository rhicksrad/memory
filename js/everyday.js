import { topics } from './catalog.js';

// The first 16 IDs belong to the original edition, including its saved games.
export const first = 16;
export const sets = topics.flatMap((topic, page) =>
  topic.sets.map(({ title, words }, row) => ({
    title,
    words,
    ids: words.map((_, i) => first + page * 36 + row * 6 + i),
  })),
);
export const vocabulary = sets.flatMap((set) => set.words);

export function painting(id) {
  const index = id - first;
  const page = Math.floor(index / 36);
  const sheet = topics[page];
  const [x, y, w, h] = sheet.rects[index % 36];
  const scale = 96 / Math.max(w, h);
  return {
    width: scale * w + '%',
    height: scale * h + '%',
    backgroundImage: 'url("assets/art/everyday/' + (page + 1) + '.webp")',
    backgroundSize: (100 * sheet.width) / w + '% ' + (100 * sheet.height) / h + '%',
    backgroundPosition: (100 * x) / (sheet.width - w) + '% ' + (100 * y) / (sheet.height - h) + '%',
  };
}

// Interleave topics. Crossing midnight or taking time off never skips any of them.
const themes = [0, 6, 4, 1, 5, 2, 7, 3];
const offsets = [0, 1, 3, 0, 0, 0, 4, 4];
const rotate = (arr, n) => [...arr.slice(n), ...arr.slice(0, n)];
export function roundSet(round) {
  const cycle = Math.floor(round / sets.length);
  const topic = themes[(round + cycle * 3) % themes.length];
  const row = (Math.floor(round / themes.length) + offsets[topic] + cycle) % 6;
  return topic * 6 + row;
}
export function lesson(set, variation = 0) {
  const ids = rotate(sets[set].ids, variation % 6);
  // As IDs rotate, each picture gets each activity once in six visits,
  // plus a recall turn on every other visit. Positions are before the optional pairs game.
  const trayAt = [0, 4, 2][variation % 3];
  const phraseAt = [2, 2, 4, 4, 0, 0][variation % 6];
  const tasks = ids.map((id, i) => ({
    set,
    scene: 0,
    id,
    type: i % 2 ? 'word' : i === trayAt ? 'tray' : 'find',
  }));
  tasks[phraseAt].phrase = true;
  if (variation % 2) tasks.splice(3, 0, { set, scene: 0, type: 'match' });
  return tasks;
}
export function daily(round, minutes, history, now = Date.now()) {
  const tasks = [];
  for (let i = 0; i < (minutes === 10 ? 3 : minutes === 5 ? 2 : 1); i++) {
    const set = roundSet(round + i);
    const group = lesson(set, (set % 5) + Math.floor((round + i) / sets.length));
    group.at(-1).completedRound = round + i;
    tasks.push(...group);
  }
  // A single familiar word at the end. Requested help takes priority.
  const review = Object.keys(history)
    .map(Number)
    .filter(
      (id) =>
        id >= 0 &&
        id < first + vocabulary.length &&
        history[id].due <= now &&
        !tasks.some((t) => t.id === id),
    )
    .sort(
      (a, b) => Number(!!history[b].help) - Number(!!history[a].help) || history[a].due - history[b].due,
    )[0];
  if (review !== undefined) {
    const set = review >= first ? Math.floor((review - first) / 6) : undefined;
    tasks.push({ type: 'word', scene: 0, set, id: review, review: true });
  }
  return tasks;
}

// Treat Persian and Arabic keyboard variants alike. Ignore spacing and half-spaces.
const normalized = (text) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[يك]/g, (c) => (c === 'ي' ? 'ی' : 'ک'))
    .replace(/[\p{M}\p{Cf}\p{P}\sـ]/gu, '');
const synonyms = new Map(
  [
    ['lobster', ['خرچنگ', 'خرچنگ دریایی', 'لابستر', 'شاه‌میگو', 'شاه میگوی دریایی']],
    ['shrimp', ['prawn']],
    ['fridge', ['refrigerator', 'یخچال فریزر']],
    ['tahchin', ['ته چین', 'tah chin']],
    ['saffronricecake', ['tahchin']],
    ['running shoes', ['sneakers', 'trainers', 'کتانی']],
    ['clementine', ['mandarin', 'tangerine']],
    ['pyjamas', ['pajamas']],
    ['television', ['TV']],
    ['phone', ['telephone', 'mobile', 'cellphone']],
    ['eggplant', ['aubergine']],
    ['soccer ball', ['football']],
    ['adhesive bandage', ['band aid']],
    ['pool table', ['billiards']],
    ['doughnut', ['donut']],
    ['coffee pot', ['cezve']],
  ].map(([k, v]) => [normalized(k), v]),
);
export function wordMatches(words, query) {
  const q = normalized(query);
  if (!q) return [];
  const results = [];
  words.forEach(([fa, en], id) => {
    const names = [fa, en, ...(synonyms.get(normalized(en)) || [])].map(normalized);
    const score = Math.min(
      ...names.map((n) => (n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3)),
    );
    if (score < 3) results.push({ id, score });
  });
  return results.sort((a, b) => a.score - b.score).map((x) => x.id);
}

// Only split on a whole word. For example, 'tea' in 'teaspoon' must stay intact.
export function exampleParts(word, line) {
  const lower = line.toLowerCase(),
    target = word.toLowerCase();
  if (!target) return null;
  for (let at = lower.indexOf(target); at !== -1; at = lower.indexOf(target, at + 1)) {
    const end = at + target.length;
    if (!/[a-z]/i.test(line[at - 1] || '') && !/[a-z]/i.test(line[end] || ''))
      return [line.slice(0, at), line.slice(at, end), line.slice(end)];
  }
  return null;
}

// Match only the whole name. A "pool cue" must not open the picture for "pool".
export function relatedPhoto(sections, [persian, english]) {
  const name = normalized(english),
    fa = normalized(persian);
  if (!name || !sections) return null;
  for (const [i, section] of sections.entries()) {
    const j = section.findIndex(
      (line) => normalized(line[1]) === name || (fa && normalized(line[0]) === fa),
    );
    if (j !== -1) return { i, j };
  }
  return null;
}
