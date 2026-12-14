import { h } from './ui.js';
import { glyph } from './tiles.js';
import { songs } from './songs.js';
import { licenses } from './travels.js';

const label = ['موسیقی','Music'];
const credit = (url,text) => h('a',{href:url,rel:'noreferrer noopener',target:'_blank',lang:'en',dir:'ltr'},text);
const optional = i => songs[i][1].startsWith('travels/');
const files = songs.map(([,file]) => 'assets/music/' + file + '.mp3');
const all = songs.map((_,i)=>i);
const starters = all.filter(i=>songs[i][1].startsWith('calm/'));
const first = starters.find(i=>songs[i][3].region==='ionia');
const mix = [first,...starters.filter(i=>i!==first),...all.filter(optional)];
const collections = new Map([
  ['calm', {label:['آهنگ‌های آرام','Calm mix'],items:mix}],
  ['all', {label:['همهٔ آهنگ‌ها','All music'],items:all}],
  ['original', {label:['آهنگ‌های قبلی','Originals'],items:all.filter(i=>!songs[i][3])}],
  ...starters.map(i=>{
    const region = songs[i][3].region;
    return [region,{label:songs[i][2],items:mix.filter(n=>songs[n][3].region===region)}];
  }),
]);

// Optional recordings have content-addressed names and survive shell updates.
// Keep at most twelve extra recordings, even after a long shuffle session.
const cacheName = 'travel-music-v1-' + new URL('.',import.meta.url).pathname;
async function remember(cache,file,bytes) {
  await cache.put(file,new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}}));
  const keys = await cache.keys();
  await Promise.all(keys.slice(0,-12).map(key=>cache.delete(key)));
}
// Browsers cannot cancel a decode once it has started. Serialize decodes
// so tapping Next several times never expands multiple long MP3s at once.
let decoding = Promise.resolve();
function decode(context,bytes,signal) {
  const job = decoding.then(()=>signal.aborted ? undefined : context.decodeAudioData(bytes));
  decoding = job.then(()=>{},()=>{});
  return job;
}
async function savedSongs() {
  try {
    const cache = await caches.open(cacheName);
    return new Set((await cache.keys()).map(key=>key.url));
  } catch { return new Set(); }
}
async function load(context,index,signal) {
  const file = files[index];
  let cache, stored;
  if (optional(index)) {
    try {
      cache = await caches.open(cacheName);
      stored = await cache.match(file);
    } catch { /* Storage is optional. */ }
  }
  const response = stored || await fetch(file,{signal});
  if (response.status!==200) throw Error('Music unavailable');
  const bytes = await response.arrayBuffer();
  if (signal.aborted) return;
  const save = cache && !stored;
  try {
    const decoded = await decode(context,save ? bytes.slice(0) : bytes,signal);
    if (save && !signal.aborted) remember(cache,file,bytes).catch(()=>{});
    return decoded;
  } catch (err) {
    if (stored) cache.delete(file).catch(()=>{});
    throw err;
  }
}

// Hold one decoded track. A buffer avoids unreliable offline seeking on iOS.
export function soundtrack({t,button,state,save}) {
  let current, screen = false, preview = false, context, gain, pending, mark;
  let player, buffer, releaseTimer, suspendTimer, at = 0, offset = 0;
  let revision = 0, reconnectAt = 0;
  let selected = songs[state.song] ? state.song : first;
  let group = collections.get(state.collection)?.items.includes(selected) ? state.collection :
    (songs[selected][3] ? 'calm' : 'original');
  let enabled = state.music !== false;
  let shuffle = state.shuffle !== false, remaining = [], message = '';
  const items = () => collections.get(group).items;
  const active = () => enabled && !document.hidden && (screen || preview) &&
    !document.querySelector('dialog[open]:not(.music-dialog)');
  function pause() {
    pending?.abort();
    pending = undefined;
    if (!player) return;
    offset = (offset + context.currentTime - at) % buffer.duration;
    player.onended = null;
    player.stop();
    player.disconnect();
    player = null;
  }
  function sync() {
    mark?.();
    document.querySelectorAll('.music-toggle').forEach(node => {
      node.dataset.enabled = String(enabled);
      node.setAttribute('aria-label',t(label) + ' · ' + t(enabled ? ['روشن','On'] : ['خاموش','Off']));
    });
  }
  function idle() {
    revision++;
    pause();
    clearTimeout(releaseTimer);
    // Retain the playhead, but give back decoded audio after leaving a
    // game. A single eight-minute stereo buffer can occupy over 110 MiB.
    if (!enabled) buffer = undefined;
    else if (buffer) releaseTimer = setTimeout(()=>{ buffer=undefined; },30000);
    // Let the audio thread process stop() and release its source first.
    clearTimeout(suspendTimer);
    if (context?.state==='running') suspendTimer=setTimeout(()=>{
      context.suspend().catch(()=>{});
    },300);
  }
  async function update() {
    revision++;
    sync();
    if (!active()) return idle();
    clearTimeout(releaseTimer);
    clearTimeout(suspendTimer);
    if (pending && current === selected) return;
    let controller;
    try {
      if (!context) {
        try { context = new AudioContext({sampleRate:32000}); }
        catch { context = new AudioContext(); }
        gain = context.createGain();
        gain.connect(context.destination);
      }
      // A pending suspend can still report "running" during a fast return.
      context.resume().catch(() => {});
      gain.gain.value = state.volume ?? .29;
      if (current !== selected || !buffer) {
        pause();
        buffer = undefined;
        if (current!==selected) offset = 0;
        current = selected;
        controller = pending = new AbortController();
        const timeout = setTimeout(()=>controller.abort(),15000);
        let decoded;
        try { decoded = await load(context,selected,controller.signal); }
        finally { clearTimeout(timeout); }
        if (pending !== controller || !active()) return;
        if (!decoded) throw Error('Music unavailable');
        pending = undefined;
        buffer = decoded;
      }
      if (player) {
        player.loop = !shuffle;
        return;
      }
      player = context.createBufferSource();
      player.buffer = buffer;
      player.loop = !shuffle;
      player.connect(gain);
      player.onended = () => {
        player = null;
        offset = 0;
        if (enabled && shuffle) next();
      };
      at = context.currentTime;
      player.start(at,offset);
    } catch {
      if (pending !== controller || !active()) return;
      pending = undefined;
      if (optional(selected)) {
        // No modal or interruption to the game when a connection disappears.
        // Every collection includes at least one installed track.
        reconnectAt = Date.now() + 60000;
        selected = items().find(i=>!optional(i));
        message = t(['این آهنگ به اینترنت نیاز دارد. یک آهنگ ذخیره‌شده پخش می‌شود.',
          'That song needs a connection. Playing a saved song.']);
        return update();
      }
      message = t(['برای پخش، دوباره آهنگ را بزنید.', 'Tap a track to try playing again.']);
      sync();
    }
  }
  async function next() {
    const token = ++revision;
    let pool = items();
    if ((!navigator.onLine || Date.now()<reconnectAt) && pool.some(optional)) {
      const saved = await savedSongs();
      if (token!==revision || !active()) return;
      pool = pool.filter(i=>!optional(i) || saved.has(new URL(files[i],document.baseURI).href));
    }
    let index;
    if (shuffle && pool.length > 1) {
      remaining = remaining.filter(i=>pool.includes(i) && i!==selected);
      if (!remaining.length) remaining = pool.filter(i=>i!==selected);
      index = remaining.splice(Math.floor(Math.random()*remaining.length),1)[0];
    } else index = pool[(pool.indexOf(selected)+1)%pool.length];
    message = '';
    state.song = selected = index;
    save();
    update();
  }

  function open() {
    const list = h('div',{class:'flow tunes'});
    const hint = h('p',{class:'music-message', role:'status'});
    const volume = h('input',{type:'range',min:5,max:75,step:1,value:Math.round(100*(state.volume ?? .29)),
      onInput:() => {
        state.volume = Number(volume.value) / 100;
        if (gain) gain.gain.setTargetAtTime(state.volume,context.currentTime,.04);
        save();
      }});
    function choose(i) {
      state.music = enabled = i >= 0;
      if (enabled) state.song = selected = i;
      remaining = [];
      save();
      preview = true;
      message = '';
      update();
    }
    const power = button('',()=>choose(enabled ? -1 : selected),'music-power');
    const mode = button('', () => {
      state.shuffle = shuffle = !shuffle;
      remaining = [];
      save();
      update();
    },'shuffle');
    const skip = button(['بعدی','Next song'],() => {
      preview = true;
      state.music = enabled = true;
      next();
    },'skip-song');
    const now = h('bdi',{class:'track-title',lang:'en'});
    const source = h('small',{class:'track-credit'});
    const select = h('select',{class:'music-collection','aria-label':t(['مجموعهٔ موسیقی','Music collection']),
      onChange:()=>{
        state.collection = group = select.value;
        remaining = [];
        if (!items().includes(selected)) state.song = selected = items()[0];
        save();
        showList();
        preview = enabled;
        message = '';
        update();
      }}, [...collections].map(([value,{label,items}])=>h('option',{value,selected:value===group},
        t(label)+' · '+items.length.toLocaleString(t(['fa','en'])))));
    function showList() {
      list.replaceChildren(...items().map(i=>{
        const [name,,mood] = songs[i];
        return button(h('span',{class:'setting-row'},h('bdi',{lang:'en'},name),h('span',{},t(mood))),
          ()=>choose(i),'',{'data-track':i});
      }));
      list.scrollTop = 0;
    }
    showList();
    mark = () => {
      for (const b of list.children) b.setAttribute('aria-pressed',String(enabled && +b.dataset.track===selected));
      mode.setAttribute('aria-pressed',String(shuffle));
      mode.textContent = t(shuffle ? ['پخش تصادفی ✓','Shuffle ✓'] : ['پخش تصادفی','Shuffle']);
      power.textContent = t(enabled ? ['قطع موسیقی','Music off'] : ['پخش موسیقی','Music on']);
      const [title,,,info] = songs[selected];
      now.textContent = title;
      hint.textContent = message;
      source.replaceChildren(
        credit(info?.page || 'https://incompetech.com/music/royalty-free/',
          info?.credit || title+' · Kevin MacLeod (incompetech.com)'),
        ' · ',credit(licenses[info?.license || 'CC BY 4.0'],info?.license || 'CC BY 4.0'),
        h('span',{},t(info ? ['آهنگ برش خورده، محو، تنظیم و فشرده شده است.',
          'Edited, faded, volume adjusted and compressed.'] :
          ['صدا تنظیم و فشرده شده است.', 'Volume adjusted and audio compressed.'])));
    };
    mark();
    const dialog = h('dialog',{class:'game-dialog music-dialog','aria-label':t(label),onClose:() => {
      mark = undefined;
      dialog.remove();
      preview = false;
      update();
    }},h('div',{class:'flow'},h('div',{class:'music-heading'},h('h2',{},t(label)),
        button(['انجام شد','Done'],()=>dialog.close(),'primary')),
      h('div',{class:'music-heading'},now,power),
      h('div',{class:'row'},mode,skip),h('label',{},t(['بلندی صدا','Music volume']),volume),
      select,hint,list,h('details',{},h('summary',{},t(['دربارهٔ آهنگ','Song credits'])),source)));
    document.body.append(dialog);
    dialog.showModal();
  }
  const watch = new MutationObserver(entries => {
    if (entries.some(entry=>entry.target.matches('dialog:not(.music-dialog)'))) update();
  });
  watch.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  const online = () => { reconnectAt = 0; remaining = []; };
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pagehide',idle);
  window.addEventListener('pageshow',update);
  window.addEventListener('online',online);
  return {
    control:() => button(glyph('music'),open,'music-toggle',{'aria-label':t(label),'data-enabled':String(enabled)}),
    open,
    screen(value) { screen = value; update(); },
    destroy() {
      revision++;
      clearTimeout(releaseTimer);
      clearTimeout(suspendTimer);
      pause();
      buffer = undefined;
      watch.disconnect();
      context?.close().catch(() => {});
      document.removeEventListener('visibilitychange',update);
      window.removeEventListener('pagehide',idle);
      window.removeEventListener('pageshow',update);
      window.removeEventListener('online',online);
    },
  };
}
