// The reader at the card table. Both card rooms redraw their whole table on
// every change, so this layer looks at the table before and after a redraw
// and plays what happened in between: a deal, a chosen card, a turned card.
// Everything here is decoration. With reduced motion only the words remain.
import { h } from './ui.js';

const LINES = {
  shuffle: ['بگذارید بُر بزنم. پرسش‌تان را در دل نگه دارید.', 'Let me shuffle. Hold your question close.'],
  choose: n => ['{n} کارت بردارید. هیچ عجله‌ای نیست.'.replace('{n}', n), 'Choose {n} cards. There is no hurry.'.replace('{n}', n)],
  chooseOne: ['یک کارت بردارید. هیچ عجله‌ای نیست.', 'Choose one card. There is no hurry.'],
  more: n => ['انتخاب خوبی بود. {n} کارت دیگر.'.replace('{n}', n), 'A good choice. {n} more.'.replace('{n}', n)],
  last: ['انتخاب خوبی بود. یک کارت دیگر.', 'A good choice. One more.'],
  ready: ['این کارت‌ها از آنِ شماست. هر وقت آماده بودید برگردانید.', 'These are yours. Turn them when you are ready.'],
  turned: (place, card) => [place + ': ' + card + '.', place + ': ' + card + '.'],
  done: ['حالا بیایید با هم بخوانیم‌شان.', 'Now let us read them together.'],
};

// The dealer, drawn: robe, two sleeves, two hands and the deck between them.
// Each arm and each half of the deck is its own group so CSS can move it.
const HAND = '<g class="dealer-hand"><rect x="-13" y="-4" width="26" height="24" rx="10" fill="#e7c4a1"/>' +
  [-10, -4, 2, 8].map((x, i) => '<rect x="' + x + '" y="' + (14 - (i === 1 || i === 2 ? 0 : 3)) + '" width="5.4" height="' + (i === 1 || i === 2 ? 15 : 12) + '" rx="2.7" fill="#e7c4a1" stroke="#b98f6b" stroke-width=".6"/>').join('') +
  '<rect x="11" y="2" width="6" height="13" rx="3" transform="rotate(-28 14 8)" fill="#e7c4a1" stroke="#b98f6b" stroke-width=".6"/></g>';
const ARM = side => '<g class="dealer-arm dealer-arm-' + side + '">' +
  '<path d="M-18,-70 C-30,-40 -24,-18 -16,-2 L16,-2 C22,-20 22,-44 14,-70 Z" fill="#6d1f2e" stroke="#3d0f19" stroke-width="1.2"/>' +
  '<path d="M-17,-8 L17,-8 L16,-1 L-16,-1 Z" fill="#d9b257" stroke="#8a5a12" stroke-width=".8"/>' + HAND + '</g>';
const HALF = side => '<g class="dealer-half dealer-half-' + side + '">' + [3, 2, 1, 0].map(i =>
  '<rect x="-17" y="' + (-24 - i * 1.6) + '" width="34" height="48" rx="4" fill="#1c2f5c" stroke="#d9b257" stroke-width="1.4"/>').join('') +
  '<circle cx="0" cy="-4.800000000000001" r="7" fill="none" stroke="#d9b257" stroke-width="1.2"/><circle cx="0" cy="-4.8" r="2.4" fill="#f1d27a"/></g>';
const FIGURE = '<svg viewBox="0 0 240 150" class="dealer-body" focusable="false">' +
  '<path d="M64,150 C62,92 84,58 120,56 C156,58 178,92 176,150 Z" fill="#571624" stroke="#3d0f19" stroke-width="1.5"/>' +
  '<path d="M104,58 L120,96 L136,58" fill="none" stroke="#d9b257" stroke-width="2"/>' +
  '<g transform="translate(120 118)" class="dealer-deck">' + HALF('l') + HALF('r') + '</g>' +
  '<g transform="translate(86 112)">' + ARM('l') + '</g><g transform="translate(154 112)">' + ARM('r') + '</g></svg>';

const center = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

export function dealer({ shell, prefix, t, num, reduceMotion, guide }) {
  const q = (name, scope = shell) => scope.querySelector('.' + prefix + '-' + name);
  const all = (name, scope = shell) => [...scope.querySelectorAll('.' + prefix + '-' + name)];
  let said = '', before = null, sparks = null;

  // What the table looks like now, measured before it is thrown away.
  function look() {
    const fan = all('fan-card').map(card => ({ rect: card.getBoundingClientRect(), picked: card.classList.contains('is-picked') }));
    return {
      shuffling: !!q('riffle-stage'),
      fan,
      slots: all('slot-card').map(card => card.classList.contains('is-turned')),
      table: !!q('stage'),
    };
  }

  function line(now) {
    const total = all('slot-col').length, chosen = now.slots.length, turned = now.slots.filter(Boolean).length;
    if (now.shuffling) return LINES.shuffle;
    if (!chosen) return total === 1 ? LINES.chooseOne : LINES.choose(num(total));
    if (chosen < total) return total - chosen === 1 ? LINES.last : LINES.more(num(total - chosen));
    if (!turned) return LINES.ready;
    if (turned === total && !(before && before.slots.filter(Boolean).length < turned)) return LINES.done;
    return null;
  }

  function say(bubble, text) {
    const changed = text !== said;
    bubble.textContent = said = text;
    if (changed && !reduceMotion) bubble.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
  }

  function burst(rect) {
    if (!sparks?.isConnected) shell.append(sparks = h('div', { class: 'dealer-sparks', 'aria-hidden': 'true' }));
    const { x, y } = center(rect);
    for (let i = 0; i < 16; i++) {
      const mote = h('i', { style: { left: x + 'px', top: y + 'px' } });
      sparks.append(mote);
      const angle = i / 16 * Math.PI * 2 + Math.random() * .5, reach = rect.width * (.55 + Math.random() * .6);
      mote.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + Math.cos(angle) * reach + 'px), calc(-50% + ' + (Math.sin(angle) * reach - 14) + 'px)) scale(1)', opacity: 0 },
      ], { duration: 780 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => mote.remove();
    }
  }

  function fly(node, from, { delay = 0, duration = 420, spin = 0 } = {}) {
    const to = node.getBoundingClientRect();
    if (!to.width) return;
    const a = center(from), b = center(to);
    node.animate([
      { transform: 'translate(' + (a.x - b.x) + 'px,' + (a.y - b.y) + 'px) rotate(' + spin + 'deg) scale(' + Math.max(.35, from.width / to.width) + ')', opacity: .2 },
      { opacity: 1, offset: .35 },
      { transform: 'none', opacity: 1 },
    ], { duration, delay, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' });
  }

  // Call just before the room redraws.
  function watch() { before = shell.isConnected ? look() : null; }

  // Call just after the room has redrawn.
  function play() {
    const stage = q('stage'), prompt = q('prompt');
    if (!stage || !prompt) { before = null; said = ''; return; }
    const face = h('img', { class: 'dealer-face', src: guide().src, alt: '' });
    const bubble = h('p', { class: 'dealer-say', 'aria-hidden': 'true' });
    const figure = h('div', { class: 'dealer-figure', 'aria-hidden': 'true' });
    figure.innerHTML = FIGURE;
    figure.append(h('span', { class: 'dealer-halo' }, face));
    const seat = h('div', { class: 'dealer-seat', 'data-room': prefix }, figure, bubble);
    prompt.before(seat);
    if (!q('motes')) stage.prepend(h('div', { class: prefix + '-motes dealer-motes', 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, i) => h('i', { style: { '--i': String(i) } }))));

    const now = look();
    const fresh = now.slots.map((isTurned, i) => isTurned && !(before?.slots[i]) ? i : -1).filter(i => i >= 0);
    let words = line(now);
    if (fresh.length && before?.table) {
      const col = all('slot-col')[fresh.at(-1)];
      const place = q('slot-label', col)?.textContent.trim(), card = q('card-cap', col)?.textContent.trim();
      if (place && card) words = LINES.turned(place, card);
    }
    say(bubble, words ? t(words) : said || t(LINES.ready));
    seat.classList.toggle('is-shuffling', now.shuffling);
    // The reader leans toward whichever card is under the finger.
    const lean = event => {
      const card = event.target.closest?.('.' + prefix + '-fan-card');
      if (!card || reduceMotion) return;
      const offset = (center(card.getBoundingClientRect()).x - center(face.getBoundingClientRect()).x) / innerWidth;
      face.style.transform = 'rotate(' + (offset * 9).toFixed(1) + 'deg) translateX(' + (offset * 6).toFixed(1) + 'px)';
    };
    q('fan')?.addEventListener('pointerover', lean);
    q('fan')?.addEventListener('pointerdown', lean);

    if (reduceMotion || !before?.table) { before = null; return; }
    const hands = figure.querySelector('.dealer-deck').getBoundingClientRect();
    if (before.shuffling && !now.shuffling) {
      // The shuffle is over: each card leaves the reader's hands in turn.
      all('fan-card').forEach((card, i) => fly(card, hands, { delay: i * 34, duration: 460, spin: (i % 2 ? 1 : -1) * 24 }));
      seat.classList.add('is-dealing');
      seat.style.setProperty('--dealt', String(all('fan-card').length));
    }
    if (now.slots.length > before.slots.length) {
      // A chosen card travels from its place in the fan to the cloth.
      const index = now.fan.findIndex((card, i) => card.picked && !before.fan[i]?.picked);
      const origin = before.fan[index]?.rect;
      const landed = all('slot-card')[now.slots.length - 1];
      if (origin?.width && landed) fly(landed, origin, { duration: 480, spin: -8 });
      seat.classList.add('is-offering');
    }
    for (const i of fresh) {
      const card = all('slot-card')[i];
      if (!card) continue;
      burst(card.getBoundingClientRect());
      card.animate([{ filter: 'brightness(1.9) saturate(1.3)' }, { filter: 'none' }], { duration: 700, easing: 'ease-out' });
      seat.classList.add('is-presenting');
    }
    before = null;
  }

  return { watch, play, stop() { sparks?.remove(); } };
}
