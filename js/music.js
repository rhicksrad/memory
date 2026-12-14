import { h } from './ui.js';
import { glyph } from './tiles.js';
import { songs } from './songs.js';

const label = ['موسیقی','Music'];
const credit = (url,text) => h('a',{href:url,rel:'noreferrer noopener',target:'_blank',lang:'en',dir:'ltr'},text);

// Keep a single decoded track. A buffer avoids unreliable media-element seeking on offline iOS.
// Always load the full file so media range requests cannot bypass offline storage.
export function soundtrack({t,button,state,save}) {
  let version = 0, current, screen = false, preview = false, context, gain;
  let player, buffer, at = 0, offset = 0;
  let selected = songs[state.song] ? state.song : 0;
  let enabled = state.music !== false;
  let shuffle = !!state.shuffle, remaining = [];
  let mark;
  const active = () => enabled && !document.hidden && (screen || preview) &&
    !document.querySelector('dialog[open]:not(.music-dialog)');
  function pause() {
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
  async function update() {
    sync();
    const token = ++version;
    if (!active()) return pause();
    try {
      if (!context) {
        // Small enough to hold even the longest track in a phone's memory.
        try { context = new AudioContext({sampleRate:32000}); }
        catch { context = new AudioContext(); }
        gain = context.createGain();
        gain.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      gain.gain.value = state.volume ?? .29;
      if (current !== selected || !buffer) {
        pause();
        buffer = undefined;
        offset = 0;
        const path = 'assets/music/' + songs[selected][1] + '.mp3';
        const response = await fetch(path);
        if (!response.ok) throw Error('Music unavailable');
        const bytes = await response.arrayBuffer();
        if (token !== version || !active()) return;
        const decoded = await context.decodeAudioData(bytes);
        if (token !== version || !active()) return;
        current = selected;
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
    } catch (error) {
      if (token !== version || !active()) return;
      const hint = document.querySelector('.music-message');
      if (hint) hint.textContent = t(['برای پخش، دوباره آهنگ را بزنید.', 'Tap a track to try playing again.']);
    }
  }
  function next() {
    if (!remaining.length) remaining = songs.map((_,i)=>i).filter(i=>i!==selected);
    const index = Math.floor(Math.random()*remaining.length);
    state.song = selected = remaining.splice(index,1)[0];
    save();
    update();
  }

  function open() {
    const list = h('div',{class:'flow tunes'});
    const message = h('p',{class:'music-message', role:'status'});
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
      message.textContent = '';
      update();
    }
    const mode = button('', () => {
      state.shuffle = shuffle = !shuffle;
      choose(selected);
    },'shuffle');
    const skip = button(['بعدی','Next song'],() => {
      preview = true;
      state.music = enabled = true;
      if (shuffle) next();
      else choose((selected+1)%songs.length);
    },'skip-song');
    const now = h('bdi',{class:'track-title',lang:'en'});
    list.append(button(['بدون موسیقی','Music off'], () => choose(-1)),
      ...songs.map(([name,,mood],i) => button(h('span',{class:'setting-row'},
        h('bdi',{lang:'en'},name),h('span',{},t(mood))), () => choose(i))));
    mark = () => {
      [...list.children].forEach((b,i) => b.setAttribute('aria-pressed',String(i === (enabled ? selected+1 : 0))));
      mode.setAttribute('aria-pressed',String(shuffle));
      mode.textContent = t(shuffle ? ['پخش تصادفی ✓','Shuffle ✓'] : ['پخش تصادفی','Shuffle']);
      now.textContent = enabled ? songs[selected][0] : t(['بدون موسیقی','Music off']);
    };
    mark();
    const dialog = h('dialog',{class:'game-dialog music-dialog','aria-label':t(label),onClose:() => {
      mark = undefined;
      dialog.remove();
      preview = false;
      update();
    }},h('div',{class:'flow'},h('div',{class:'music-heading'},h('h2',{},t(label)),
        button(['انجام شد','Done'],()=>dialog.close(),'primary')),now,
      h('div',{class:'row'},mode,skip),h('label',{},t(['بلندی صدا','Music volume']),volume),message,
      list,h('small',{},credit('https://incompetech.com/music/royalty-free/','Kevin MacLeod (incompetech.com)'),
        ' · ',credit('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'),
        h('span',{},t(['صدا تنظیم و فشرده شده است.', 'Volume adjusted and audio compressed.'])))));
    document.body.append(dialog);
    dialog.showModal();
    if (screen) update();
  }
  const watch = new MutationObserver(entries => {
    if (entries.some(entry=>entry.target.matches('dialog'))) update();
  });
  watch.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  const hide = () => { version++; pause(); };
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pagehide',hide);
  return {
    control:() => button(glyph('music'),open,'music-toggle',{'aria-label':t(label),'data-enabled':String(enabled)}),
    open,
    screen(value) { screen = value; update(); },
    destroy() {
      version++;
      pause();
      buffer = undefined;
      watch.disconnect();
      context?.close().catch(() => {});
      document.removeEventListener('visibilitychange',update);
      window.removeEventListener('pagehide',hide);
    },
  };
}
