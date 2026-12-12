import * as store from './store.js';
import { h, render, applySettings, screen } from './ui.js';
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
      { showDone: false },
      sceneBanner('scenes/rest', name ? `Thank you, ${name}.` : 'Thank you.', 'Done for today'),
      h('p', {}, 'That’s all for today. Everything is saved.'),
      h('p', {}, 'Come back whenever you like. Any day you play counts, and missing a day is fine.'),
      h('div', { class: 'stack' }, h('a', { class: 'btn btn-primary btn-big', href: '#/' }, 'Back to the start')),
    ),
  );
}

const routes = {
  '': showHome,
  welcome: showWelcome,
  session: runSession,
  practice: () => runPractice(),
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
  (routes[name] || showHome)(arg);
}

applySettings();
window.addEventListener('hashchange', route);
route();

// Works offline once loaded, and can be added to the home screen.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
