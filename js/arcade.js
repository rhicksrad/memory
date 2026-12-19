import { currentRound, recordAssist, easierRound, advanceRound, replayRound } from './game-difficulty.js';
import { burst } from './flipbook.js';
import { observeMoves } from './movement.js';
import { bloom } from './bloom.js';
import { h } from './ui.js';
import { games, shelves, searchGames, newGames, rooms } from './game-list.js';
import { endpaper, sceneProperties, tableScene } from './illumination.js';
import { glyph, illustration, coverObserver } from './tiles.js';
import { shiraz } from './shiraz.js';
import { hafez } from './hafez.js';
import { avalon } from './avalon.js';
import { khayyam } from './khayyam.js';
import { rumi } from './rumi.js';
import { tarot } from './tarot.js';
import { iching } from './iching.js';
import { tahdig, mahjong, carpet, proverbs, teatable } from './hearth.js';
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

const players = { ...cats, ...paths, ...royal, ...pier, ...parlor, ...fair, ...club, ...study, bounce, slide, pour, shiraz, hafez, avalon, khayyam, rumi, tarot, iching, tahdig, mahjong, carpet, proverbs, teatable, nonogram, sudoku, lanterns, four, reversi, boxes, streams, maze, flood };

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
  const SEEN_NEW_KEY = 'keep-in-mind-seen-new-v1';
  const storedSeen = load(SEEN_NEW_KEY, []);
  const seenNew = new Set(Array.isArray(storedSeen) ? storedSeen : []);
  const isNew = game => newGames.has(game.id) && !seenNew.has(game.id);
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
  let category = 'all', query = '', lastPlayed;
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
  function home(initialCategory) {
    if (typeof initialCategory === 'string') {
      category = initialCategory;
      query = '';
    }
    const list = [...games].sort((a,b) => Number(!!favorite(b)) - Number(!!favorite(a)));
    const rank = id => recent.includes(id) ? recent.indexOf(id) : games.length;
    const active = list.filter(game => records.get(game.id).state)
      .sort((a,b) => rank(a.id) - rank(b.id));
    const resume = active.length > 0 && resumeCard(active[0]);
    const gallery = h('div',{class:'mosaic'});
    const observer = coverObserver();
    const tiles = new Map();
    function cover(game, index) {
      const cached = tiles.get(game.id);
      if (cached) {
        // A search can bring a previously offscreen painting to the first row.
        const picture = cached.querySelector('.picture');
        if (index < 6 && !picture.style.backgroundImage) {
          observer?.unobserve(picture);
          picture.replaceWith(illustration(game.id));
        }
        return cached;
      }
      const progress = records.get(game.id);
      const tile = button(h('span', {class:'tile-content'},
        illustration(game.id, index < 6 ? null : observer),
        h('span',{class:'tile-label'}, t(game.title)),
        isNew(game) && h('span',{class:'tile-new'}, t(['تازه', 'New'])),
        favorite(game) && h('span',{class:'starred'},glyph('star')),
        progress.state && h('span',{class:'resume'},glyph('play')),
        progress.state && h('span',{class:'sr-only'},t(['ادامهٔ ', 'Resume ']) + stage(progress.level))),
      () => { lastPlayed = game.id; play(game); }, 'tile', {'data-game':game.id});
      tiles.set(game.id, tile);
      return tile;
    }
    const options = [{id:'all',name:['همه','All games']}];
    if (list.some(isNew)) options.push({id:'new',name:['بازی‌های تازه','New games']});
    else if (category === 'new') category = 'all';
    if (active.length) options.push({id:'active',name:['نیمه‌تمام','In progress']});
    else if (category === 'active') category = 'all';
    if (list.some(favorite)) options.push({id:'stars',name:['برگزیده‌ها','Favorites']});
    else if (category === 'stars') category = 'all';
    const select = h('select',{class:'shelves','aria-label':t(['گروه بازی‌ها','Game category']),
      onChange:()=>{category=select.value; showShelf(); scrollTo(0,0);}},
      [...options,...shelves].map(({id,name})=>h('option',{value:id,selected:category===id},t(name))));
    const label = t(['جست‌وجوی بازی‌ها','Search games']);
    const input = h('input',{type:'search',class:'game-search-input',value:query,dir:'auto',
      'aria-label':label,placeholder:label,enterkeyhint:'search',autocomplete:'off',
      spellcheck:'false',autocapitalize:'none',
      onInput:() => {
        query = input.value;
        showShelf();
        // The bar sticks while scrolling. Bring the first results back into view.
        if (gallery.getBoundingClientRect().top < input.getBoundingClientRect().bottom)
          search.closest('.games').scrollIntoView({block:'start'});
      },
      onKeydown:event => {
        if (event.isComposing) return;
        if (event.key === 'Escape' && query) {
          event.preventDefault();
          clearSearch();
        } else if (event.key === 'Enter') {
          event.preventDefault();
          const tiles = gallery.querySelectorAll('.tile');
          if (tiles.length === 1) tiles[0].click();
          else (tiles[0] || reset).focus();
        }
      }});
    const clear = button(glyph('clear'),clearSearch,'game-search-clear',{
      'aria-label':t(['پاک کردن جست‌وجو','Clear search'])});
    const search = h('div',{class:'game-search',role:'search'},glyph('search'),input,clear);
    const count = h('p',{class:'game-search-count',role:'status','aria-atomic':'true'});
    const reset = button(['همهٔ بازی‌ها را نشان بده','Show all games'],() => {
      category = select.value = 'all';
      clearSearch();
    },'game-search-reset');
    function clearSearch() {
      query = input.value = '';
      showShelf();
      input.focus();
    }
    function showShelf() {
      const shelf = shelves.find(s=>s.id === category);
      const searching = !!query.trim();
      clear.hidden = !query;
      if (resume) resume.hidden = category !== 'all' || searching;
      const candidates = category === 'new' ? list.filter(isNew) : category === 'active' ? active : category === 'stars' ? list.filter(favorite) :
        shelf ? list.filter(game=>shelf.items.includes(game.id)) : list;
      const visible = searchGames(candidates, query);
      const n = visible.length;
      reset.hidden = n > 0;
      count.textContent = !searching ? '' : n ? num(n) + t([' بازی', n === 1 ? ' game' : ' games']) :
        t(['بازی‌ای پیدا نشد','No games found']);
      gallery.classList.toggle('is-filtered',searching);
      // The whole library is shown by kind, favorites first, so 92 tiles read
      // as a few short shelves. A search or a chosen shelf is one plain list.
      if (category === 'all' && !searching) {
        const groups = [
          {name:['برگزیده‌ها','Favorites'],items:visible.filter(favorite)},
          ...shelves.map(({name,items}) => ({name,items:visible.filter(game => !favorite(game) && items.includes(game.id))})),
        ].filter(group => group.items.length);
        let index = 0;
        gallery.replaceChildren(...groups.flatMap(group => [
          h('h3',{class:'mosaic-title'},t(group.name),h('span',{'aria-hidden':'true'},num(group.items.length))),
          ...group.items.map(game => cover(game,index++)),
        ]));
      } else gallery.replaceChildren(...visible.map(cover));
    }
    showShelf();
    frame(title,home,[
      shortcuts(),
      resume,
      h('section',{class:'games'},h('div',{class:'shelf-head'},
        h('h2',{},t(['یک بازی انتخاب کنید','Choose a game'])),search,select), count,reset,gallery),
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
    if (isNew(game)) {
      seenNew.add(id);
      store(SEEN_NEW_KEY, [...seenNew]);
    }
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
    const recordKey = 'arcade-wins-v1-' + book.id + '-' + id;
    const record = load(recordKey,{wins:0,highest:0});
    const guests = book.gameGuests;
    const illustrated = state.art && !state.contrast;
    const gameArt = () => illustrated && illustration(id);
    const stat=(name,n)=>h('span',{},t(name),h('strong',{},num(n)));
    const summary=(result={})=>h('div',{class:'game-summary'},
      result.score!=null ? stat(['امتیاز','Score'],result.score) : stat(['بردها','Wins'],record.wins),
      result.moves!=null ? stat(['حرکت','Moves'],result.moves) : stat(['بالاترین مرحلهٔ برده','Highest win'],record.highest),
      record.score!=null && stat(['بهترین','Best'],record.score),
      // Wins in a row, as the best solitaire and puzzle apps keep. It only
      // appears once there is a run to be proud of, and is never a countdown.
      record.run>1 && stat(['برد پیاپی','In a row'],record.run),
      record.bestRun>2 && record.bestRun>record.run && stat(['بهترین پیاپی','Longest run'],record.bestRun));
    const tea=guests?.postcard || 'assets/art/parlor/tea.webp';
    const postcard=()=>h('div',{class:'keepsake'},
      h('img',{src:tea,alt:t(['دو گربه کنار یک استکان چای','Two cats beside a glass of tea'])}),
      guests && h('p',{},t(guests.note)),guests && h('b',{},t(guests.signature)));
    function openCard(){
      popup(t(['وقت چای','Tea for two']),postcard(),button(close,dismiss,'primary'));
    }
    const deckNames=[['بلبل‌ها','Birds'],['باغ','Garden'],['کنار پنجره','Cats']];
    function album() {
      const {title,pages}=guests.album;
      const picture=h('img');
      const caption=h('p',{'aria-live':'polite'});
      const index=pages.map(({src,caption},i)=>button(h('img',{src,alt:''}),()=>turn(i),'album-page',
        {'aria-label':t(caption)}));
      function turn(i){
        const page=pages[i];
        picture.alt=t(page.alt);
        picture.src=page.src;
        caption.textContent=t(page.caption);
        index.forEach((node,j)=>node.setAttribute('aria-pressed',String(i===j)));
      }
      turn(0);
      popup(t(title),h('div',{class:'keepsake album-art'},picture,caption),
        h('div',{class:'album-index'},index),button(close,dismiss,'primary'));
    }
    const personalize=node=>{
      if (guests?.cardBack) node.style.setProperty('--custom-back','url("'+guests.cardBack+'")');
      return node;
    };
    function decks() {
      popup(t(['پشت ورق‌ها','Card backs']),
        personalize(h('div',{class:'back-samples'},deckNames.map((pair,i)=>button(
          h('span',{},h('span',{class:'deck-swatch','aria-hidden':'true'}),t(pair)),
          ()=>{ state.cardBack=i;root.dataset.deck=i;save();dismiss(); },
          'back-choice',{'data-deck':i,'aria-pressed':String(i===(state.cardBack||0))})))),
        illustrated && guests && button(h('span',{class:'letter-line'},
          h('img',{src:tea,alt:''}),t(['یک یادداشت برای شما','A note for you'])),openCard,'letter-button'),
        illustrated && guests?.album && button(h('span',{class:'letter-line'},
          h('img',{src:guests.album.pages[0].src,alt:''}),t(guests.album.title)),album,'letter-button album-link'),
        button(close,dismiss,'primary'));
    }
    let round = currentRound(progress);
    const root = h('div',{class:'game-area'});
    root.dataset.deck=state.cardBack||0;
    if (['solitaire','freecell','spider','pyramid','pairs','hearts','spades','colors'].includes(id)) personalize(root);
    if (guests?.portraits && (id==='hearts'||id==='spades')) {
      root.classList.add('family-table');
      root.style.setProperty('--seat-art','url("'+guests.portraits+'")');
    }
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
      const unfinished = records.get(id).state;
      if (unfinished && record.run) { record.run = 0; store(recordKey,record); }
      const attempt = unfinished ? recordAssist(round,'retry') : round;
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
        gameArt(),h('p',{},t(game.title)+' · '+stage(level)),
        record.wins>0 && summary(),
        h('div',{class:'level-picker'},[1,5,12,25].map(n => button(num(n), () => choose(n)))),
        button(['مرحلهٔ بعد','Next level'], () => choose(level + 1)),
        ['solitaire','pairs','hearts','spades','colors'].includes(id) && button(['پشت ورق‌ها','Card backs'],decks),
        button(close,dismiss));
    }
    const help = ['راهنما','How to play'];
    const room = rooms.has(id);
    const toolbar = h('nav',{class:'game-tools' + (room ? ' room-tools' : ''),'aria-label': t(['گزینه‌ها','Game options'])},
      !room && button(h('span',{class:'with-icon'},stage(level),glyph('down')),levels,'level'),
      button(help, () => popup(t(game.title), gameArt(), h('p',{},t(game.help)),
        id==='shiraz' && h('details',{class:'score-rules'},
          h('summary',{},t(['حرکت‌های ویژه','Special matches'])),
          h('p',{},t(['چهار مهره یک ردیف یا ستون را پاک می‌کند. با پنج مهره همهٔ هم‌رنگ‌ها هم جمع می‌شوند.',
            'Four clears the whole row or column. Five also collects every piece of that kind.'])),
          h('p',{},t(['تقاطع دو ردیف، مهره‌های اطراف را هم جمع می‌کند. هر آبشار امتیاز بیشتری دارد. بُر زدن رایگان است.',
            'Crossing matches collect nearby pieces. Cascades multiply your points. Shuffle anytime for free.']))),
        id==='solitaire' && (!progress.state || progress.state.s?.hidden) && h('details',{class:'score-rules'},
          h('summary',{},t(['جابجایی و امتیازها','Moves and scoring'])),
          h('p',{},t(['ورق یا رشته را بکشید یا با یک ضربه جابه‌جا کنید. فقط شاه را می‌توانید به ستون خالی ببرید.',
            'Tap or drag a card or a run. Only kings can fill empty columns. Turn the empty deck over to draw again.'])),
          h('p',{},t(['برای هر ورق در خانه ۱۰، برای هر ورق رو شده و هر ورق بازی‌شده از دسته ۵ امتیاز. برای هر حرکت کمتر از ۱۸۰ در پایان ۲ امتیاز.',
            'Earn 10 per card in a foundation, 5 per hidden card uncovered and 5 per drawn card played. Finish in fewer than 180 moves for 2 points per move saved.']))),
        guests && ['hearts','spades','gammon','colors'].includes(id) &&
          h('p',{class:'guest-info'},t(['هم‌بازی‌های این میز را برنامه هدایت می‌کند.','The game plays the other seats at this table.'])),
        button(h('span',{class:'with-icon'},glyph('sound'), t(['شنیدن انگلیسی','Listen in English'])), () => speak(game.help[1]), 'listen'),
        button(close,dismiss,'primary')),'help'),
      !room && button(glyph('again'),() => choose(level),'restart',{'aria-label':t(['از نو','Restart'])}),favoriteButton);
    // A reading is a moment of reflection. Say so plainly, in both languages' own words.
    const roomNote = room && h('p',{class:'room-note'},t([
      'این خلوت برای تأمل و لذت است و آینده را پیش‌گویی نمی‌کند.',
      'For reflection and enjoyment. A reading does not foretell anything.']));
    frame(game.title,redraw,[toolbar,root,roomNote],'playing');
    document.body.style.setProperty('--game-paper',endpaper(games.indexOf(game)));
    const scene=illustrated && tableScene(id,level);
    if(scene){
      root.parentElement.classList.add('illustrated-table');
      root.parentElement.style.setProperty('--folio',scene);
    }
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
      record,guests,tea,openCard:illustrated && guests ? openCard : null,decks,
      rng:seeded(id,level),state:progress.state || null,sound,
      // The reading rooms link to one another from their own menus.
      rooms:rooms.has(id) ? games.filter(g=>rooms.has(g.id) && g.id!==id).map(({id,title})=>({id,title})) : [],
      openRoom(other) {
        const next=games.find(g=>g.id===other && rooms.has(g.id));
        if (next) play(next);
      },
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
      win(result={}) {
        if (finished || !root.isConnected) return;
        finished = true;
        const best=result.score!=null && result.score>(record.score??0);
        if (!round.replay) {
          record.wins++;
          record.run=(record.run||0)+1;
          record.bestRun=Math.max(record.bestRun||0,record.run);
          record.highest=Math.max(record.highest,level);
          if (best) record.score=result.score;
          store(recordKey,record);
        }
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
          const visit=illustrated && guests && (['pairs','cats'].includes(id) ||
            (id==='solitaire' && record.wins===1) || (record.wins>0 && record.wins%7===0));
          popup(t(best&&!round.replay ? ['رکورد تازه!','Personal best!'] : ['آفرین!', 'Well done!']),
            visit ? postcard() : illustrated && painting,
            h('p',{},t(game.title) + ' · ' + stage(level) + ' ✓'),
            !round.replay && summary(result),
            button(['مرحلهٔ بعد','Next level'],redraw,'primary'),
            button(['دوباره بازی کنید','Play again'], () => start(level,replayRound(round))),
            button(['همهٔ بازی‌ها','All games'],home));
          if (painting.isConnected) bloom(painting);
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
