// Difficulty, one setting for every game.
// Easy: the answer choices are on screen, as before.
// Medium: the choices stay hidden until "Show hint"; think of the answer first.
// Hard: hidden too, and the hint is only a first letter or a short clue,
//       so the answer has to come from memory.
import * as store from './store.js';
import { h, button, play } from './ui.js';
import { bi } from './i18n.js';

export const LEVELS = [
  { id: 'easy', fa: 'آسان', en: 'Easy', helpFa: 'گزینه‌ها از اول دیده می‌شوند.', helpEn: 'The choices are on screen.' },
  { id: 'medium', fa: 'متوسط', en: 'Medium', helpFa: 'اول جواب را به یاد بیاورید؛ گزینه‌ها با «راهنمایی» می‌آیند.', helpEn: 'Recall it first. “Show hint” brings up the choices.' },
  { id: 'hard', fa: 'سخت', en: 'Hard', helpFa: 'اول یک سرنخ می‌بینید. بعد می‌توانید گزینه‌ها را ببینید.', helpEn: 'Show hint gives a clue. Then you can reveal the choices.' },
];

export function level() {
  const d = store.get().settings.difficulty;
  return LEVELS.some((l) => l.id === d) ? d : 'easy';
}

export const hidesChoices = () => level() !== 'easy';

// A row of three buttons; onChange runs after the setting is saved.
export function difficultyPicker(onChange) {
  const cur = level();
  return h(
    'div',
    { class: 'difficulty', role: 'group', 'aria-label': 'Difficulty' },
    bi('سختی', 'Difficulty', { tag: 'p', cls: 'difficulty-label' }),
    h('div', { class: 'row difficulty-row' },
      LEVELS.map((l) =>
        button([l.fa, l.en], () => {
          store.update((s) => (s.settings.difficulty = l.id));
          play('tap');
          onChange?.();
        }, l.id === cur ? 'btn-primary' : '', { 'aria-pressed': String(l.id === cur) }),
      ),
    ),
    (() => {
      const l = LEVELS.find((x) => x.id === cur);
      return bi(l.helpFa, l.helpEn, { tag: 'p', cls: 'muted small difficulty-help' });
    })(),
  );
}

// Wraps a set of choices. On Easy they show straight away. Otherwise the
// player sees "Show hint" (and, on Hard, a clue first), then the choices.
// reveal() also lets a direct answer request dismiss the hints.
export function hiddenChoices(choicesEl, { clue = null } = {}) {
  if (!hidesChoices()) return { el: choicesEl, reveal() {} };
  let clueShown = false;
  choicesEl.hidden = true;
  const clueBox = h('div', { class: 'clue', role: 'status' });
  const think = bi('اول جواب را در ذهنتان بیاورید.', 'Think of the answer first.', { tag: 'p', cls: 'muted think' });
  const btn = button(['راهنمایی', 'Show hint'], () => {
    play('soft');
    if (level() === 'hard' && clue && !clueShown) {
      clueShown = true;
      clueBox.replaceChildren(bi(clue[0], clue[1], { tag: 'p', cls: 'hint' }));
      btn.replaceChildren(bi('گزینه‌ها را نشان بده', 'Show the choices'));
      return;
    }
    reveal();
    choicesEl.querySelector('button')?.focus();
  }, 'btn-big hint-btn');
  function reveal() {
    choicesEl.hidden = false;
    think.remove();
    clueBox.remove();
    btn.remove();
  }
  return { el: h('div', { class: 'hidden-choices' }, think, clueBox, btn, choicesEl), reveal };
}

// A first-letter clue for an English answer.
export function letterClue(answer) {
  const a = answer.trim();
  const words = a.split(/\s+/);
  const shape = words.map((w) => w.charAt(0) + w.slice(1).replace(/[A-Za-z]/g, '·')).join(' ');
  return [`شکلش این است: ${shape}`, `It looks like this: ${shape}`];
}
