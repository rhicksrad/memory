import * as store from '../store.js';
import { h, button, render, screen, announce, linkBtn } from '../ui.js';
import { bi, tx } from '../i18n.js';
import { icon } from '../icons.js';

const RELATIONS = [
  ['همسرم', 'my husband'],
  ['همسرم', 'my wife'],
  ['پسرم', 'my son'],
  ['دخترم', 'my daughter'],
  ['نوه‌ام', 'my grandson'],
  ['نوه‌ام', 'my granddaughter'],
  ['برادرم', 'my brother'],
  ['خواهرم', 'my sister'],
  ['عروسم', 'my daughter-in-law'],
  ['دامادم', 'my son-in-law'],
  ['دوستم', 'my friend'],
  ['همسایه‌ام', 'my neighbor'],
  ['پزشکم', 'my doctor'],
];

// Shrink a photo so many fit in the browser's storage.
function resizePhoto(file, max = 480) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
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

const types = {
  person: { icon: 'person', title: ['یک نفر و عکس او', 'A person and their photo'], a: ['نام', 'Name'] },
  place: { icon: 'keys', title: ['جای وسایلم', 'Where I keep something'], a: ['وسیله', 'Item'], b: ['جای آن', 'Where it goes'] },
  routine: { icon: 'calendar', title: ['برنامهٔ من', 'My routine'], a: ['چه وقت', 'When'], b: ['چه کاری انجام می‌دهم', 'What I do'] },
  word: { icon: 'words', title: ['یک واژه به فارسی و انگلیسی', 'A word in Farsi and English'], a: ['فارسی', 'Farsi'], b: ['انگلیسی', 'English'] },
  fact: { icon: 'note', title: ['یادداشت', 'A note'], a: ['عنوان', 'Title'], b: ['یادداشت', 'Note'] },
};

const heading = (label) => bi(...label, { tag: 'h1' });
const feedback = () => h('p', { class: 'feedback', role: 'status' });
const storageError = () => bi('ذخیره نشد. فضای دستگاه را بررسی کنید.', 'Couldn’t save. Check that this browser has space to store cards.');
const cardPhoto = (item) => /^data:image\//i.test(item?.photo) ? item.photo : null;

export function showAddChooser() {
  render(screen({},
    heading(['چه چیزی اضافه می‌کنید؟', 'What would you like to add?']),
    h('div', { class: 'stack' }, Object.entries(types).map(([kind, type]) =>
      h('a', { class: 'btn add-choice', href: '#/add/' + kind }, icon(type.icon), bi(...type.title)),
    )),
    linkBtn('#/things', ['انصراف', 'Cancel'], 'btn-quiet'),
  ));
}

export function showEdit(id) {
  const item = store.get().items.find((it) => it.id === id && !it.deck);
  if (item) showAddForm(item.kind, item);
  else location.replace('#/things');
}

export function showAddForm(kind, item = null, saved = false) {
  if (!Object.hasOwn(types, kind)) {
    location.replace('#/add');
    return;
  }
  const type = types[kind];
  const person = kind === 'person';
  const msg = feedback();
  const fields = [];
  function field(id, label, value = '', attrs = {}) {
    const input = h('input', { type: 'text', id, dir: 'auto', value, ...attrs });
    input.addEventListener('input', () => msg.replaceChildren());
    fields.push(h('label', { for: id }, bi(...label)), input);
    return input;
  }

  let photo = cardPhoto(item);
  const submit = button(item ? ['ذخیرهٔ تغییرها', 'Save changes'] : ['ذخیره', 'Save'], null, 'btn-primary', { type: 'submit' });
  const again = button(['ذخیره و یکی دیگر', 'Save and add another'], () => save(true));
  if (person || photo) {
    const preview = h('img', { class: 'photo', alt: '', src: photo, hidden: !photo });
    const picker = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', id: 'photo' });
    const label = h('span');
    const remove = button(['حذف عکس', 'Remove photo'], () => {
      photo = null;
      picker.value = '';
      refreshPhoto();
      picker.focus();
    }, 'btn-quiet');
    function refreshPhoto() {
      if (photo) preview.src = photo;
      else preview.removeAttribute('src');
      preview.hidden = remove.hidden = !photo;
      label.replaceChildren(photo ? bi('یک عکس دیگر انتخاب کنید', 'Choose a different photo') : bi('یک عکس انتخاب کنید', 'Choose a photo'));
    }
    picker.addEventListener('change', async () => {
      const file = picker.files[0];
      if (!file) return;
      picker.disabled = submit.disabled = again.disabled = remove.disabled = true;
      msg.replaceChildren(bi('در حال آماده کردن عکس…', 'Preparing photo…'));
      try {
        photo = await resizePhoto(file);
        refreshPhoto();
        msg.replaceChildren();
      } catch {
        msg.replaceChildren(bi('این عکس باز نشد. عکس دیگری را امتحان کنید.', 'Couldn’t open this photo. Please try another one.'));
      } finally {
        picker.disabled = submit.disabled = again.disabled = remove.disabled = false;
      }
    });
    refreshPhoto();
    fields.push(preview, h('div', { class: 'row' }, h('label', { class: 'btn' }, label, picker), remove));
  }

  const prompt = person ? null : field(item ? 'q' : 'a', type.a, item?.prompt);
  const promptFa = !person && item?.promptFa ? field('q-fa', ['عنوان فارسی', 'Farsi title'], item.promptFa, { lang: 'fa' }) : null;
  const answer = field(item || person ? 'a' : 'b', person ? type.a : type.b, item?.answer);
  let relation, detail, detailFa;
  if (person && !item) {
    relation = h('select', { id: 'rel' }, h('option', { value: '' }, '—'),
      RELATIONS.map(([fa, en], i) => h('option', { value: String(i) }, tx(fa, en))));
    fields.push(h('label', { for: 'rel' }, bi('نسبت شما (اختیاری)', 'Relationship (optional)')), relation);
  } else if (item) {
    detail = field('d', ['توضیحات (اختیاری)', 'Details (optional)'], item.detail);
    if (item.detailFa) detailFa = field('d-fa', ['توضیحات فارسی', 'Farsi details'], item.detailFa, { lang: 'fa' });
  }

  function save(more) {
    if (submit.disabled) return;
    const missing = [prompt, answer].find((input) => input && !input.value.trim());
    if (missing) {
      msg.replaceChildren(person ? bi('لطفاً نام را بنویسید.', 'Please enter their name.') : bi('لطفاً هر دو جا را پر کنید.', 'Please fill in both boxes.'));
      missing.focus();
      return;
    }
    const rel = RELATIONS[relation?.value];
    const data = {
      kind, photo,
      prompt: prompt?.value.trim() ?? item?.prompt ?? 'Name',
      answer: answer.value.trim(),
      detail: detail?.value.trim() ?? rel?.[1] ?? '',
    };
    const extra = {
      promptFa: promptFa?.value.trim() ?? item?.promptFa ?? (person ? 'نام' : ''),
      detailFa: detailFa?.value.trim() ?? rel?.[0] ?? '',
    };
    const result = item
      ? store.update((s) => Object.assign(s.items.find((it) => it.id === item.id), data, extra))
      : store.addItem({ ...data, extra });
    if (!result) {
      msg.replaceChildren(storageError());
      return;
    }
    if (item) location.hash = '#/things';
    else if (more) showAddForm(kind, null, true);
    else showSaved(result);
    announce(tx('ذخیره شد.', 'Saved.'));
  }

  render(screen({},
    heading(item ? ['تغییر کارت', 'Change this card'] : type.title),
    saved && bi('ذخیره شد. می‌توانید یکی دیگر اضافه کنید.', 'Saved. You can add another.', { tag: 'p' }),
    h('form', { class: 'card', onSubmit: (event) => { event.preventDefault(); save(false); } },
      fields, msg, h('div', { class: 'stack' }, submit, !item && again, linkBtn(item ? '#/things' : '#/add', ['انصراف', 'Cancel'], 'btn-quiet')),
    ),
  ));
}

function cardContent(item) {
  const photo = cardPhoto(item);
  return [
    photo ? h('img', { class: 'photo', src: photo, alt: '' }) : icon(types[item.kind]?.icon || 'note'),
    h('div', { class: 'text' },
      item.kind !== 'person' && (item.promptFa ? bi(item.promptFa, item.prompt) : h('div', { dir: 'auto' }, item.prompt)),
      h('strong', { dir: 'auto' }, item.answer),
      item.detailFa ? bi(item.detailFa, item.detail) : h('div', { dir: 'auto' }, item.detail),
    ),
  ];
}

function showSaved(item) {
  render(screen({},
    heading(['ذخیره شد.', 'Saved.']),
    h('div', { class: 'card thing' }, cardContent(item)),
    h('div', { class: 'stack' },
      linkBtn('#/things', ['دیدن کارت‌های من', 'View my cards'], 'btn-primary'),
      linkBtn('#/add', ['چیز دیگری اضافه کنم', 'Add something else']),
    ),
  ));
}

export function showThings() {
  const own = store.get().items.filter((it) => !it.deck);
  function row(item) {
    const msg = feedback();
    const actions = h('div', { class: 'row actions' });
    const edit = linkBtn('#/edit/' + item.id, ['تغییر', 'Change'], 'btn-quiet');
    const remove = button(['پاک کردن', 'Remove'], () => {
      actions.replaceChildren(confirm, cancel);
      cancel.focus();
    }, 'btn-quiet');
    const confirm = button(['بله، پاکش کن', 'Yes, remove it'], () => {
      if (!store.removeItem(item.id)) return msg.replaceChildren(storageError());
      showThings();
      announce(tx('پاک شد.', 'Removed.'));
    }, 'danger');
    const cancel = button(['انصراف', 'Cancel'], () => {
      actions.replaceChildren(edit, remove);
      remove.focus();
    });
    actions.append(edit, remove);
    return h('li', { class: 'card thing' }, cardContent(item), actions, msg);
  }

  render(screen({},
    heading(['کارت‌های من', 'My cards']),
    !own.length && bi('نام، عکس، واژه یا یادداشت خود را اینجا نگه دارید.', 'Keep a name, a photo, a word or a note here.', { tag: 'p' }),
    linkBtn('#/add', ['افزودن کارت', 'Add a card'], 'btn-primary'),
    own.length ? h('ul', { class: 'list stack' }, own.map(row)) : null,
  ));
}
