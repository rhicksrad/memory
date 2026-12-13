// Adding and managing the player's own content.
import * as store from '../store.js';
import { h, button, render, screen, play, announce, linkBtn } from '../ui.js';
import { bi, tx } from '../i18n.js';
import { GOALS, goalById, SAYINGS, RELATIONS } from '../content.js';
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

const ADD = { title: ['اضافه کردن', 'Add'], bg: 'paper' };

const ADD_TITLES = {
  person: ['یک آدم، با عکسش', 'A person, with their photo'],
  place: ['جای چیزی که نگه می‌دارم', 'Where I keep something'],
  routine: ['کاری که هر هفته انجام می‌دهم', 'Something I do each week'],
  word: ['یک کلمه به فارسی و انگلیسی', 'A word in Farsi and English'],
  fact: ['هر چیز دیگری برای به خاطر سپردن', 'Anything else to remember'],
};

export function showAddChooser() {
  render(
    screen(
      ADD,
      bi('دوست دارید چه چیزی اضافه کنید؟', 'What would you like to add?', { tag: 'h1' }),
      h(
        'div',
        { class: 'stack home-menu' },
        GOALS.filter((g) => ADD_TITLES[g.id]).map((g) =>
          h('a', { class: 'btn btn-block btn-big add-choice', href: `#/add/${g.id}` }, h('span', { class: 'goal-pic' }, painting(g.art)), bi(ADD_TITLES[g.id][0], ADD_TITLES[g.id][1])),
        ),
      ),
      bi('امروز چیزی برای اضافه کردن ندارید؟', 'Nothing to add today?', { tag: 'h2' }),
      bi('به جایش ضرب‌المثل‌های فارسی را کامل کنید و معادل انگلیسی‌شان را ببینید.', 'Finish well-known Persian sayings instead, and see the English saying that matches.', { tag: 'p' }),
      hasSayings()
        ? bi('ضرب‌المثل‌ها همین حالا در تمرین شما هستند.', 'The sayings are already in your practice.', { tag: 'p', cls: 'muted' })
        : button(['اضافه کردن ضرب‌المثل‌ها', 'Add Persian sayings'], addSayings, 'btn-block'),
    ),
  );
}

function hasSayings() {
  return store.get().items.some((it) => it.deck === 'sayings-fa');
}

function addSayings() {
  for (const [start, end, english] of SAYINGS) {
    store.addItem({ kind: 'fact', prompt: 'Finish the saying', answer: end, detail: english, deck: 'sayings-fa', extra: { promptFa: start, detailFa: '' } });
  }
  play('good');
  location.hash = '#/practice';
}

// One simple form per kind. Questions are written for the player, so they
// only type the answer parts, in whichever language they like.
export function showAddForm(kind) {
  const goal = goalById(kind);
  if (!goal || !ADD_TITLES[kind]) {
    location.hash = '#/add';
    return;
  }
  let photo = null;
  const msg = h('p', { class: 'feedback gentle', role: 'status' });
  const fields = [];
  const say = (fa, en) => { msg.replaceChildren(bi(fa, en)); };
  const field = (id, label, help, attrs = {}) => {
    const input = h('input', { type: 'text', id, dir: 'auto', ...attrs });
    input.addEventListener('input', () => msg.replaceChildren());
    fields.push(input);
    return [h('label', { for: id }, bi(label[0], label[1]), help ? bi(help[0], help[1], { cls: 'help' }) : null), input];
  };

  let body;
  let build;
  if (kind === 'person') {
    const preview = h('img', { class: 'photo', alt: '', hidden: true });
    const fileInput = h('input', { type: 'file', accept: 'image/*', id: 'photo', class: 'sr-only' });
    const pickLabel = h('span', {}, bi('یک عکس انتخاب کنید', 'Choose a photo'));
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files[0];
      if (!f) return;
      try {
        msg.replaceChildren();
        photo = await resizePhoto(f);
        preview.src = photo;
        preview.hidden = false;
        pickLabel.replaceChildren(bi('یک عکس دیگر انتخاب کنید', 'Choose a different photo'));
      } catch {
        say('این عکس باز نشد. لطفاً عکس دیگری را امتحان کنید.', 'That picture could not be opened. Please try another one.');
      }
    });
    const rel = h('select', { id: 'rel', onChange: () => msg.replaceChildren() }, h('option', { value: '' }, '—'), RELATIONS.map(([fa, en], i) => h('option', { value: String(i) }, tx(fa, en))));
    body = [
      preview,
      h('label', { class: 'btn btn-block btn-big' }, pickLabel, fileInput),
      ...field('a', ['نامش', 'Their name'], ['مثلاً: مریم', 'For example: Maryam'], { 'data-autofocus': true }),
      h('label', { for: 'rel' }, bi('چه نسبتی با شما دارد؟ (اختیاری)', 'Who they are to you (optional)'), bi('نسبت به فارسی و انگلیسی، تا هر دو را تمرین کنید.', 'In Farsi and English, so you practice both.', { cls: 'help' })),
      rel,
    ];
    build = ([name]) => {
      const r = rel.value === '' ? null : RELATIONS[Number(rel.value)];
      return name && {
        prompt: photo ? 'Who is this?' : `Who is ${r ? r[1] : 'this person'}?`,
        promptFa: photo ? 'این کیست؟' : `${r ? r[0] : 'این شخص'} کیست؟`,
        answer: name,
        detail: r ? r[1] : '',
        detailFa: r ? r[0] : '',
        photo,
        valid: photo || r,
        invalid: ['لطفاً یک عکس اضافه کنید، یا بگویید چه نسبتی با شما دارد.', 'Please add a photo, or say who they are to you.'],
      };
    };
  } else if (kind === 'place') {
    body = [
      ...field('a', ['آن چیز', 'The thing'], ['مثلاً: کلیدهایم', 'For example: my keys'], { 'data-autofocus': true }),
      ...field('b', ['جایش کجاست', 'Where it goes'], ['مثلاً: توی کاسهٔ کنار در', 'For example: in the bowl by the front door']),
    ];
    build = ([thing, where]) => thing && where && { prompt: `Where do I keep ${thing}?`, promptFa: `${thing} را کجا می‌گذارم؟`, answer: where, valid: true };
  } else if (kind === 'routine') {
    body = [
      ...field('a', ['چه وقت', 'When'], ['مثلاً: سه‌شنبه صبح', 'For example: Tuesday morning'], { 'data-autofocus': true }),
      ...field('b', ['آن موقع چه کار می‌کنم', 'What I do then'], ['مثلاً: پیاده‌روی در پارک با خواهرم', 'For example: a walk in the park with my sister']),
    ];
    build = ([when, what]) => when && what && { prompt: `What do I do on ${when}?`, promptFa: `${when} چه کار می‌کنم؟`, answer: what, valid: true };
  } else if (kind === 'word') {
    body = [
      ...field('a', ['کلمه به فارسی', 'The word in Farsi'], ['مثلاً: نوه', 'For example: نوه'], { 'data-autofocus': true, lang: 'fa', dir: 'rtl' }),
      ...field('b', ['همان کلمه به انگلیسی', 'The same word in English'], ['مثلاً: grandchild', 'For example: grandchild'], { lang: 'en', dir: 'ltr' }),
    ];
    build = ([faWord, enWord]) => faWord && enWord && { prompt: `What is “${faWord}” in English?`, promptFa: `«${faWord}» به انگلیسی چه می‌شود؟`, answer: enWord, valid: true };
  } else {
    body = [
      ...field('a', ['سؤال', 'The question'], ['مثلاً: اسم گربهٔ همسایه چیست؟', 'For example: What is my neighbor’s cat called?'], { 'data-autofocus': true }),
      ...field('b', ['جواب', 'The answer'], ['مثلاً: پیشی', 'For example: Pishi']),
    ];
    build = ([q, a]) => q && a && { prompt: q, answer: a, valid: true };
  }

  function save(again) {
    const values = fields.map((f) => f.value.trim());
    const data = build(values);
    if (!data) {
      if (kind === 'person') say('لطفاً نام را بنویسید.', 'Please enter their name.');
      else say('لطفاً هر دو جا را پر کنید.', 'Please fill in both boxes.');
      fields.find((f) => !f.value.trim())?.focus();
      return;
    }
    if (!data.valid) {
      say(data.invalid[0], data.invalid[1]);
      return;
    }
    const item = store.addItem({
      kind, prompt: data.prompt, answer: data.answer, detail: data.detail || '', photo: data.photo || null,
      extra: { promptFa: data.promptFa || '', detailFa: data.detailFa || '' },
    });
    if (!item) {
      say('جای این دستگاه پر شده است. یک عکس کوچک‌تر امتحان کنید، یا چیزی را که لازم ندارید پاک کنید.', 'This device is out of space. Try a smaller photo, or remove something you no longer need.');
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
      ADD,
      bi(ADD_TITLES[kind][0], ADD_TITLES[kind][1], { tag: 'h1' }),
      body,
      msg,
      h('div', { class: 'stack' }, button(['ذخیره', 'Save'], () => save(false), 'btn-primary btn-big'), button(['ذخیره و یکی دیگر', 'Save and add another'], () => save(true), 'btn-big')),
    ),
  );
}

function promptOf(item) {
  return item.promptFa ? bi(item.promptFa, item.prompt) : h('span', { dir: 'auto' }, item.prompt);
}

function showSaved(item) {
  render(
    screen(
      ADD,
      bi('ذخیره شد.', 'Saved.', { tag: 'h1' }),
      bi('کم‌کم در تمرین‌هایتان می‌آید.', 'It will come up in your practice, a little at a time.', { tag: 'p' }),
      h('div', { class: 'card' }, item.photo ? h('img', { class: 'photo', src: item.photo, alt: '' }) : null, h('p', {}, promptOf(item)), h('p', { class: 'answer', dir: 'auto' }, item.answer)),
      h(
        'div',
        { class: 'stack', style: { marginTop: '1rem' } },
        linkBtn('#/practice', ['همین حالا تمرین کنم', 'Practice now'], 'btn-primary btn-big'),
        linkBtn('#/add', ['چیز دیگری اضافه کنم', 'Add something else'], 'btn-big'),
        linkBtn('#/', ['برگشت به خانه', 'Back to the start'], 'btn-big'),
      ),
    ),
  );
}

export function showThings() {
  const s = store.get();
  const own = s.items.filter((it) => !it.deck);
  const sayings = s.items.filter((it) => it.deck);

  const row = (it) => {
    let confirming = false;
    const del = button(['پاک کردن', 'Remove'], () => {
      if (!confirming) {
        confirming = true;
        del.replaceChildren(bi('بله، پاکش کن', 'Yes, remove it'));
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
      h('div', { class: 'text' }, h('div', { class: 'muted small' }, promptOf(it)), h('strong', { dir: 'auto' }, it.answer), it.detail || it.detailFa ? bi(it.detailFa || '', it.detail || '', { tag: 'div', cls: 'small' }) : null,
        h('div', { class: 'actions' }, linkBtn(`#/edit/${it.id}`, ['تغییر', 'Change'], 'btn-quiet'), del)),
    );
  };

  render(
    screen(
      { title: ['چیزهای من', 'My things'], bg: 'paper' },
      bi('هر چه اضافه کرده‌اید', 'Everything you’ve added', { tag: 'h1' }),
      own.length ? h('ul', { class: 'list' }, own.map(row)) : bi('هنوز چیزی نیست.', 'Nothing yet.', { tag: 'p' }),
      h('div', { class: 'stack', style: { marginTop: '1rem' } }, linkBtn('#/add', ['اضافه کردن آدم یا چیزی تازه', 'Add a person or thing'], 'btn-primary btn-big')),
      sayings.length
        ? [
            bi('ضرب‌المثل‌ها', 'Sayings', { tag: 'h2' }),
            bi(`${sayings.length} ضرب‌المثل در تمرین شماست.`, `${sayings.length} sayings are in your practice.`, { tag: 'p' }),
            button(['ضرب‌المثل‌ها را بردار', 'Take the sayings out'], () => {
              store.update((st) => {
                st.items = st.items.filter((it) => !it.deck);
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
  const q = h('input', { type: 'text', id: 'q', dir: 'auto', value: item.prompt, lang: 'en' });
  const qFa = item.promptFa && h('input', { type: 'text', id: 'q-fa', dir: 'rtl', lang: 'fa', value: item.promptFa });
  const a = h('input', { type: 'text', id: 'a', dir: 'auto', value: item.answer, 'data-autofocus': true });
  const d = h('input', { type: 'text', id: 'd', dir: 'auto', value: item.detail || '' });
  const preview = h('img', { class: 'photo', alt: '', src: photo || null, hidden: !photo });
  const fileInput = h('input', { type: 'file', accept: 'image/*', class: 'sr-only' });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0];
    if (!f) return;
    try {
      photo = await resizePhoto(f);
      preview.src = photo;
      preview.hidden = false;
    } catch {
      msg.replaceChildren(bi('این عکس باز نشد. لطفاً عکس دیگری را امتحان کنید.', 'That picture could not be opened. Please try another one.'));
    }
  });

  function save() {
    if (!q.value.trim() || !a.value.trim()) {
      msg.replaceChildren(bi('لطفاً سؤال و جواب را پر کنید.', 'Please fill in the question and the answer.'));
      return;
    }
    const ok = store.update((s) => {
      const it = s.items.find((x) => x.id === id);
      if (!it) return;
      it.prompt = q.value.trim();
      if (qFa) it.promptFa = qFa.value.trim();
      it.answer = a.value.trim();
      it.detail = d.value.trim();
      it.photo = photo;
    });
    if (!ok) {
      msg.replaceChildren(bi('جای این دستگاه پر شده است. یک عکس کوچک‌تر امتحان کنید.', 'This device is out of space. Try a smaller photo.'));
      return;
    }
    play('good');
    location.hash = '#/things';
    announce('Saved.');
  }

  render(
    screen(
      { title: ['تغییر', 'Change'], bg: 'paper' },
      bi('تغییر دادن', 'Change this', { tag: 'h1' }),
      item.kind === 'person' || photo ? [preview, h('label', { class: 'btn btn-block' }, photo ? bi('یک عکس دیگر انتخاب کنید', 'Choose a different photo') : bi('اضافه کردن عکس', 'Add a photo'), fileInput)] : null,
      h('label', { for: 'q' }, qFa ? bi('سؤال به انگلیسی', 'Question in English') : bi('سؤال', 'The question')),
      q,
      qFa ? [h('label', { for: 'q-fa' }, bi('سؤال به فارسی', 'Question in Farsi')), qFa] : null,
      h('label', { for: 'a' }, bi('جواب', 'The answer')),
      a,
      h('label', { for: 'd' }, bi('یادداشتی کنار جواب (اختیاری)', 'A note to go with the answer (optional)')),
      d,
      msg,
      h('div', { class: 'stack', style: { marginTop: '1rem' } }, button(['ذخیرهٔ تغییرها', 'Save changes'], save, 'btn-primary btn-big'), linkBtn('#/things', ['انصراف', 'Cancel'], 'btn-big')),
    ),
  );
}
