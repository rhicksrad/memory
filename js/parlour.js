import { h } from './ui.js';
import {
  adjacent,
  cipher,
  covered,
  ladder,
  newBoard,
  playBoard,
  playCipher,
  playCovered,
  playLadder,
  wordBoard,
} from './classics.js';

export const games = {
  rack: [['هفت حرف', 'Seven letters'], 'orchard'],
  trail: [['مسیر واژه', 'Word trail'], 'garden'],
  duet: [['بازی دونفره', 'Tile duel'], 'dinner'],
  ladder: [['نردبان واژه', 'Word ladder'], 'terrace'],
  covered: [['حدس حروف', 'Guess letters'], 'home'],
  cipher: [['رمزگشایی', 'Secret saying'], 'bazaar'],
};
const hint = ['راهنما', 'Hint'],
  undo = ['برگشت', 'Undo'],
  check = ['بررسی', 'Check'];
function fresh(mode, round = 0) {
  if (mode === 'cipher') return { round, at: 0, map: {} };
  if (mode === 'covered') return { round, used: '', misses: 0 };
  if (mode === 'ladder') return { round, steps: [] };
  return newBoard(round);
}
const gold = (n) => h('small', { class: 'corner' }, n);

export function parlour(
  mode,
  state,
  { boards, page, btn, actions, txt, places, save, render, placeTitle },
) {
  const english = Boolean(state.lang);
  const script = english ? { lang: 'en', dir: 'ltr' } : { lang: 'fa', dir: 'rtl' };
  const digits = (n) => (english ? String(n) : String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]));
  const blank = english ? '_' : 'ـ';
  const lines = (...children) => h('div', { class: 'fa-line', ...script }, children);
  const tally = (pair) => h('strong', { class: 'tally', ...script }, pair[state.lang]);
  const tile = (label, run, cls = '', props = {}) =>
    h('button', { type: 'button', onClick: run, class: 'porcelain ' + cls, ...script, ...props }, label);
  const g = (boards[mode] ??= fresh(mode));
  const play = (action) => {
    if (mode === 'cipher') playCipher(g, action, english);
    else if (mode === 'covered') playCovered(g, action, english);
    else if (mode === 'ladder') playLadder(g, action, english);
    else playBoard(mode, g, action, english);
    save();
    render();
  };
  const next = () => {
    boards[mode] = fresh(mode, g.round + 1);
    save();
    render();
  };
  const key = (title, act, disabled = false, main = false) =>
    btn(title, () => play(act), main ? 'primary' : '', { disabled });
  const show = (message, board, controls) =>
    page(
      games[mode][0],
      h(
        'div',
        { class: 'salon ' + mode + (controls ? '' : ' complete') },
        txt(message, 'puzzle-instruction'),
        board,
      ),
      controls || actions(btn(['دور بعد', 'Next round'], next, 'primary'), btn(placeTitle, places)),
    );
  const panel = (...kids) => h('div', { class: 'worktop' }, kids);
  const keys = (items, count = 4) =>
    h(
      'div',
      { class: 'keys', style: { gridTemplateColumns: 'repeat(' + count + ', minmax(0,1fr))' }, ...script },
      items,
    );
  if (mode === 'covered') {
    const { word, en, fa, clue, keys: letters } = covered(g.round, english);
    const guesses = [...word].map((c) => (g.used.includes(c) ? c : blank));
    // Use only the board language for clues. Show the translation after solving.
    const prompt = g.done
      ? [fa, en]
      : english
        ? [null, g.help ? clue : 'Guess the English word']
        : [g.help ? clue : 'کلمهٔ فارسی را حدس بزنید', null];
    const misses = [...g.used].filter((c) => !word.includes(c));
    return show(
      prompt,
      panel(
        lines(guesses.map((c) => h('span', { class: 'single' + (c !== blank ? ' inked' : '') }, c))),
        !g.done &&
          keys(
            letters.map((c) =>
              tile(c, () => play(c), !g.used.includes(c) ? '' : word.includes(c) ? 'inked' : 'discard', {
                disabled: g.used.includes(c),
              }),
            ),
            5,
          ),
        g.done && misses.length ? tally(['حدس‌های دیگر', 'Other guesses']) : null,
        g.done && misses.length ? lines(misses.join(' · ')) : null,
      ),
      !g.done &&
        actions(
          btn(
            g.help ? ['بستن راهنما', 'Hide clue'] : ['راهنما', 'Clue'],
            () => {
              g.help = !g.help;
              save();
              render();
            },
            '',
            { 'aria-pressed': String(!!g.help) },
          ),
          key(['نمایش یک حرف', 'Show a letter'], 'hint'),
        ),
    );
  }
  if (mode === 'cipher') {
    const { phrase, letters, keys: lettersShown } = cipher(g.round, english);
    const full = Object.keys(g.map).length === letters.length;
    const prompt = g.done
      ? ['ضرب‌المثل کامل شد', 'Saying solved']
      : g.miss
        ? ['حرف مشخص‌شده را عوض کنید', 'Change the marked letter']
        : full
          ? ['پاسخ را بررسی کنید', 'Check the saying']
          : [
              'برای شمارهٔ ' + digits(g.at + 1) + ' یک حرف انتخاب کنید',
              'Pick a letter for ' + digits(g.at + 1) + '. Same number, same letter.',
            ];
    const grouped = phrase.split(' ').map((w) =>
      h(
        'span',
        { class: 'code-word' },
        [...w].map((c) => {
          const id = letters.indexOf(c);
          return tile(
            [gold(digits(id + 1)), g.map[id] || blank],
            () => play(id),
            'symbol' + (g.at === id ? ' lit' : ''),
            { 'aria-pressed': String(g.at === id) },
          );
        }),
      ),
    );
    const cols = letters.length > 15 ? 6 : letters.length > 12 ? 5 : 4;
    return show(
      prompt,
      g.done
        ? panel(lines(phrase))
        : panel(
            h('div', { class: 'coded', ...script }, grouped),
            keys(
              lettersShown.map((c) =>
                tile(c, () => play(c), Object.values(g.map).includes(c) ? 'inked' : ''),
              ),
              cols,
            ),
          ),
      !g.done &&
        actions(
          key(check, 'check', !full, true),
          key(['پاک کردن', 'Erase'], 'undo', !g.map[g.at]),
          key(hint, 'hint'),
        ),
    );
  }
  if (mode === 'ladder') {
    const { start, goal, current, options, tip, done } = ladder(g, english);
    const blocked = !done && (g.steps.length >= 4 || !options.length || (g.hint && !tip));
    const prompt = done
      ? ['به مقصد رسیدید', 'You reached the goal']
      : blocked
        ? ['یک قدم برگردید', 'Go back a step']
        : [
            'در چهار گام به «' + goal + '» برسید',
            'Reach ' + goal + ' in 4 steps. Change one letter at a time.',
          ];
    const path = [start, ...g.steps];
    return show(
      prompt,
      panel(
        lines(
          Array.from({ length: 5 }, (_, i) =>
            h(
              'span',
              { class: 'rung' + (i === path.length - 1 ? ' inked' : i === 4 ? ' lit' : '') },
              path[i] || (i === 4 ? goal : '···'),
            ),
          ),
        ),
        !done && !blocked
          ? keys(
              options.map((w) => tile(w, () => play(w), g.hint && w === tip ? 'lit' : '')),
              2,
            )
          : done
            ? null
            : lines(current + (english ? ' → ' : ' ← ') + goal),
      ),
      !done && actions(key(undo, 'undo', !g.steps.length, blocked), key(hint, 'hint', blocked)),
    );
  }
  const duel = mode === 'duet',
    trail = mode === 'trail';
  const { letters, solutions } = wordBoard(mode, g.round, english);
  const word = g.path.map((i) => letters[i]).join('');
  const canFinish = !duel && g.found.length >= 5;
  const retry = g.notice === 'outside' || g.notice === 'repeat';
  const player = (i) => (i ? ['نفر دوم', 'Player 2'] : ['نفر اول', 'Player 1']);
  const scores = duel
    ? h(
        'div',
        { class: 'scores' },
        g.points.map((n, i) =>
          h(
            'span',
            { class: i === g.turn % 2 && !g.done ? 'lit' : '' },
            player(i)[state.lang] + ' · ' + digits(n),
          ),
        ),
      )
    : null;
  const winner =
    g.points[0] === g.points[1]
      ? ['مساوی', 'A tie']
      : g.points[0] > g.points[1]
        ? ['نفر اول برنده شد', 'Player 1 wins']
        : ['نفر دوم برنده شد', 'Player 2 wins'];
  const message = g.ask
    ? ['هر دو قبول دارید؟', 'Both agree to count it?']
    : g.notice === 'outside'
      ? canFinish
        ? ['واژهٔ دیگری بسازید یا پایان را بزنید', 'Try another word or tap Finish']
        : ['واژهٔ دیگری بسازید یا راهنما را بزنید', 'Try another word or tap Hint']
      : g.notice === 'repeat'
        ? ['تکراری است، واژهٔ دیگری بسازید', 'Already played. Try another word']
        : g.notice === 'ready'
          ? ['واژه را ثبت کنید', 'Submit this word']
          : duel
            ? !word
              ? ['با سه حرف یا بیشتر واژه بسازید', 'Make a word of 3 or more letters']
              : ['هر حرف یک امتیاز، طلایی دو امتیاز بیشتر', '1 per letter, gold adds 2']
            : canFinish
              ? ['پایان را بزنید یا واژهٔ دیگری بسازید', 'Finish or find another word']
              : trail
                ? ['سه حرف یا بیشتر را به هم وصل کنید', 'Link 3 or more neighbours']
                : ['پنج واژهٔ سه‌حرفی یا بلندتر بسازید', 'Find five words of 3+ letters'];
  const found = lines(g.found.slice(-6).join(' · '));
  if (g.done) {
    const more = duel ? [] : solutions.filter((s) => !g.found.includes(s.word)).slice(0, 4);
    return show(
      duel ? winner : [digits(g.found.length) + ' واژه ساختید', g.found.length + ' words found'],
      panel(
        scores,
        found,
        more.length ? tally(['واژه‌های دیگر', 'More possibilities']) : null,
        more.length ? lines(more.map((s) => s.word).join(' · ')) : null,
      ),
    );
  }
  const cards = keys(
    letters.map((c, i) => {
      const position = g.path.indexOf(i);
      const unavailable = trail && g.path.length && !adjacent(g.path.at(-1), i);
      const selected = position >= 0;
      return tile(
        [c, selected ? gold(digits(position + 1)) : duel && i === g.turn ? gold('+' + digits(2)) : null],
        () => play(i),
        selected ? 'inked' : duel && i === g.turn ? 'lit' : unavailable ? 'faint' : '',
        {
          'aria-pressed': String(selected),
          disabled: selected ? g.path.at(-1) !== i : !!unavailable,
        },
      );
    }),
  );
  return show(
    message,
    panel(
      scores,
      h(
        'div',
        { class: 'spelt' },
        lines(word || '···'),
        h(
          'span',
          { class: 'total', dir: 'ltr' },
          !duel && g.found.length > 5
            ? digits(g.found.length) + (english ? ' words' : ' واژه')
            : digits(duel ? g.turn + 1 : g.found.length) + ' / ' + digits(duel ? 6 : 5),
        ),
      ),
      cards,
      g.found.length ? found : null,
    ),
    actions(
      g.ask
        ? key(['قبول', 'Count it'], 'accept', false, true)
        : key(['ثبت', 'Play word'], 'check', word.length < 3 || retry, !(canFinish && !word)),
      key(undo, 'undo', !word),
      duel
        ? key(['رد نوبت', 'Pass'], 'pass', !!word)
        : canFinish
          ? key(['پایان', 'Finish'], 'finish', false, !word)
          : key(hint, 'hint'),
    ),
  );
}
