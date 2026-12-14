import { currentRound, recordAssist, easierRound, advanceRound, replayRound } from './game-difficulty.js';
import { burst } from './flipbook.js';
import { observeMoves } from './movement.js';
import { bloom } from './bloom.js';
import { h } from './ui.js';
import { games, shelves } from './game-list.js';
import { endpaper, sceneProperties } from './illumination.js';
import { glyph, illustration, coverObserver } from './tiles.js';
import { bounce, slide, pour } from './leisure.js';
import { nonogram, sudoku, lanterns } from './logic.js';
import { four, reversi, boxes } from './table.js';
import { streams, maze, flood } from './garden.js';
import { stopSpeech } from './narration.js';

import * as parlor from './parlor.js';
import * as fair from './fair.js';
import * as club from './club.js';
import * as study from './study.js';

import * as cats from './cats.js';
import * as paths from './paths.js';
import * as royal from './royal.js';
import * as pier from './pier.js';

const players = { ...cats, ...paths, ...royal, ...pier, ...parlor, ...fair, ...club, ...study, bounce, slide, pour, nonogram, sudoku, lanterns, four, reversi, boxes, streams, maze, flood };

// Stable boards across reloads, language changes and replays.
function seeded(id, level) {
  let x = level;
  for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => {
    x = Math.imul(x, 1664525) + 1013904223 | 0;
    return (x >>> 0) / 4294967296;
  };
}

export function arcade({ frame, title, t, num, button, speak, shortcuts, state, save, load, store, book, audio, onLeave }) {
  const key = id => 'arcade-v1-' + book.id + '-' + id;
  const records = new Map(games.map(({id}) => [id, load(key(id), { level:1 })]));
  const write = (id, data) => { records.set(id, data); store(key(id),data); };
  const favorite = game => state.stars?.includes(game.id);
  const stage = n => t(['مرحلهٔ ', 'Level ']) + num(n);
  const panel = (...items) => h('div', {class:'flow'}, items);
  const close = ['بستن', 'Close'];
  let modal;
  function dismiss() {
    modal?.close();
    modal?.remove();
    modal = null;
    stopSpeech();
  }
  function popup(name, ...items) {
    dismiss();
    modal = h('dialog',{class:'game-dialog','aria-label':name, onCancel:dismiss},
      panel(h('h2',{},name),items));
    document.body.append(modal);
    modal.showModal();
  }
  let category = 'all', lastPlayed;
  // Keep the order separate from the boards. Finished games lose their
  // state and drop out of this shelf without losing their next level.
  const recent = Array.isArray(state.recentGames) ? state.recentGames : [];
  function resumeCard(game) {
    const { level } = records.get(game.id);
    const art = state.art && !state.contrast &&
      h('span',{class:'return-art','aria-hidden':'true'},illustration(game.id));
    return button(h('span',{class:'return-line'},
      h('span',{class:'return-play'},glyph('play')),
      h('span',{class:'return-copy'},
        h('span',{},t(['ادامهٔ بازی', 'Resume']) + ' · ' + stage(level)),
        h('strong',{},t(game.title))),
      art), () => play(game), 'game-return');
  }
  function home() {
    const list = [...games].sort((a,b) => Number(!!favorite(b)) - Number(!!favorite(a)));
    const rank = id => recent.includes(id) ? recent.indexOf(id) : games.length;
    const active = list.filter(game => records.get(game.id).state)
      .sort((a,b) => rank(a.id) - rank(b.id));
    const resume = active.length > 0 && resumeCard(active[0]);
    const gallery = h('div',{class:'mosaic'});
    const observer = coverObserver();
    function cover(game, index) {
      const progress = records.get(game.id);
      const tile = button(h('span', {class:'tile-content'},
        illustration(game.id, index < 6 ? null : observer),
        h('span',{class:'tile-label'}, t(game.title)),
        favorite(game) && h('span',{class:'starred'},glyph('star')),
        progress.state && h('span',{class:'resume'},glyph('play')),
        progress.state && h('span',{class:'sr-only'},t(['ادامهٔ ', 'Resume ']) + stage(progress.level))),
      () => { lastPlayed = game.id; play(game); }, 'tile', {'data-game':game.id});
      return tile;
    }
    const options = [{id:'all',name:['همه','All games']}];
    if (active.length) options.push({id:'active',name:['نیمه‌تمام','In progress']});
    else if (category === 'active') category = 'all';
    if (list.some(favorite)) options.push({id:'stars',name:['برگزیده‌ها','Favorites']});
    else if (category === 'stars') category = 'all';
    const select = h('select',{class:'shelves','aria-label':t(['گروه بازی‌ها','Game category']),
      onChange:()=>{category=select.value; showShelf(); scrollTo(0,0);}},
      [...options,...shelves].map(({id,name})=>h('option',{value:id,selected:category===id},t(name))));
    function showShelf() {
      const shelf = shelves.find(s=>s.id === category);
      if (resume) resume.hidden = category !== 'all';
      const visible = category === 'active' ? active : category === 'stars' ? list.filter(favorite) :
        shelf ? list.filter(game=>shelf.items.includes(game.id)) : list;
      observer?.disconnect();
      gallery.replaceChildren(...visible.map(cover));
    }
    showShelf();
    frame(title,home,[
      shortcuts(),
      resume,
      h('section',{class:'games'},h('div',{class:'shelf-head'},
        h('h2',{},t(['یک بازی انتخاب کنید','Choose a game'])),select), gallery),
    ],'welcome');
    onLeave(() => observer?.disconnect());
    if (lastPlayed) {
      const tile = gallery.querySelector('[data-game="'+lastPlayed+'"]');
      if (tile && tile.getBoundingClientRect().bottom > innerHeight) tile.scrollIntoView({block:'center'});
      lastPlayed = null;
    }
  }
  function play(game) {
    const {id} = game;
    if (recent[0] !== id) {
      const previous = recent.indexOf(id);
      if (previous !== -1) recent.splice(previous,1);
      recent.unshift(id);
      state.recentGames = recent;
      save();
    }
    const sound = cue => { if (state.effects) audio.play(id,cue); };
    const progress = records.get(id);
    const {level} = progress;
    let round = currentRound(progress);
    const root = h('div',{class:'game-area'});
    const redraw = () => play(game);
    const favoriteButton = button('', () => {
      const stars = new Set(state.stars);
      if (stars.has(id)) stars.delete(id);
      else stars.add(id);
      state.stars = [...stars];
      save();
      sound('star');
      if (favorite(game)) {
        const rect = favoriteButton.getBoundingClientRect();
        burst(root,rect.x+rect.width/2,rect.y+rect.height/2,'spark');
      }
      updateStar();
    }, 'favorite');
    function updateStar() {
      favoriteButton.replaceChildren(glyph('star'));
      favoriteButton.setAttribute('aria-pressed', String(!!favorite(game)));
      favoriteButton.setAttribute('aria-label',t(favorite(game) ?
        ['حذف از برگزیده‌ها','Remove from favorites'] : ['افزودن به برگزیده‌ها','Add to favorites']));
    }
    updateStar();
    function start(n, adapt) {
      write(id,adapt ? {level:n,adapt} : {level:n});
      redraw();
    }
    function restart(n) {
      if (n!==level) return start(n);
      // A confirmed restart of an unfinished board counts as one attempt.
      const attempt = records.get(id).state ? recordAssist(round,'retry') : round;
      start(n,easierRound(attempt) || attempt);
    }
    function choose(n) {
      if (records.get(id).state) {
        popup(t(['بازی کنونی از نو شروع شود؟','Replace this saved game?']),
          button(stage(n), () => restart(n), 'primary'),button(['ادامهٔ بازی','Keep playing'],dismiss));
      } else restart(n);
    }
    function levels() {
      popup(t(['انتخاب مرحله','Choose a level']),
        h('p',{},stage(level)),
        h('div',{class:'level-picker'},[1,5,12,25].map(n => button(num(n), () => choose(n)))),
        button(['مرحلهٔ بعد','Next level'], () => choose(level + 1)),
        button(close,dismiss));
    }
    const help = ['راهنما','How to play'];
    const toolbar = h('nav',{class:'game-tools','aria-label': t(['گزینه‌ها','Game options'])},
      button(h('span',{class:'with-icon'},stage(level),glyph('down')),levels,'level'),
      button(help, () => popup(t(game.title), h('p',{},t(game.help)),
        button(h('span',{class:'with-icon'},glyph('sound'), t(['شنیدن انگلیسی','Listen in English'])), () => speak(game.help[1]), 'listen'),
        button(close,dismiss,'primary')),'help'),
      button(glyph('again'),() => choose(level),'restart',{'aria-label':t(['از نو','Restart'])}),favoriteButton);
    frame(game.title,redraw,[toolbar,root],'playing');
    document.body.style.setProperty('--game-paper',endpaper(games.indexOf(game)));
    if (state.effects) audio.unlock();
    let finished = false, timeout;
    root.addEventListener('click', e => {
      const target = e.target.closest('.logic-cell');
      if (!target || target.disabled) return;
      const rect = target.getBoundingClientRect();
      const x = rect.x + rect.width/2, y = rect.y + rect.height/2;
      if (id === 'nonogram' || id === 'lanterns') {
        requestAnimationFrame(() => {
          if ((target.dataset.color === 'ink' || target.getAttribute('aria-pressed') === 'true') && root.isConnected) burst(root,x,y,'spark');
        });
      }
    }, true);
    const cleanup = players[id]({
      root,t,num,stage:level,level:round.challenge,adaptive:!round.legacy,
      rng:seeded(id,level),state:progress.state || null,sound,
      assist(kind) {
        if (finished || !root.isConnected) return;
        const updated = recordAssist(round,kind);
        if (updated===round) return;
        round = updated;
        write(id,{...records.get(id),adapt:round});
      },
      // Only an explicit request for a new board can change a game in progress.
      ease() {
        const easier = easierRound(round);
        if (!easier || finished || !root.isConnected) return false;
        start(level,easier);
        return true;
      },
      burst:(x,y,type)=>burst(root,x,y,type),
      save(data) {
        if (!finished && root.isConnected) write(id,{level,state:data,adapt:round});
      },
      win() {
        if (finished || !root.isConnected) return;
        finished = true;
        sound('win');
        celebrate(root);
        const rect = root.getBoundingClientRect();
        burst(root,rect.x + rect.width/2,rect.y + rect.height/2,id === 'nonogram' ? 'paper' : 'star');
        root.inert = true;
        toolbar.inert = true;
        write(id,{level:level+1,adapt:advanceRound(round)});
        timeout = setTimeout(() => {
          if (!root.isConnected) return;
          const painting = h('div',{class:'miniature','aria-hidden':'true'});
          const index = (games.indexOf(game)*17 + level - 1) % 120;
          for (const [k,v] of Object.entries(sceneProperties(index,new URL('../assets/art/ketab/',import.meta.url).href))) painting.style.setProperty(k,v);
          popup(t(['آفرین!', 'Well done!']),
            state.art && !state.contrast && painting,h('p',{},t(game.title) + ' · ' + stage(level) + ' ✓'),
            button(['مرحلهٔ بعد','Next level'],redraw,'primary'),
            button(['دوباره بازی کنید','Play again'], () => start(level,replayRound(round))),
            button(['همهٔ بازی‌ها','All games'],home));
          bloom(painting);
          modal.oncancel = () => home();
        },850);
      },
    });
    const stopMovement = observeMoves(root,id);
    onLeave(() => { clearTimeout(timeout); dismiss(); stopMovement(); cleanup?.(); audio.stop(); });
  }
  return home;
}

// A short burst of paper shapes from the sides of the board, with gravity.
function celebrate(root) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const area = root.getBoundingClientRect();
  const reduce = Math.min(area.width/380,1.3);
  const confetti = h('div',{class:'celebration','aria-hidden':'true'});
  root.append(confetti);
  for (let i=0;i<32;i++) {
    const fromLeft = i%2===0;
    const piece = h('i',{style:{
      backgroundColor:['#ed6350','#138a7c','#fec038','#8776d9','#5fa9db'][i%5],
      borderRadius:i%3 ? '2px' : '50%', left:fromLeft?'8%':'92%',
    }});
    confetti.append(piece);
    const vx=(fromLeft ? 1:-1)*(55+Math.random()*255)*reduce;
    const vy=-(230+Math.random()*340)*reduce;
    const spin=200+Math.random()*520;
    piece.animate(Array.from({length:13},(_,j)=>{
      const t=j/12;
      return {opacity:Math.min(1,(1-t)*4),transform:'translate('+vx*t+'px,'+(vy*t+390*reduce*t*t)+'px) rotate('+(spin*t)+'deg)'};
    }),{duration:765,delay:i*2,fill:'both'});
  }
}
