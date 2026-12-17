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

const center = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

export function dealer({ shell, prefix, t, num, reduceMotion, guide }) {
  const q = (name, scope = shell) => scope.querySelector('.' + prefix + '-' + name);
  const all = (name, scope = shell) => [...scope.querySelectorAll('.' + prefix + '-' + name)];
  let said = '', typing = 0, before = null, sparks = null;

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
    clearInterval(typing);
    if (text === said || reduceMotion) { bubble.textContent = said = text; return; }
    said = text;
    const letters = [...text];
    let shown = 0;
    bubble.textContent = '';
    typing = setInterval(() => {
      shown = Math.min(letters.length, shown + 2);
      bubble.textContent = letters.slice(0, shown).join('');
      if (shown === letters.length) clearInterval(typing);
    }, 24);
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
    const seat = h('div', { class: 'dealer-seat', 'data-room': prefix }, h('span', { class: 'dealer-halo', 'aria-hidden': 'true' }, face), bubble);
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
    const hands = face.getBoundingClientRect();
    if (before.shuffling && !now.shuffling) {
      // The shuffle is over: each card leaves the reader's hands in turn.
      all('fan-card').forEach((card, i) => fly(card, hands, { delay: i * 34, duration: 460, spin: (i % 2 ? 1 : -1) * 24 }));
      seat.classList.add('is-dealing');
    }
    if (now.slots.length > before.slots.length) {
      // A chosen card travels from its place in the fan to the cloth.
      const index = now.fan.findIndex((card, i) => card.picked && !before.fan[i]?.picked);
      const origin = before.fan[index]?.rect;
      const landed = all('slot-card')[now.slots.length - 1];
      if (origin?.width && landed) fly(landed, origin, { duration: 480, spin: -8 });
      seat.classList.add('is-nodding');
    }
    for (const i of fresh) {
      const card = all('slot-card')[i];
      if (!card) continue;
      burst(card.getBoundingClientRect());
      card.animate([{ filter: 'brightness(1.9) saturate(1.3)' }, { filter: 'none' }], { duration: 700, easing: 'ease-out' });
      seat.classList.add('is-nodding');
    }
    before = null;
  }

  return { watch, play, stop() { clearInterval(typing); sparks?.remove(); } };
}
