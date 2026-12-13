import * as store from './store.js';
import { h, render, applySettings, screen, linkBtn } from './ui.js';
import { bi } from './i18n.js';
import { runPairs } from './screens/pairs.js';
import { sceneBanner } from './art.js';
import { showWelcome } from './screens/welcome.js';
import { showHome } from './screens/home.js';
import { showAddChooser, showAddForm, showThings, showEdit } from './screens/things.js';
import { runPractice } from './screens/practice.js';
import { runWords } from './screens/words.js';
import { runPlaces } from './screens/places.js';
import { runSpeed } from './screens/speed.js';
import { runSession } from './screens/session.js';
import { showSettings } from './screens/settings.js';

function showDone() {
  const name = store.get().profile.name;
  render(
    screen(
      { showDone: false, bg: 'night' },
      sceneBanner('scenes/rest', name ? [`ممنون، ${name}.`, `Thank you, ${name}.`] : ['ممنون.', 'Thank you.'], ['برای امروز کافی است', 'Done for today']),
      h('div', { class: 'night-card' },
        bi('برای امروز همین بود. کارت‌های ذخیره‌شده و بازی‌های تمام‌شده را اینجا نگه می‌داریم.', 'That’s all for today. Your saved cards and completed games stay here.', { tag: 'p' }),
        bi('هر وقت دوست داشتید برگردید. هر روزی که بازی کنید حساب است، و جا انداختن یک روز اشکالی ندارد.', 'Come back whenever you like. Any day you play counts, and missing a day is fine.', { tag: 'p' }),
      ),
      h('div', { class: 'stack' }, linkBtn('#/', ['برگشت به خانه', 'Back to the start'], 'btn-primary btn-big')),
    ),
  );
}

const routes = {
  '': showHome,
  welcome: showWelcome,
  session: runSession,
  practice: () => runPractice(),
  pairs: () => runPairs(),
  words: () => runWords(),
  places: () => runPlaces(),
  speed: () => runSpeed(),
  add: (arg) => (arg ? showAddForm(arg) : showAddChooser()),
  things: showThings,
  edit: (arg) => showEdit(arg),
  settings: showSettings,
  done: showDone,
};

function route() {
  const [name = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (!store.get().profile.onboarded && name !== 'welcome' && name !== 'add') {
    if (location.hash !== '#/welcome') {
      location.hash = '#/welcome';
      return;
    }
  }
  (Object.hasOwn(routes, name) ? routes[name] : showHome)(arg);
}

applySettings();
// A skip link should move keyboard focus within the game, not change routes.
document.querySelector('.skip')?.addEventListener('click', (event) => {
  event.preventDefault();
  const content = document.getElementById('main');
  if (content) {
    content.tabIndex = -1;
    content.focus();
  }
});
window.addEventListener('hashchange', route);
route();

// Works offline once loaded, and can be added to the home screen.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js',{type:'module'}).catch(() => {});
}
