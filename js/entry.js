// Keep saved cards and backups available. Retired game bookmarks open the new library.
if (new URLSearchParams(location.search).has('classic') || /^#\/(things|add|edit|settings)(\/|$)/.test(location.hash)) {
  document.querySelector('link[rel="stylesheet"]').href = 'css/styles.css';
  import('./app.js');
} else {
  import('./book.js');
}
