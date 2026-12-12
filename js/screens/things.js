// Adding and managing the player's own content.
import * as store from '../store.js';
import { h, button, render, screen, play, announce } from '../ui.js';
import { GOALS, goalById, SAYINGS } from '../content.js';
import { painting } from '../art.js';

// Shrink a photo so many fit in the browser's storage.
function resizePhoto(file, max = 480) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that picture'));
    };
    img.src = url;
  });
}

export function showAddChooser() {
  render(
    screen(
      { title: 'Add' },
      h('h1', {}, 'What would you like to add?'),
      h(
        'div',
        { class: 'stack home-menu' },
        GOALS.map((g) =>
          h('a', { class: 'btn btn-block btn-big', href: `#/add/${g.id}` }, h('span', { class: 'goal-pic' }, painting(g.art)), h('span', {}, ADD_TITLES[g.id])),
        ),
      ),
      h('h2', {}, 'Nothing to add today?'),
      h('p', {}, 'Practice finishing familiar sayings instead.'),
      hasSayings()
        ? h('p', { class: 'muted' }, 'The sayings are already in your practice.')
        : button('Add familiar sayings', addSayings, 'btn-block'),
    ),
  );
}

const ADD_TITLES = {
  person: 'A person, with their photo',
  place: 'Where I keep something',
  routine: 'Something I do each week',
  fact: 'Anything else to remember',
};

function hasSayings() {
  return store.get().items.some((it) => it.deck === 'sayings');
}

function addSayings() {
  for (const [prompt, answer] of SAYINGS) store.addItem({ kind: 'fact', prompt, answer, deck: 'sayings' });
  play('good');
  location.hash = '#/practice';
}

// One simple form per kind. Questions are written for the player, so they
// only type the answer parts.
export function showAddForm(kind) {
  const goal = goalById(kind);
  if (!goal) {
    location.hash = '#/add';
    return;
  }
  let photo = null;
  const msg = h('p', { class: 'feedback gentle', role: 'status' });
  const fields = [];
  const field = (id, label, help, attrs = {}) => {
    const input = h('input', { type: 'text', id, ...attrs });
    fields.push(input);
    return [h('label', { for: id }, label, help ? h('span', { class: 'help' }, help) : null), input];
  };

  let body;
  let build;
  if (kind === 'person') {
    const preview = h('img', { class: 'photo', alt: '', hidden: true });
    const fileInput = h('input', { type: 'file', accept: 'image/*', id: 'photo', class: 'sr-only' });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files[0];
      if (!f) return;
      try {
        photo = await resizePhoto(f);
        preview.src = photo;
        preview.hidden = false;
        pickLabel.textContent = 'Choose a different photo';
      } catch {
        msg.textContent = 'That picture could not be opened. Please try another one.';
      }
    });
    const pickLabel = h('span', {}, 'Choose a photo');
    body = [
      preview,
      h('label', { class: 'btn btn-block btn-big' }, pickLabel, fileInput),
      ...field('a', 'Their name', 'For example: Anna', { 'data-autofocus': true }),
      ...field('b', 'Who they are to you (optional)', 'For example: my granddaughter'),
    ];
    build = ([name, who]) =>
      name && {
        prompt: photo ? 'Who is this?' : `Who is ${who || 'this person'}?`,
        answer: name,
        detail: who,
        photo,
        valid: photo || who,
        invalidMsg: 'Please add a photo, or say who they are to you.',
      };
  } else if (kind === 'place') {
    body = [
      ...field('a', 'The thing', 'For example: my keys', { 'data-autofocus': true }),
      ...field('b', 'Where it goes', 'For example: in the bowl by the front door'),
    ];
    build = ([thing, where]) => thing && where && { prompt: `Where do I keep ${thing}?`, answer: where, valid: true };
  } else if (kind === 'routine') {
    body = [
      ...field('a', 'When', 'For example: Tuesday morning', { 'data-autofocus': true }),
      ...field('b', 'What I do then', 'For example: swimming at the leisure center at 10'),
    ];
    build = ([when, what]) => when && what && { prompt: `What do I do on ${when}?`, answer: what, valid: true };
  } else {
    body = [
      ...field('a', 'The question', 'For example: What is my neighbor’s dog called?', { 'data-autofocus': true }),
      ...field('b', 'The answer', 'For example: Biscuit'),
    ];
    build = ([q, a]) => q && a && { prompt: q, answer: a, valid: true };
  }

  function save(again) {
    const values = fields.map((f) => f.value.trim());
    const data = build(values);
    if (!data) {
      msg.textContent = 'Please fill in both boxes.';
      fields.find((f) => !f.value.trim())?.focus();
      return;
    }
    if (!data.valid) {
      msg.textContent = data.invalidMsg;
      return;
    }
    const item = store.addItem({ kind, prompt: data.prompt, answer: data.answer, detail: data.detail || '', photo: data.photo || null });
    if (!item) {
      msg.textContent = 'This device is out of space. Try a smaller photo, or remove something you no longer need.';
      return;
    }
    play('good');
    if (again) {
      showAddForm(kind);
      announce('Saved. You can add another.');
    } else {
      showSaved(item);
    }
  }

  render(
    screen(
      { title: 'Add' },
      h('h1', {}, ADD_TITLES[kind]),
      body,
      msg,
      h('div', { class: 'stack' }, button('Save', () => save(false), 'btn-primary btn-big'), button('Save and add another', () => save(true), 'btn-big')),
    ),
  );
}

function showSaved(item) {
  render(
    screen(
      { title: 'Add' },
      h('h1', {}, 'Saved.'),
      h('p', {}, 'It will come up in your practice, a little at a time.'),
      h('div', { class: 'card' }, item.photo ? h('img', { class: 'photo', src: item.photo, alt: '' }) : null, h('p', {}, item.prompt), h('p', { class: 'answer' }, item.answer)),
      h(
        'div',
        { class: 'stack', style: { marginTop: '1rem' } },
        h('a', { class: 'btn btn-primary btn-big', href: '#/practice' }, 'Practice now'),
        h('a', { class: 'btn btn-big', href: '#/add' }, 'Add something else'),
        h('a', { class: 'btn btn-big', href: '#/' }, 'Back to the start'),
      ),
    ),
  );
}

export function showThings() {
  const s = store.get();
  const own = s.items.filter((it) => !it.deck);
  const sayings = s.items.filter((it) => it.deck === 'sayings');

  const row = (it) => {
    let confirming = false;
    const del = button('Remove', () => {
      if (!confirming) {
        confirming = true;
        del.textContent = 'Yes, remove it';
        return;
      }
      store.removeItem(it.id);
      showThings();
      announce('Removed.');
    }, 'btn-quiet');
    return h(
      'li',
      { class: 'card thing' },
      it.photo ? h('img', { src: it.photo, alt: '' }) : h('span', { class: 'goal-pic big' }, painting(goalById(it.kind)?.art || 'goals/fact')),
      h('div', { class: 'text' }, h('div', { class: 'muted small' }, it.prompt), h('strong', {}, it.answer), it.detail ? h('div', { class: 'small' }, it.detail) : null,
        h('div', { class: 'actions' }, h('a', { class: 'btn btn-quiet', href: `#/edit/${it.id}` }, 'Change'), del)),
    );
  };

  render(
    screen(
      { title: 'My things' },
      h('h1', {}, 'Everything you’ve added'),
      own.length ? h('ul', { class: 'list' }, own.map(row)) : h('p', {}, 'Nothing yet.'),
      h('div', { class: 'stack', style: { marginTop: '1rem' } }, h('a', { class: 'btn btn-primary btn-big', href: '#/add' }, 'Add a person or thing')),
      sayings.length
        ? [
            h('h2', {}, 'Familiar sayings'),
            h('p', {}, `${sayings.length} sayings are in your practice.`),
            button('Take the sayings out', () => {
              store.update((st) => {
                st.items = st.items.filter((it) => it.deck !== 'sayings');
              });
              showThings();
            }, 'btn-block'),
          ]
        : null,
    ),
  );
}

// Change something already added. The schedule is kept, so practice carries on.
export function showEdit(id) {
  const item = store.get().items.find((it) => it.id === id);
  if (!item) {
    location.hash = '#/things';
    return;
  }
  let photo = item.photo;
  const msg = h('p', { class: 'feedback gentle', role: 'status' });
  const q = h('input', { type: 'text', id: 'q', value: item.prompt });
  const a = h('input', { type: 'text', id: 'a', value: item.answer, 'data-autofocus': true });
  const d = h('input', { type: 'text', id: 'd', value: item.detail || '' });
  const preview = h('img', { class: 'photo', alt: '', src: photo || '', hidden: !photo });
  const fileInput = h('input', { type: 'file', accept: 'image/*', class: 'sr-only' });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0];
    if (!f) return;
    try {
      photo = await resizePhoto(f);
      preview.src = photo;
      preview.hidden = false;
    } catch {
      msg.textContent = 'That picture could not be opened. Please try another one.';
    }
  });

  function save() {
    if (!q.value.trim() || !a.value.trim()) {
      msg.textContent = 'Please fill in the question and the answer.';
      return;
    }
    const ok = store.update((s) => {
      const it = s.items.find((x) => x.id === id);
      if (!it) return;
      it.prompt = q.value.trim();
      it.answer = a.value.trim();
      it.detail = d.value.trim();
      it.photo = photo;
    });
    if (!ok) {
      msg.textContent = 'This device is out of space. Try a smaller photo.';
      return;
    }
    play('good');
    location.hash = '#/things';
    announce('Saved.');
  }

  render(
    screen(
      { title: 'Change' },
      h('h1', {}, 'Change this'),
      item.kind === 'person' || photo ? [preview, h('label', { class: 'btn btn-block' }, photo ? 'Choose a different photo' : 'Add a photo', fileInput)] : null,
      h('label', { for: 'q' }, 'The question'),
      q,
      h('label', { for: 'a' }, 'The answer'),
      a,
      h('label', { for: 'd' }, 'A note to go with the answer (optional)'),
      d,
      msg,
      h('div', { class: 'stack', style: { marginTop: '1rem' } }, button('Save changes', save, 'btn-primary btn-big'), h('a', { class: 'btn btn-big', href: '#/things' }, 'Cancel')),
    ),
  );
}
