// Old bookmarks can still open the original games and existing saved cards.
const classic = new URLSearchParams(location.search).has('classic') || location.hash.startsWith('#/');
if (classic) {
  document.querySelector('link[rel="stylesheet"]').href = 'css/styles.css';
  import('./app.js');
} else {
  import('./book.js');
}
