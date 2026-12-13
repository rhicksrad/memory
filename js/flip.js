// A local translation is temporary. It never changes the book language or
// activates the adjacent play, save or answer button.
export function flipButton(english, farsi, startFarsi = false, compact = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'word-flip';
  let fa = startFarsi;
  function show() {
    english.hidden = fa;
    farsi.hidden = !fa;
    button.textContent = fa ? 'EN' : compact ? 'فا' : 'فارسی';
    button.lang = fa ? 'en' : 'fa';
    button.dir = fa ? 'ltr' : 'rtl';
    const label = fa ? 'Show English' : 'Show Farsi';
    button.title = label;
    button.setAttribute('aria-label', button.textContent + ' · ' + label + ' · ' + (fa ? farsi : english).textContent);
  }
  button.onclick = () => {
    fa = !fa;
    show();
  };
  show();
  return button;
}
