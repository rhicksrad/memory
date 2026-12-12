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
  const types = [
    ['tray', 'word', 'find', 'word', 'find', 'word'],
    ['find', 'word', 'tray', 'word', 'find', 'word'],
    ['find', 'word', 'find', 'word', 'tray', 'word'],
  ][variation % 3];
  const tasks = ids.map((id, i) => ({ set, scene: 0, id, type: types[i] }));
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
