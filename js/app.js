import { applySettings } from './ui.js';
import { showAddChooser, showAddForm, showThings, showEdit } from './screens/things.js';
import { showSettings } from './screens/settings.js';

const routes = {
  add: (kind) => (kind ? showAddForm(kind) : showAddChooser()),
  things: showThings,
  edit: showEdit,
  settings: () => showSettings(),
};

function route() {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (Object.hasOwn(routes, name)) routes[name](arg);
  else {
    history.replaceState(null, '', '#/things');
    showThings();
  }
}

applySettings();
document.querySelector('.skip')?.addEventListener('click', (event) => {
  event.preventDefault();
  const content = document.getElementById('main');
  if (content) {
    content.tabIndex = -1;
    content.focus();
  }
});
window.addEventListener('hashchange', () => {
  // A link from ./#/things to ./ can be a same-document navigation.
  if (!location.hash && !new URLSearchParams(location.search).has('classic')) location.reload();
  else route();
});
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js', { type: 'module' }).catch(() => {});
}
