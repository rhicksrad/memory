// First run: one short question per screen, in Farsi and English. Every step
// can be skipped.
import * as store from '../store.js';
import { h, button, render, applySettings, speakButton, play, setBg, linkBtn } from '../ui.js';
import { bi, tx } from '../i18n.js';
import { GOALS, REASONS, PLAY_TIMES } from '../content.js';
import { painting, sceneBanner } from '../art.js';

export function showWelcome() {
  const draft = { ...store.get().profile };
  if (!draft.goals.length && !draft.onboarded) draft.goals = ['english', 'person'];
  let step = 0;

  const steps = [
    () => [
      sceneBanner('scenes/welcome', ['به «به خاطر بسپار» خوش آمدید', 'Welcome to Keep in Mind']),
      bi('چند بازی آرام برای تمرین به یاد آوردن آدم‌ها و چیزهایی که برایتان مهم‌اند، و یاد گرفتن کلمه‌های انگلیسی در کنار فارسی.',
        'A few calm games to practice remembering the people and things that matter to you, and to learn English words alongside Farsi.', { tag: 'p' }),
      bi('برای پاسخ دادن عجله‌ای نیست و چیزی را از دست نمی‌دهید. هر وقت خواستید، می‌توانید دست بکشید.',
        'There’s no time limit on answers and nothing to lose. You can stop whenever you like.', { tag: 'p' }),
      bi('هر چه اضافه کنید، فقط روی همین دستگاه می‌ماند.', 'Everything you add stays on this device.', { tag: 'p', cls: 'muted' }),
      speakButton('به «به خاطر بسپار» خوش آمدید. چند بازی آرام برای تمرین حافظه و یادگیری انگلیسی.', 'Welcome to Keep in Mind. A few calm games to practice remembering, and to learn English words alongside Farsi.'),
      nav(button(['شروع کنیم', 'Let’s begin'], next, 'btn-primary btn-big', { 'data-autofocus': true }),
        linkBtn('./', ['بازگشت به کتاب', 'Back to the storybook'], 'btn-quiet')),
    ],
    () => {
      const cur = store.get().settings.lang;
      const pickLang = (lang) => () => {
        store.update((s) => (s.settings.lang = lang));
        applySettings();
        play('tap');
        draw();
      };
      return [
        bi('کدام زبان اول بیاید؟', 'Which language should come first?', { tag: 'h1' }),
        bi('زبان اصلی را انتخاب کنید. برای دیدن ترجمه، دکمهٔ کوچک کنار واژه را بزنید.', 'Choose the main language. Use the small button beside a word to see its translation.', { tag: 'p' }),
        h('div', { class: 'stack language-options' },
          button(['اول فارسی', 'Farsi first'], pickLang('fa'), cur !== 'en' ? 'btn-primary btn-big' : 'btn-big', { 'aria-pressed': String(cur !== 'en') }),
          button(['اول انگلیسی', 'English first'], pickLang('en'), cur === 'en' ? 'btn-primary btn-big' : 'btn-big', { 'aria-pressed': String(cur === 'en') }),
        ),
        nav(button(['بعدی', 'Next'], next, 'btn-primary btn-big')),
      ];
    },
    () => {
      const input = h('input', { type: 'text', id: 'name', autocomplete: 'given-name', value: draft.name || '', 'data-autofocus': true, dir: 'auto' });
      return [
        bi('شما را چه صدا کنیم؟', 'What should we call you?', { tag: 'h1' }),
        h('label', { for: 'name' }, bi('نام کوچک شما', 'Your first name'), bi('می‌توانید خالی بگذارید.', 'You can leave this empty.', { cls: 'help' })),
        input,
        nav(button(['بعدی', 'Next'], () => { draft.name = input.value.trim(); next(); }, 'btn-primary btn-big')),
      ];
    },
    () => {
      const boxes = GOALS.map((g) => {
        const cb = h('input', { type: 'checkbox', value: g.id, checked: draft.goals.includes(g.id) });
        return { g, cb, el: h('label', { class: 'choice' }, cb, h('span', { class: 'goal-pic' }, painting(g.art)), bi(g.fa, g.en)) };
      });
      return [
        bi('دوست دارید چه چیزی را بهتر به خاطر بسپارید؟', 'What would you like to remember better?', { tag: 'h1' }),
        bi('یکی یا چند تا را انتخاب کنید. بعداً هم می‌شود عوضشان کرد.', 'Pick one or more. You can change this later.', { tag: 'p', cls: 'muted' }),
        h('fieldset', { class: 'plain' }, h('legend', { class: 'sr-only' }, tx('هدف‌ها', 'Goals')), boxes.map((b) => b.el)),
        nav(button(['بعدی', 'Next'], () => { draft.goals = boxes.filter((b) => b.cb.checked).map((b) => b.g.id); next(); }, 'btn-primary btn-big')),
      ];
    },
    () => {
      const radios = REASONS.map((r) => {
        const rb = h('input', { type: 'radio', name: 'reason', value: r.id, checked: draft.reason === r.id });
        return { r, rb, el: h('label', { class: 'choice' }, rb, bi(r.fa, r.en)) };
      });
      const isPreset = REASONS.some((r) => r.id === draft.reason);
      const own = h('input', { type: 'text', id: 'own-reason', dir: 'auto', value: isPreset ? '' : draft.reason || '' });
      return [
        bi('چرا می‌خواهید بازی کنید؟', 'Why do you want to play?', { tag: 'h1' }),
        bi('گاهی این را به یادتان می‌آوریم.', 'We’ll remind you of this now and then.', { tag: 'p', cls: 'muted' }),
        radios.map((x) => x.el),
        h('label', { for: 'own-reason' }, bi('یا با کلمه‌های خودتان', 'Or in your own words')),
        own,
        nav(button(['بعدی', 'Next'], () => {
          const chosen = radios.find((x) => x.rb.checked);
          draft.reason = own.value.trim() || (chosen ? chosen.r.id : '');
          next();
        }, 'btn-primary btn-big')),
      ];
    },
    () => {
      const radios = PLAY_TIMES.map((t) => {
        const rb = h('input', { type: 'radio', name: 'time', value: t.id, checked: draft.playTime === t.id });
        return { t, rb, el: h('label', { class: 'choice' }, rb, bi(t.fa, t.en)) };
      });
      return [
        bi('دوست دارید هر روز چه وقتی بازی کنید؟', 'When would you like to play each day?', { tag: 'h1' }),
        bi('یک وقت ثابت، به یاد آوردنش را آسان‌تر می‌کند. حدود ۱۰ دقیقه کافی است.', 'Picking a regular moment makes it easier to remember. About 10 minutes is plenty.', { tag: 'p', cls: 'muted' }),
        radios.map((x) => x.el),
        nav(button(['بعدی', 'Next'], () => {
          const chosen = radios.find((x) => x.rb.checked);
          draft.playTime = chosen ? chosen.t.id : '';
          next();
        }, 'btn-primary btn-big')),
      ];
    },
    () => {
      const sizes = [[['معمولی', 'Normal'], 1], [['بزرگ‌تر', 'Bigger'], 1.2], [['خیلی بزرگ', 'Biggest'], 1.4]];
      return [
        bi('این نوشته راحت خوانده می‌شود؟', 'Is this text easy to read?', { tag: 'h1' }),
        bi('اندازه‌ای را انتخاب کنید که برایتان راحت است.', 'Choose the size that feels comfortable.', { tag: 'p' }),
        h('div', { class: 'row' },
          sizes.map(([label, v]) =>
            button(label, () => {
              store.update((s) => (s.settings.textSize = v));
              applySettings();
              play('tap');
              draw();
            }, store.get().settings.textSize === v ? 'btn-primary' : '', { 'aria-pressed': String(store.get().settings.textSize === v) }),
          ),
        ),
        nav(button(['همین خوب است', 'This is good'], next, 'btn-primary btn-big')),
      ];
    },
    () => {
      const firstKind = draft.goals.find((g) => g !== 'english');
      return [
        bi(draft.name ? `همه چیز آماده است، ${draft.name}.` : 'همه چیز آماده است.', draft.name ? `All set, ${draft.name}.` : 'All set.', { tag: 'h1' }),
        bi('بازی‌ها با آدم‌ها و چیزهای زندگی خودتان بهتر کار می‌کنند. اضافه کردن هر کدام یک دقیقه طول می‌کشد.',
          'The games work best with your own people and things. Adding one takes a minute.', { tag: 'p' }),
        nav(
          firstKind ? linkBtn(`#/add/${firstKind}`, ['اولی را اضافه کنم', 'Add my first one'], 'btn-primary btn-big', { onClick: finish }) : null,
          linkBtn('#/session', firstKind ? ['حالا نه، بازی‌ها را نشانم بده', 'Not now, show me the games'] : ['بازی‌ها را نشانم بده', 'Show me the games'], firstKind ? 'btn-big' : 'btn-primary btn-big', { onClick: finish }),
        ),
      ];
    },
  ];

  function nav(...buttons) {
    const back = step > 0 ? button(['برگشت', 'Back'], () => { step -= 1; draw(); }, 'btn-quiet') : null;
    return h('div', { class: 'stack', style: { marginTop: '1.5rem' } }, ...buttons, back);
  }

  function next() {
    store.update((s) => {
      s.profile = { ...s.profile, ...draft };
    });
    step += 1;
    draw();
  }

  function finish() {
    store.update((s) => {
      s.profile = { ...s.profile, ...draft, onboarded: true };
    });
  }

  function draw() {
    setBg(step === 0 ? 'garden' : 'paper');
    render(
      h('main', { class: 'screen', id: 'main' },
        h('div', { class: 'steps', role: 'img', 'aria-label': `Step ${step + 1} of ${steps.length}` }, steps.map((_, i) => h('span', { class: i <= step ? 'on' : '' }))),
        steps[step](),
      ),
    );
  }

  draw();
}
