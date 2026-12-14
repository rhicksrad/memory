// A little card room and picture puzzles. Only JSON snapshots leave a board.
import { h } from './ui.js';
import { playingCard as card, solitaireTable, ribbon, dragCards } from './card-room.js';
import { first, painting, vocabulary } from './everyday.js';

const range = n => Array.from({length:n},(_,i)=>i);
const pick = (a,rng) => a[Math.floor(rng()*a.length)];
function mix(items,rng) {
  const out=items.slice();
  for(let i=out.length-1;i>0;i--) {
    const j=Math.floor(rng()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
const box = (cls,...items) => h('div',{class:'pl-'+cls},items);
const row = (...items) => box('row',...items);
const tiles = (cols,...items) => h('div',{class:'pl-tiles',style:{gridTemplateColumns:'repeat('+cols+',minmax(0,1fr))'}},items);
const key = (content, act, cls='', label,disabled=false) =>
  h('button',{type:'button', class:'pl-btn '+cls, onClick:act,'aria-label':label,disabled},content);
const txt = (content,cls='')=>h('span',{class:cls},content);

// Every manual action can be reversed, including a whole trick with AI moves.
function board(ctx,id,init,draw) {
  const {root,t,sound,save,win}=ctx;
  const old=ctx.state?.id===id && ctx.state?.level===ctx.level ? ctx.state : null;
  const initial=init();
  let s=old?.s ?? initial, history=old?.history || [], notice, timer, ended=false, helping=false;
  const snapshot=()=>JSON.parse(JSON.stringify(s));
  // The opener uses the stage generator. Keep its next draw on the board so
  // Undo and restore also reproduce later rolls and redeals, not just the opener.
  let firstDraw;
  function nextDraw() {
    const value=s.nextDraw??(firstDraw??=Math.floor(ctx.rng()*2**32));
    s.nextDraw=(Math.imul(value,1664525)+1013904223)>>>0;
    return value/2**32;
  }
  const show=(result=false) => {
    const ui=draw(s,change,nextDraw);
    const undo=key(t(['برگردان','Undo']),()=>{
      clearTimeout(timer);
      ctx.assist?.('undo');
      s=history.pop();
      sound('undo');
      notice=null;
      persist();
      show();
    },'pl-undo',null,!history.length);
    const hint=ui.hint && key(t(['راهنما','Hint']),()=>{
      if(ended)return;
      helping=true;
      try { ui.hint(); } finally { helping=false; }
    },'pl-hint');
    const controls=row(undo,ui.actions,hint);
    const prompt=h('p',{class:'pl-prompt',role:'status'},notice || ui.prompt);
    const wrap=box('board pl-'+id,prompt,ui.stats,ui.view,controls);
    wrap.dataset.game=id;
    root.replaceChildren(wrap);
    const first=wrap.querySelector('.pl-start:enabled') || (id==='gammon' ? wrap.querySelector('.pl-die:enabled') : null) || hint || wrap.querySelector('button:enabled');
    first?.classList.add('pl-first');
    if (result || ui.done) {
      ended=true;
      wrap.inert=true;
      win(ui.result);
    } else if(ui.hide) {
      // Re-arm the reveal timer on Undo, reload or a language change.
      timer=setTimeout(()=>{ui.hide();notice=null;persist();show();},1050);
    }
  };
  function persist() {save({id,level:ctx.level,s:snapshot(),history:[...history]});}
  function change(task,options={}) {
    if (ended) return;
    clearTimeout(timer);
    const before=snapshot();
    const result=task(s) || {};
    if (result.skip) return;
    // A hint may remove an incorrect choice, or even play a losing roll.
    // Report the loss or the help, never both for the same action.
    const signal=result.assist==='retry'?'retry':helping?'hint':result.assist;
    if(signal)ctx.assist?.(signal);
    if(options.clearSelection)before.selected=null;
    if (!options.select && !result.reject) history=[...history.slice(id==='freecell'||id==='spider'?-89:-19),before];
    notice=result.note;
    sound(result.cue || options.cue || (result.win?'good':'tap'));
    persist();
    show(result.win);
  }
  show();
  return ()=>{ended=true;clearTimeout(timer);};
}

const suits=['♥','♣','♦','♠'];
const names=[['دل','hearts'],['گشنیز','clubs'],['خشت','diamonds'],['پیک','spades']];
const rank = c => c%13+1;
const suit = c => Math.floor(c/13);
const deck = (n,m=4)=>range(m).flatMap(s=>range(n).map(r=>13*s+r));
const face = (c,num)=> ({1:'A',11:'J',12:'Q',13:'K'})[rank(c)]||num(rank(c));
const cardName=(c,{t,num})=> face(c,num)+' '+t(names[suit(c)]);
const aim=(text)=>h('strong',{class:'pl-goal'},text);
const oppose=(x,y)=>suit(x)%2!==suit(y)%2;

export function cardDeal(kind,level,rng) {
  const spider=kind==='spider', free=kind==='freecell';
  const columns=spider && level<6 ? 5 : 6;
  const n=kind==='solitaire' ? Math.min(10,4+Math.floor(level/3)) : Math.min(13,8+Math.floor(level/4));
  const stacks=range(columns).map(()=>[]), pack=[];
  if (spider) {
    // Deal backwards from three complete runs. Every cut can be rejoined
    // in reverse order. Leave no complete run sitting on the opening table.
    const piles=range(3).map(()=>range(n).reverse());
    const height=Math.ceil(3*n/columns)+3;
    for (let step=0;step<4+Math.floor(Math.min(level,26)/2);step++){
      const cuts=[];
      for(const [i,src] of piles.entries()){
        // Break up each original run before splitting any a second time.
        if(step<3 && i!==step)continue;
        for(let j=src.length-1;j>0 && src[j-1]===src[j]+1;j--){
          const size=src.length-j;
          if(piles.length<columns && src.length-size<=height && size<=height)cuts.push([i,j,piles.length]);
          else if(piles.length===columns)for(const [k,dest] of piles.entries()){
            if(k!==i&&dest.length+size<=height&&dest.at(-1)!==src[j]+1)cuts.push([i,j,k]);
          }
        }
      }
      if(!cuts.length)break;
      const [i,j,k]=pick(cuts,rng);
      (piles[k]??=[]).push(...piles[i].splice(j));
    }
    return {n,stacks:mix(piles,rng),pack,free:[],home:[],selected:null,cleared:0};
  }
  if(level>=5 || free) {
    // Put even cards in front of their predecessors in one suit. A free
    // cell or a reserved opposite-color support lets each pair unwind.
    const red=pick([0,2],rng)*13, dark=pick([1,3],rng)*13;
    const guards={}, blocked=stacks[0];
    blocked.push(dark,...range(n).reverse().map(i=>red+i));
    const obstacles=Math.max(1,Math.min(4,Math.floor(level/5)));
    for(let j=1;j<=obstacles;j++){
      const k=blocked.length-2*j;
      [blocked[k],blocked[k+1]]=[blocked[k+1],blocked[k]];
      guards[blocked[k+1]]=dark+2*j;
    }
    const supports=Object.values(guards);
    // Keep only the blocked pairs above the ace. Deal the other FreeCell
    // cards high to low, balancing column heights for small screens.
    if(free)blocked.splice(1,n-2*obstacles);
    for(let r=n-1;r>=0;r--){
      if(free){
        const targets=mix([1,2,3,4,5],rng).sort((i,j)=>stacks[i].length-stacks[j].length);
        const group=[52-dark+r,26-red+r];
        if(r)group.push(dark+r);
        if(r>=2*obstacles)group.push(red+r);
        group.forEach((card,i)=>stacks[targets[i]].push(card));
        continue;
      }
      if(r && !supports.includes(dark+r))stacks[5].push(dark+r);
      const columns=mix([1,2,3,4],rng);
      stacks[columns[0]].push(52-dark+r);
      if(r%2===0)pack.push(26-red+r);
      else stacks[columns[1]].push(26-red+r);
    }
    if(!free)supports.forEach((c,i)=>stacks[i+1].push(c));
    const table=mix(stacks,rng);
    const state={n,stacks:table,source:table.indexOf(blocked),guards,pack,free:free?[[],[]]:[],
      home:[0,0,0,0],selected:null,cleared:0};
    // Later FreeCell deals need decisions outside the guaranteed opening
    // column too. Keep an inversion only if the two cells still suffice.
    if(free&&level>=3){
      const others=mix(table.filter(p=>p!==blocked),rng);
      for(const pile of others.slice(0,Math.min(5,1+Math.floor(level/5)))){
        const j=1+Math.floor(rng()*(pile.length-1));
        const k=Math.max(0,j-1-Math.floor(rng()*Math.min(3,level/6)));
        [pile[j],pile[k]]=[pile[k],pile[j]];
        if(!patienceHint(state,true)){
          [pile[k],pile[j]]=[pile[j],pile[k]];
        }
      }
    }
    return state;
  }
  // Partition adjacent ranks into bands. A lower card never blocks a higher
  // card from its own suit. Foundations can be completed without a lucky deal.
  for(let r=n-1;r>=0;r--) {
    const order=mix(range(columns),rng);
    mix(range(4),rng).forEach((s,i)=>{
      const c=13*s+r;
      if (!free && i===0 && r%2===0) pack.push(c);
      else stacks[order[i]].push(c);
    });
  }
  return {n,stacks,pack,free:free?[[],[]]:[],home:[0,0,0,0],selected:null,cleared:0};
}

// A card move is [pile, first card, destination]. The stock follows the
// columns and free cells. The four suit foundations follow the stock.
function cardTable(s) {
  const piles=[...s.stacks,...s.free,s.pack], stock=piles.length-1;
  const spider=!s.home.length, cols=s.stacks.length;
  const fits=(a,b)=>rank(a)===rank(b)+1&&(spider||oppose(a,b));
  const bank=c=>!spider && c!=null && s.home[suit(c)]+1===rank(c);
  function run(i){
    const pile=piles[i];
    let j=pile.length-1;
    if(spider||s.free.length)while(j>0&&fits(pile[j-1],pile[j]))j--;
    return j;
  }
  function options(i,j){
    const pile=piles[i], c=pile?.[j];
    if(c==null||i===stock&&j!==pile.length-1||j<run(i))return [];
    const dest=[];
    const size=pile.length-j;
    if(size===1&&bank(c))dest.push(stock+1+suit(c));
    if(i!==stock)for(let k=0;k<stock;k++){
      if(i===k)continue;
      if(k>=cols){
        if(size===1&&!piles[k].length)dest.push(k);
        continue;
      }
      if(piles[k].length&&!fits(piles[k].at(-1),c))continue;
      if(!spider&&size>1){
        // A FreeCell group move must be possible using single-card moves.
        // The receiving column cannot double as spare working space.
        const spaces=s.free.filter(p=>!p.length).length;
        const empty=s.stacks.filter((p,d)=>!p.length&&d!==k).length;
        if(size>(1+spaces)*2**empty)continue;
      }
      dest.push(k);
    }
    return dest;
  }
  return {piles,stock,spider,cols,bank,run,options};
}

export function transferCards(s,[i,j,to]){
  const {piles,stock,spider,options}=cardTable(s);
  if(!options(i,j).includes(to))return false;
  if(to>stock){
    piles[i].pop();
    s.home[to-stock-1]++;
  }else{
    piles[to].push(...piles[i].splice(j));
    if(spider)for(const pile of [piles[i],piles[to]]){
      while(pile.length>=s.n&&pile.slice(-s.n).every((c,k)=>rank(c)===s.n-k)){
        pile.splice(-s.n);
        s.cleared++;
      }
    }
  }
  s.selected=null;
  s.moves=(s.moves||0)+1;
  return true;
}

function nextHome(s){
  const {piles,bank,stock}=cardTable(s);
  const i=piles.findIndex(p=>bank(p.at(-1)));
  if(i>=0)return [i,piles[i].length-1,stock+1+suit(piles[i].at(-1))];
}

function copyTable(s){
  return {...s,stacks:s.stacks.map(a=>a.slice()),free:s.free.map(a=>a.slice()),home:s.home.slice(),pack:s.pack.slice()};
}

// Prefer joining uninterrupted runs and exposing buried cards. Columns of
// the same contents are interchangeable. Never advise a move just to fill
// an empty column or repeatedly move a card between the two free cells.
export function patienceHint(s,prove=false){
  const seen=new Set();
  function search(table,depth){
    const {piles,cols,stock,spider,run,options,bank}=cardTable(table);
    if(spider?table.cleared===3:table.home.every(v=>v===table.n))return true;
    if(depth>82||seen.size>=1200)return null;
    const ready=nextHome(table);
    if(ready){
      if(!depth&&!prove)return ready;
      transferCards(table,ready);
      return search(table,depth+1);
    }
    const key=table.stacks.map(a=>a.join(',')).sort().join('|')+';'+table.free.flat().sort().join(',');
    if(seen.has(key))return null;
    seen.add(key);
    const choices=[];
    for(let i=0;i<stock;i++){
      const pile=piles[i],j=spider?run(i):pile.length-1;
      if(j<0)continue;
      // Never split an already joined pair for a hint. If its support
      // is due home, freeing that card is progress and cannot form a loop.
      if(!spider&&j>0&&run(i)<j&&!bank(pile[j-1]))continue;
      let empty=false,cell=false;
      for(const k of options(i,j)){
        const dest=piles[k];
        if(k>=cols){
          if(i>=cols||cell)continue;
          cell=true;
        }else if(!dest.length){
          if(i>=cols||!j||empty)continue;
          empty=true;
        }
        const clear=spider&&dest.length&&pile.at(-1)===0&&dest.length-run(k)+pile.length-j===s.n;
        const unblocks=!spider&&j>0&&bank(pile[j-1]);
        const priority=(clear?100:0)+(unblocks?50:0)+(dest.length?10:k>=cols?5:0)+(j?1:0);
        choices.push({move:[i,j,k],priority});
      }
    }
    choices.sort((a,b)=>b.priority-a.priority);
    for(const {move} of choices){
      const next=copyTable(table);
      transferCards(next,move);
      if(search(next,depth+1))return move;
    }
    return null;
  }
  return search(prove?copyTable(s):s,0);
}

function patience(ctx,kind) {
  const {t,num,level,rng}=ctx, spider=kind==='spider', free=kind==='freecell';
  let drop;
  const stop=board(ctx,kind,()=>cardDeal(kind,level,rng),(s,change)=>{
    const {cols,piles,stock,bank,run,options}=cardTable(s);
    const selected=s.selected;
    const choices=selected?options(...selected):[];
    const moves=[t(['حرکت','Moves']),num(s.moves||0)];
    const complete=()=>spider?s.cleared===3:s.home.every(x=>x===s.n);
    const stats=spider ? ribbon([t(['رشته‌ها','Runs']),num(s.cleared)+' / '+num(3),'pl-goal'],moves,
      [t(['ترتیب','Order']),face(s.n-1,num)+' → A'])
      : free ? ribbon([t(['خانه','Home']),num(s.home.reduce((a,b)=>a+b,0))+' / '+num(s.n*4)],moves,
        [t(['جای آزاد','Free cells']),num(s.free.filter(p=>!p.length).length)+' / '+num(2)]) : null;
    function play(move){
      change(()=>{
        const cleared=s.cleared;
        if(!transferCards(s,move))return {reject:true,note:t(['جای طلایی را انتخاب کنید.','Choose a gold destination.'])};
        return {cue:s.cleared>cleared||move[2]>stock?'good':'tap',win:complete()};
      },{clearSelection:true});
    }
    drop=play;
    function select(pair,note){
      change(()=>{s.selected=pair;return {note};},{select:true});
    }
    function act(i,j) {
      if(choices.includes(i))return play([...selected,i]);
      if(selected?.[0]===i&&selected[1]===j)return select(null);
      if(!piles[i]?.length||j<run(i))return select(null);
      const dest=options(i,j);
      if(dest[0]>stock)return play([i,j,dest[0]]);
      if(i===stock)return change(()=>{
        s.selected=null;
        s.pack.unshift(s.pack.pop());
        return {note:t(['ورق بعدی','Next card'])};
      },{clearSelection:true});
      if(!dest.length)return select(null,t(['راهی نیست. ورق دیگری را امتحان کنید.','No move there. Try another card.']));
      select([i,j]);
    }
    function hand(i,j,c){
      const dest=options(i,j),ready=dest[0]>stock;
      const node=key(card(c,ctx,j!==piles[i].length-1),()=>act(i,j),
        'kl-tile'+(ready?' pl-ready pl-start':'')+(selected?.[0]===i&&j>=selected[1]?' pl-chosen':''),
        cardName(c,ctx)+' · '+num(i+1),j<run(i)&&!choices.includes(i));
      if(dest.length)Object.assign(node.dataset,{from:i,index:j,options:dest.join(' ')});
      return node;
    }
    function target(node,i) {
      node.dataset.target=i;
      if(choices.includes(i))node.classList.add('kl-drop');
      return node;
    }
    const column=(cards,i)=>target(box('column',cards.length ? cards.map((c,j)=>hand(i,j,c))
      :key('+',()=>act(i,0),'pl-space',t(['خانهٔ خالی','Empty space']),!choices.includes(i))),i);
    const top=spider ? null
      : row(!free&&box('stock',s.pack.length ? hand(stock,s.pack.length-1,s.pack.at(-1)) : txt('✓')),
        free&&s.free.map((a,i)=>column(a,cols+i)),
        s.home.map((n,i)=>target(box('home',n?card(13*i+n-1,ctx):txt(suits[i],'pl-s'+i)),stock+1+i)));
    const table=tiles(cols,s.stacks.map(column));
    table.style.setProperty('--intervals',Math.max(1,...s.stacks.map(a=>a.length-1)));
    const view=box('felt',top,table);
    const guard=s.guards?.[piles[s.source]?.at(-1)];
    function hint(){
      let move;
      if(free||spider)move=patienceHint(s);
      else {
        // Older saved short-deck Solitaire layouts have a reserved support.
        move=nextHome(s);
        if(!move&&guard!=null){
          const k=s.stacks.findIndex(p=>p.at(-1)===guard);
          if(k>=0)move=[s.source,piles[s.source].length-1,k];
        }
        if(!move&&s.pack.length)return act(stock,s.pack.length-1);
      }
      if(!move)return select(null,t(['از برگردان برای عوض کردن مسیر استفاده کنید.','Undo a move to try another route.']));
      const [i,j,k]=move;
      if(k>stock||selected?.[0]===i&&selected[1]===j)return play(move);
      const note=k<cols?t(['ستون '+num(k+1)+' از چپ را بزنید.','Tap column '+num(k+1)+' from the left.'])
        :t(['یک ورق را در خانهٔ آزاد بگذارید.','Park a card in a free space.']);
      select([i,j],note);
    }
    // Once nothing needs to be parked, spare the player repetitive taps.
    let finish;
    if(free&&!complete()){
      const trial=copyTable(s);
      let step;
      while((step=nextHome(trial)))transferCards(trial,step);
      if(trial.home.every(n=>n===s.n))finish=()=>change(()=>{
        Object.assign(s,trial);
        return {win:true};
      });
    }
    return {view,stats,hint,actions:finish&&key(t(['پایان','Finish']),finish,'pl-action'),
      result:{moves:s.moves||0},prompt:t(selected ? ['یکی از جاهای طلایی را بزنید.','Choose a gold destination.']
      : spider?['از عدد بزرگ تا آس بچینید.','Build three runs down to the ace.']
      : guard!=null&&!piles.some(p=>bank(p.at(-1))) ?
        (free?['یک ورق را در خانهٔ آزاد بگذارید.','Park a card in a free space.']:
          ['یک ورق را روی رنگ مخالف بگذارید.','Move a card onto the opposite color.'])
      : ['ورق‌های طلایی را به خانه ببرید.','Tap gold-edged cards to bring them home.'])};
  });
  const release=dragCards(ctx.root,move=>drop(move));
  return ()=>{stop();release();};
}
// Finish any saved short-deck round on its original board.
export const solitaire=ctx=>ctx.state?.s?.stacks && !ctx.state.s.hidden
  ? patience(ctx,'solitaire') : solitaireTable(ctx);
export const freecell=ctx=>patience(ctx,'freecell');
export const spider=ctx=>patience(ctx,'spider');

export function pyramidDeal(level,rng) {
  const n=level<5?4:level<14?5:level<26?6:7;
  const cards=range(n*(n+1)/2);
  // A card and its partner must never cover each other. A row can be
  // cleared on its own, using one spare card when the row has odd length.
  const reserve=[];
  for(let r=n-1;r>=0;r--) {
    const sequence=mix(range(r+1),rng).map(c=>r*(r+1)/2+c);
    while(sequence.length) {
      const value=1+Math.floor(rng()*9);
      cards[sequence.pop()]=value;
      if (sequence.length) cards[sequence.pop()]=10-value;
      else reserve.push(10-value);
    }
  }
  return {cards,n,reserve,sel:null};
}
function exposed(cards,n) {
  return cards.flatMap((v,i)=>{
    if(!v)return [];
    const r=Math.floor((Math.sqrt(8*i+1)-1)/2);
    return r===n-1 || (!cards[i+r+1]&&!cards[i+r+2])?[i]:[];
  });
}
// Find a pair which leaves a way to finish, even after off-path moves.
export function pyramidHint({cards,n,reserve},seen=new Set()){
  if(!cards.some(Boolean))return [];
  const token=cards.join('')+'-'+reserve.join('');
  if(seen.has(token))return null;
  seen.add(token);
  const available=exposed(cards,n).reverse();
  for (const a of available) {
    for(const b of [...available.filter(i=>i<a),...reserve.map((_,j)=>-1-j)]) {
      if(cards[a]+(b<0?reserve[-b-1]:cards[b])!==10)continue;
      const next=cards.slice(),spares=reserve.slice();
      next[a]=0;
      if(b<0)spares.splice(-b-1,1);
      else next[b]=0;
      if(pyramidHint({cards:next,n,reserve:spares},seen))return [a,b];
    }
  }
  return null;
}
export function pyramid(ctx) {
  const {t,num}=ctx;
  return board(ctx,'pyramid',()=>pyramidDeal(ctx.level,ctx.rng),(s,change)=>{
    const {cards,n,reserve,sel}=s;
    const live=exposed(cards,n);
    const at=i=>i<0?reserve[0]:cards[i];
    const take=i=>change(()=>{
      if(sel==null || sel===i){s.sel=sel===i?null:i;return;}
      if(at(sel)+at(i)!==10){s.sel=i;return {assist:'miss',note:t(['جفتی با جمع ده پیدا کنید.','Choose two that add up to ten.'])};}
      for(const p of [sel,i])if(p<0)reserve.shift();else cards[p]=0;
      s.sel=null;return {win:!cards.some(Boolean),cue:'good'};
    });
    const turn=()=>change(()=>{reserve.push(reserve.shift());s.sel=null;});
    const face=(v,i)=>v?key(num(v),()=>take(i),'pl-number '+(sel===i?'pl-chosen':''),num(v),i>=0&&!live.includes(i)):txt('','pl-void');
    const view=box('felt',range(n).map(r=>row(range(r+1).map(j=>{
      const i=r*(r+1)/2+j;return face(cards[i],i);
    }))),row(reserve.length?face(reserve[0],-1):null,reserve.length>1 && key(t(['بعدی','Turn pack']),turn,'pl-turn')));
    const hint=()=>{
      const pair=pyramidHint(s);
      if(pair){
        const [a,b]=pair;
        if(b < -1)return turn();
        return take(sel===a?b:sel===b?a:sel!=null?sel:a);
      }
      change(()=>({reject:true,note:t(['یک جفت را برگردانید.','Undo the last pair to try again.'])}));
    };
    const total=n*(n+1)/2;
    return {view,hint,stats:ribbon([t(['برداشته','Cleared']),num(total-cards.filter(Boolean).length)+' / '+num(total)],
      [t(['آزاد','Free']),num(live.length)],[t(['ذخیره','Reserve']),num(reserve.length)]),prompt:sel==null?t(['دو عدد با جمع ده پیدا کنید.','Clear the pyramid in pairs of ten.'])
      :t(['حالا '+num(10-at(sel))+' را پیدا کنید.','Now find '+num(10-at(sel))+'.'])};
  });
}

// A compact hand against three opponents. All four follow suit, even on a replay.
export function legalTrick(hand,table) {
  if(!table.length)return hand;
  const follow=hand.filter(c=>suit(c)===suit(table[0].card));
  return follow.length?follow:hand;
}
export function trickWinner(table,trump) {
  const weight=c=>(trump && suit(c)===3 ? 40 : suit(c)===suit(table[0].card) ? 20 : 0)+rank(c);
  return table.reduce((best,next)=>weight(next.card)>weight(best.card)?next:best).p;
}
function advance(s,trump) {
  while(s.table.length<4 && (s.lead+s.table.length)%4!==0) {
    const p=(s.lead+s.table.length)%4;
    const options=legalTrick(s.hands[p],s.table);
    const card=options.slice().sort((a,b)=>trump?rank(b)-rank(a):rank(a)-rank(b))[0];
    s.hands[p].splice(s.hands[p].indexOf(card),1);
    s.table.push({card,p});
  }
}
export function takeTrick(s,c,trump) {
  s.hands[0].splice(s.hands[0].indexOf(c),1);
  s.table.push({card:c,p:0});
  advance(s,trump);
  s.lead=trickWinner(s.table,trump);
  s.score[s.lead]+=trump?1:s.table.filter(x=>suit(x.card)===0).length;
}
// Use the same follow-suit rules and opponent decisions as the real hand.
// Return the first card of a winning line, including a partially played trick.
export function trickHint(s,trump,goal) {
  const remaining=s.hands[0].length;
  if(trump?s.score[0]+remaining<goal:s.score[0]>goal)return null;
  if(!remaining)return true;
  const start={hands:s.hands.map(h=>h.slice()),lead:s.lead,score:s.score.slice(),
    table:s.table.length===4?[]:s.table.slice()};
  advance(start,trump);
  for(const c of legalTrick(start.hands[0],start.table)){
    const turn={...start,hands:start.hands.map(h=>h.slice()),score:start.score.slice(),table:start.table.slice()};
    takeTrick(turn,c,trump);
    if(trickHint(turn,trump,goal)!=null)return c;
  }
  return null;
}
export function heartsPossible(s,limit) {
  return trickHint(s,false,limit)!=null;
}
export function trickDeal(n,trump,rng,minBid=1,limit=Math.ceil(n/3)){
  for (let attempt=0; ;attempt++) {
    const all=mix(deck(n),rng);
    if(trump){
      // Leading with the highest spades guarantees the minimum bid.
      for(let j=0;j<minBid;j++){
        const high=all.indexOf(39+n-1-j);
        [all[j],all[high]]=[all[high],all[j]];
      }
    } else if(attempt===6) {
      // Low hearts on lead let the player shed them safely, even for
      // an adversarial random stream which repeats the same bad hand.
      all.sort((a,b)=>rank(a)-rank(b));
    }
    const s={hands:range(4).map(i=>all.slice(n*i,n*(i+1)).sort((a,b)=>a-b)),lead:0,table:[],score:[0,0,0,0],bid:trump?0:1};
    if(trump){
      let maxBid=Math.min(n,minBid+3);
      while(maxBid>minBid&&trickHint(s,true,maxBid)==null)maxBid--;
      return {...s,n,minBid,maxBid,limit};
    }
    if(attempt===6||heartsPossible(s,limit))return {...s,n,minBid,limit};
  }
}
function tricks(ctx,id) {
  const {t,num,rng,level}=ctx, trump=id==='spades';
  const seats=[['شما','You'],...(ctx.guests?.seats || [['غرب','West'],['شمال','North'],['شرق','East']])];
  const deal=(random=rng)=>trickDeal(Math.min(7,4+Math.floor(level/4)),trump,random,
    Math.min(4,1+Math.floor(level/7)),level<14?2:level<22?1:0);
  return board(ctx,id,deal,(s,change,nextDraw)=>{
    const {hands,score,table,minBid=1,n=Math.min(7,4+Math.floor(level/4))}=s;
    const allowed=legalTrick(hands[0],table);
    const last=!hands[0].length, full=table.length===4;
    const goal=trump?s.bid:s.limit??Math.ceil(n/3);
    const won=trump?score[0]>=goal:score[0]<=goal;
    const play=c=>change(()=>{
      if(full || !allowed.includes(c))return {skip:true};
      takeTrick(s,c,trump);
      const done=!hands[0].length && (trump?score[0]>=goal:score[0]<=goal);
      return {win:done,assist:!hands[0].length&&!done?'retry':null,cue:s.lead===0 && trump?'good':'tap'};
    });
    const next=()=>change(()=>{s.table=[];advance(s,trump);},{cue:'turn',select:true});
    const hand=tiles(Math.min(n,5),hands[0].map(c=>key(card(c,ctx),()=>play(c),'',cardName(c,ctx),!s.bid||full||!allowed.includes(c))));
    const trick=tiles(4,range(4).map(i=>{
      const move=table[i];
      return move?box('played'+(full&&move.p===s.lead?' pl-taken':''),t(seats[move.p]),card(move.card,ctx)):box('placeholder');
    }));
    const scoreboard=tiles(4,score.map((v,i)=>box('score'+(full && s.lead===i?' pl-winner':''),
      h('span',{class:'pl-player'},h('i',{class:'pl-seat pl-seat'+i,'aria-hidden':'true'}),t(seats[i])),h('b',{},num(v)))));
    const progress=box('trick-status',t(['دست ','Trick '])+num(Math.min(n,n-hands[0].length+(full?0:1)))+' / '+num(n),
      s.bid?txt(t(trump?['هدف ','Bid ']:['حد دل ','Heart limit '])+num(goal)):null);
    const bid=range(Math.min(4,n-minBid+1)).map(i=>key(num(i+minBid),
      ()=>change(()=>{s.bid=i+minBid;}),'',null,i+minBid>s.maxBid));
    const hint=()=>{
      const c=trickHint(s,trump,goal);
      if(c==null)return change(()=>({reject:true,note:t(['برای تغییر نتیجه برگردید.','Use Undo to try a different trick.'])}));
      play(c);
    };
    return {view:box('felt',scoreboard,progress,s.bid?trick:row(bid),hand),hint:!!s.bid&&!full&&!last&&hint,
      actions:last?key(t(['پخش دوباره','Deal again']),()=>{if(ctx.ease?.())return;change(()=>{Object.assign(s,deal(nextDraw));});},'pl-action'):full && key(t(['دست بعدی','Next trick']),next,'pl-action'),
      prompt:!s.bid?t(['چند دست می‌برید؟','How many tricks can you take?'])
        :last&&!won?t(['دوباره با برگردان امتحان کنید.','Try Undo to play that hand differently.'])
        :full?t(seats[s.lead])+t([' این دست را برد.',' took that trick.'])
        :trump?t(['هدف شما '+num(goal)+' دست است. پیک برنده است.','Win '+num(goal)+' tricks. Spades are trump.'])
        :t(['بیش از '+num(goal)+' دل نگیرید.','Collect at most '+num(goal)+' hearts.'])};
  });
}
export const hearts=ctx=>tricks(ctx,'hearts');
export const spades=ctx=>tricks(ctx,'spades');

const shapes=['●','◆','★','✿'];
export function colorMatch(a,b){return a%4===b%4||Math.floor(a/4)===Math.floor(b/4);}
export function colors(ctx) {
  const {t,num,rng,level}=ctx;
  const n=Math.min(7,4+Math.floor(level/6));
  const caption=[['قرمز','Red'],['آبی','Blue'],['سبز','Green'],['بنفش','Purple']];
  const cardColor=c=>h('span',{class:'pl-color pl-color'+Math.floor(c/4)},shapes[c%4],txt(num(1+Math.floor(c/4))));
  function deal(random=rng) {
    const all=mix([...range(16),...range(16),...range(16)],random);
    return {hand:all.splice(0,n),bot:all.splice(0,n),pile:[all.pop()],pack:all,over:false};
  }
  return board(ctx,'colors',deal,(s,change,nextDraw)=>{
    const {hand,bot,pack,pile}=s;
    const valid=c=>colorMatch(c,pile.at(-1));
    const can=hand.some(valid);
    const draw=into=>{
      if(!pack.length&&pile.length>1)pack.push(...pile.splice(0,pile.length-1));
      if(pack.length)into.push(pack.pop());
    };
    const play=i=>change(()=>{
      if(i<0)draw(hand);
      else pile.push(hand.splice(i,1)[0]);
      if(!hand.length)return {win:true};
      let k=bot.findIndex(valid);
      if(k>=0 && level>=10 && ctx.adaptive!==false){
        // Preserve options for the next turn without looking at the player's cards.
        const options=c=>bot.filter(other=>colorMatch(c,other)).length;
        for(let j=k+1;j<bot.length;j++)if(valid(bot[j])&&options(bot[j])>options(bot[k]))k=j;
      }
      if(k<0)draw(bot);
      else pile.push(bot.splice(k,1)[0]);
      s.over=!bot.length;
      return {cue:'turn',assist:s.over?'retry':null};
    });
    const view=box('felt',aim(t(ctx.guests?.seats[1]||['حریف','Computer'])+' · '+num(bot.length)),
      box('fan',range(Math.min(bot.length,8)).map(()=>txt('','pl-back'))),
      row(box('draw',pack.length?txt('','pl-back'):null,txt(num(pack.length))),cardColor(pile.at(-1))),
      tiles(5,hand.map((c,i)=>key(cardColor(c),()=>play(i),'pl-color-btn',
        shapes[c%4]+num(1+Math.floor(c/4))+' · '+t(caption[Math.floor(c/4)]),s.over||!valid(c)))));
    return {view,prompt:s.over?t(['حریف برنده شد. دوباره بازی کنید.','The computer finished first. Try again.']):
      t(can?['رنگ یا نشان یکسان را بزنید.','Match the color or symbol.']:['یک ورق بکشید.','Draw a card.']),
      actions:s.over?key(t(['از نو','Play again']),()=>{if(ctx.ease?.())return;change(()=>{Object.assign(s,deal(nextDraw));});}):
        !can && key(t(['ورق بکشید','Draw']),()=>play(-1),'pl-action')};
  });
}

const svg=(viewBox,body)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
  el.setAttribute('viewBox',viewBox);
  el.setAttribute('aria-hidden','true');
  el.innerHTML=body;
  return el;
};
const petals=['#dc514a','#7d60c9','#3b89c0','#eca53c','#d65688','#109484','#b45b35','#92549f','#e66b33','#7d992d'];
export function blossom(i){
  const n=[5,7,6,8,4,9,5,6,4,10][i];
  return svg('0 0 80 80',range(n).map(k=>'<ellipse transform="rotate('+k*360/n+' 40 40)" cx="40" cy="23" rx="'+(i%2?8:11)+'" ry="18" fill="'+petals[i]+'" stroke="#fff7db" stroke-width="1.3"/>').join('')+
    '<circle cx="40" cy="40" r="13" fill="#ffd165" stroke="#854d2d" stroke-width="2"/>'+
    range(6).map(j=>'<circle transform="rotate('+60*j+' 40 40)" cx="40" cy="32" r="1.8" fill="#ae5c33"/>').join(''));
}
export function pairs(ctx) {
  const {t,num,rng,level}=ctx;
  const n=Math.min(10,3+Math.floor(level/2));
  return board(ctx,'pairs',()=>({deck:mix([...range(n),...range(n)],rng),open:[],found:[]}), (s,change)=>{
    const match=i=>change(()=>{
      if(s.open.length===2)s.open=[];
      if(s.open.includes(i))return {skip:true};
      s.open.push(i);
      if(s.open.length===2) {
        s.turns=(s.turns||0)+1;
        const [a,b]=s.open;
        if(s.deck[a]===s.deck[b]){
          s.found.push(s.deck[b]);s.open=[];
          return {win:s.found.length===n,cue:'good'};
        }
        // Turning over a new card is discovery, even if it doesn't match.
        const known=s.seen?.includes(a)&&s.seen.includes(b);
        s.seen=[...new Set([...(s.seen||[]),a,b])];
        return {assist:known?'miss':null,note:t(['دوباره امتحان کنید.','Try another pair.'])};
      }
    });
    const view=tiles(n===3?3:n>=9?5:4,s.deck.map((v,i)=>{
      const done=s.found.includes(v), open=done||s.open.includes(i);
      return key(open?blossom(v):txt('','pl-back'),()=>match(i),'pl-petal '+(done?'pl-found':open?'pl-up':''),
        open?t(['گل','Flower'])+' '+num(v+1):t(['کاشی','Tile'])+' '+num(i+1),done);
    }));
    const score=Math.max(0,100*s.found.length-10*Math.max(0,(s.turns||0)-s.found.length));
    return {view,result:{score,moves:s.turns||0},
      stats:ribbon([t(['امتیاز','Score']),num(score),'pl-points'],[t(['نوبت','Turns']),num(s.turns||0)],
      [t(['جفت','Pairs']),num(s.found.length)+' / '+num(n)]),hide:s.open.length===2?()=>{s.open=[];}:null,
      prompt:t(['گل‌های یکسان را پیدا کنید.','Find the matching flowers.']),
      hint:()=>match(s.open.length===1?s.deck.findIndex((v,i)=>v===s.deck[s.open[0]]&&i!==s.open[0]):s.deck.findIndex(v=>!s.found.includes(v)))};
  });
}

const wordIds=range(vocabulary.length).filter(i=>/^[a-z]{3,6}$/i.test(vocabulary[i][1])&&/^[آ-ی]{3,6}$/.test(vocabulary[i][0]));
const lettersOf=(i,lang)=>[...vocabulary[i][lang].toUpperCase()];
export function grades(answer,guess) {
  const pool=answer.slice();
  const out=guess.map((c,i)=>{if(c!==answer[i])return 0;pool[i]=null;return 2;});
  guess.forEach((c,i)=>{if(out[i])return;const k=pool.indexOf(c);if(k>=0){pool[k]=null;out[i]=1;}});
  return out;
}
export function wordDeal(kind,level,rng,lang){
  const min=level>=18?6:level>=10?5:level>=3?4:3;
  const max=level>=14?6:level>=5?5:4;
  const candidates=wordIds.filter(i=>{const len=lettersOf(i,lang).length;return len>=min&&len<=max;});
  const id=pick(candidates,rng);
  const word=lettersOf(id,lang);
  const alphabet=lang?'ABCDEFGHIJKLMNOPQRSTUVWXYZ':'آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی';
  const choices=mix([...alphabet].filter(c=>!word.includes(c)),rng);
  const extras=(kind==='guess'?4:7)+Math.min(5,Math.floor(level/4));
  let deck=kind==='jumble'?mix(word,rng):mix([...new Set(word),...choices.slice(0,extras)],rng);
  if(kind==='jumble') {
    const fixed=a=>a.filter((c,j)=>word[j]===c).length;
    for(let k=0;k<Math.min(10,Math.floor(level/3))&&fixed(deck);k++){
      const trial=mix(word,rng);
      if(fixed(trial)<fixed(deck))deck=trial;
    }
    if(deck.join('')===word.join(''))deck.push(deck.shift());
  }
  const n=Math.max(word.length,level>=14?7:level>3?6:5);
  const across=rng()<.5;
  const step=across?1:n;
  const start=Math.floor(rng()*n)*(across?n:1)+Math.floor(rng()*(n-word.length+1))*step;
  const cells=range(word.length).map(j=>start+j*step);
  const grid=range(n*n).map(()=>kind==='finder'&&level>=6&&rng()<Math.min(.55,level/42)?pick(word,rng):pick(choices,rng));
  cells.forEach((i,j)=>{grid[i]=word[j];});
  if(kind==='finder'&&level>=6) {
    // Distracting letters are fair only when there is a single answer.
    for(const by of [1,n])for(let i=0;i<grid.length;i++){
      if((by===1 && i%n+word.length>n) || (i===start&&by===step))continue;
      if(word.every((c,j)=>grid[i+j*by]===c)){
        const outside=range(word.length).map(j=>i+j*by).find(k=>!cells.includes(k));
        grid[outside]=pick(choices,rng);
      }
    }
  }
  return {id,lang,word,deck,typed:[],hits:[],misses:[],tries:[],grid,n,start,step,selected:null};
}

// Track the visible row or column rather than a screen direction. A word
// running right to left in Farsi can be traced from either end too.
function traceWord(cells,n,submit){
  const nodes=[...cells.children];
  let drag;
  function point(e){
    const first=nodes[0].getBoundingClientRect();
    const dx=nodes[1].getBoundingClientRect().left-first.left;
    const dy=nodes[n].getBoundingClientRect().top-first.top;
    const col=Math.round((e.clientX-first.left-first.width/2)/dx);
    const row=Math.round((e.clientY-first.top-first.height/2)/dy);
    if(col<0||col>=n||row<0||row>=n)return null;
    return row*n+col;
  }
  cells.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    const i=nodes.indexOf(e.target);
    if(i<0)return;
    drag={id:e.pointerId,i};
    e.target.setPointerCapture(e.pointerId);
  });
  cells.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const {i}=drag,j=point(e);
    const across=j!=null&&Math.floor(i/n)===Math.floor(j/n);
    const down=j!=null&&i%n===j%n;
    nodes.forEach((b,k)=>b.classList.toggle('pl-tracing',i!==j&&
      k>=Math.min(i,j)&&k<=Math.max(i,j)&&(across||down&&k%n===i%n)));
  });
  function end(e){
    if(drag?.id!==e.pointerId)return;
    const {i}=drag,j=point(e);
    drag=null;
    for(const b of nodes)b.classList.remove('pl-tracing');
    if(e.type==='pointerup'&&j!=null&&j!==i)submit(i,j);
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])cells.addEventListener(event,end);
}

function wordGame(ctx,kind) {
  const {t,rng,level,num}=ctx;
  return board(ctx,kind,()=>wordDeal(kind,level,rng,t([0,1])), (s,change)=>{
    const {id,word,deck,lang,typed,grid,n,start,step}=s;
    const picture=h('span',{class:'pl-picture'},h('span',{style:painting(first+id)}));
    const answer=typed.map(i=>deck[i]);
    const marker=txt(vocabulary[id][lang].toUpperCase(),'pl-target');
    const view=box('word');
    view.dir=lang?'ltr':'rtl';
    const actions=[];
    const back=()=>change(()=>{typed.pop();});
    let prompt,hint;
    if(kind==='finder'){
      const goal=start+(word.length-1)*step;
      const choose=(i,from=s.selected)=>change(()=>{
        if(from==null||from===i){s.selected=from===i?null:i;return;}
        const stride=i%n===from%n?n:Math.floor(i/n)===Math.floor(from/n)?1:0;
        const by=stride*Math.sign(i-from);
        if(Math.abs(i-from)===stride*(word.length-1)&&
            (word.every((c,k)=>grid[from+k*by]===c)||word.every((c,k)=>grid[i-k*by]===c))){
          s.selected=null;s.line=word.map((_,k)=>from+k*by);
          return {win:true};
        }
        s.selected=null;
        return {assist:'miss',note:t(['حرف اول و آخر را بزنید.','Try the first and last letters.'])};
      });
      const cells=tiles(n,grid.map((c,i)=>key(c,()=>choose(i),s.selected===i?'pl-chosen':
        s.line?.includes(i)?'pl-ready':'')));
      cells.dir=view.dir;
      traceWord(cells,n,(a,b)=>choose(b,a));
      view.append(box('find',picture,marker),cells);
      prompt=t(['واژه را در ردیف یا ستون پیدا کنید.','Find the word across or down.']);
      hint=()=>choose(s.selected===start?goal:s.selected===goal||s.selected==null?start:s.selected);
    } else if(kind==='letters'){
      const found=c=>s.hits.includes(c);
      const choose=c=>change(()=>{
        if(word.includes(c)){
          s.hits.push(c);
          return {cue:'good',win:word.every(found)};
        }
        s.misses.push(c);
        return {assist:s.misses.length%4===0?'miss':null,note:t(['آن حرف در واژه نیست.','That letter isn’t in the word.'])};
      });
      const branch=box('branch',range(deck.length-new Set(word).size-s.misses.length).map(()=>txt('','pl-leaf')));
      view.append(branch,picture,row(word.map(c=>txt(found(c)?c:'_','pl-letter'))),
        tiles(5,deck.map(c=>key(c,()=>choose(c),'',c,found(c)||s.misses.includes(c)))));
      prompt=t(['حرفی از نام تصویر انتخاب کنید.','Find the letters in the picture’s name.']);
      hint=()=>choose(word.find(c=>!found(c)));
    } else {
      const jumble=kind==='jumble';
      const choose=i=>change(()=>{
        typed.push(i);
        if(typed.length===word.length) {
          const trial=typed.map(j=>deck[j]);
          if(trial.join('')===word.join(''))return {win:true};
          // New guesses are how the player learns this word. Count repeats
          // and abandoned green letters, not an ordinary search for clues.
          const mistake=jumble?s.tries.length>0:s.tries.some(guess=>
            guess.join('')===trial.join('') || guess.some((c,j)=>c===word[j] && c!==trial[j]));
          if(!jumble || !s.tries.length)s.tries.push(trial);
          if(!jumble)s.typed=[];
          return {assist:mistake?'miss':null,note:t(['دوباره امتحان کنید.','Try another order.'])};
        }
      });
      const known=new Map();
      if(jumble)view.append(picture);
      else {
        for(const trial of s.tries){
          grades(word,trial).forEach((mark,i)=>known.set(trial[i],Math.max(mark,known.get(trial[i])??-1)));
        }
        const feedback=s.tries.slice(-3).map(trial=>{
          const marks=grades(word,trial);
          return row(trial.map((c,i)=>h('span',{class:'pl-letter pl-mark'+marks[i]},c,
            h('small',{},['–','↔','✓'][marks[i]]))));
        });
        const hintRow=box('key',...['✓','↔','–'].map((icon,i)=>h('span',{},
          txt(icon,'pl-mark'+(2-i)),t([['درست','Correct'],['جای دیگر','Move'],['نیست','Absent']][i]))));
        view.append(hintRow,box('trials',feedback));
      }
      view.append(row(word.map((_,i)=>i<typed.length?
        key(answer[i],()=>change(()=>{typed.splice(i,1);}), 'pl-letter'):txt('_','pl-letter'))),
        tiles(5,deck.map((c,i)=>{
          const mark=known.get(c),icon=['–','↔','✓'][mark];
          return key(c,()=>choose(i),icon?'pl-known'+mark:'',icon?c+' '+icon:c,(jumble&&typed.includes(i))||typed.length===word.length);
        })));
      actions.push(key(t(['پاک کردن','Erase']),back,'',null,!typed.length));
      prompt=jumble?t(['نام تصویر را بسازید.','Spell the picture’s name.']):t(['واژه را حدس بزنید. حروف تکراری مجاز است.','Guess the word. Letters may repeat.']);
      hint=()=>{
        const wrong=answer.findIndex((c,i)=>c!==word[i]);
        if(wrong>=0)return change(()=>{typed.length=wrong;});
        choose(deck.findIndex((c,i)=>c===word[typed.length]&&(!jumble||!typed.includes(i))));
      };
    }
    if(lang!==t([0,1]))prompt+=lang?t([' · واژهٔ انگلیسی',' · English word']):t([' · واژهٔ فارسی',' · Farsi word']);
    return {view,actions,prompt,hint};
  });
}
export const guess=ctx=>wordGame(ctx,'guess');
export const letters=ctx=>wordGame(ctx,'letters');
export const jumble=ctx=>wordGame(ctx,'jumble');
export const finder=ctx=>wordGame(ctx,'finder');

const hats=[['زرد','Yellow'],['آبی','Blue'],['قرمز','Red']];
const shirts=[['سبز','Green'],['بنفش','Purple']];
// Both portrait sheets have the same columns (hats) and rows (glasses).
// These indices are also the IDs in older saves.
const guests=[
  ['لیلا','Leila'],['رضا','Reza'],['پری','Pari'],['احمد','Ahmad'],['شیرین','Shirin'],['نوید','Navid'],
  ['نیما','Nima'],['مهری','Mehri'],['حسن','Hasan'],['لاله','Laleh'],['بهروز','Behruz'],['سارا','Sara'],
];
const outfit=i=>[i%3,3+Number(i>=6),i%6>=3?5:6];
function portraitArt(i,cls) {
  return h('span',{class:cls,'aria-hidden':'true',style:{backgroundPosition:
    (i%3*50)+'% '+(i%6>=3?100:0)+'%'}});
}
export function portraits(ctx) {
  const {t,rng,level,num}=ctx;
  const traits=[...hats.map(([fa,en])=>t(['کلاه '+fa,en+' hat'])),
    ...shirts.map(([fa,en])=>t(['لباس '+fa,en+' top'])),t(['با عینک','Glasses']),t(['بدون عینک','No glasses'])];
  const name=i=>t(guests[i]);
  return board(ctx,'portraits',()=>{
    const answer=pick(range(12),rng);
    // Include someone matching every pair of clues, even on the smallest board.
    const near=[answer,(answer+6)%12,answer+(answer%6<3?3:-3),answer-answer%3+(answer+1)%3];
    const rest=mix(range(12).filter(i=>!near.includes(i)),rng);
    const choices=mix(near.concat(rest.slice(0,level>6?8:level>2?5:2)),rng);
    const queue=mix(choices.filter(i=>i!==answer),rng).slice(0,level>=18?3:level>=10?2:1);
    return {choices,answer,miss:[],queue,total:queue.length+1};
  },(s,change)=>{
    const clues=outfit(s.answer);
    const remaining=s.choices.filter(i=>!s.miss.includes(i));
    const mismatch=(i,k)=>outfit(i)[k]!==clues[k];
    const explain=k=>t(['دنبال این نشانه بگردید','Look for this clue'])+' · '+traits[clues[k]];
    function choose(i){
      change(()=>{
        if(i===s.answer){
          if(s.queue?.length){
            s.answer=s.queue.shift();s.miss=[];s.used=[];s.last=i;
            return {cue:'good'};
          }
          s.found=true;return {win:true,note:t(['آفرین، '+name(i)+' را پیدا کردید!', 'You found '+name(i)+'!'])};
        }
        s.miss.push(i);
        return {cue:'turn',assist:'miss',note:explain(clues.findIndex((_,k)=>mismatch(i,k)))};
      });
    }
    const exclusions=clues.map((_,k)=>remaining.filter(i=>mismatch(i,k)));
    function narrow(k){
      change(()=>{
        s.miss.push(...exclusions[k]);
        (s.used??=[]).push(k);
        return {cue:'turn',assist:'hint',note:explain(k)};
      });
    }
    const hint=()=>{
      const k=exclusions.findIndex(a=>a.length);
      if(k<0)choose(s.answer);
      else narrow(k);
    };
    const strip=box('clues',clues.map((piece,k)=>{
      const used=s.used?.includes(k);
      const art=portraitArt(Math.min(5,piece),'pl-prop'+(piece===6?' pl-without':''));
      return key([art,txt(traits[piece])],()=>narrow(k),'pl-clue'+(used?' pl-checked':''),
        traits[piece]+' · '+t(['فقط مهمان‌های مطابق را نشان بده','Keep matching guests']),!exclusions[k].length);
    }));
    const cards=tiles(s.choices.length>9?4:3,s.choices.map(i=>{
      const picture=portraitArt(i,'pl-portrait'+(i>=6?' pl-violet':''));
      return key([picture,txt(name(i),'pl-name')],()=>choose(i),'pl-guest'+(s.found&&i===s.answer?' pl-chosen':''),
        [name(i),...outfit(i).map(k=>traits[k])].join(' · '),s.miss.includes(i));
    }));
    const step=s.total>1?num(s.total-s.queue.length)+' / '+num(s.total)+' · ':'';
    const prompt=step+(s.last!=null&&!s.miss.length?t([name(s.last)+' درست بود! نفر بعدی کیست؟','Yes, '+name(s.last)+'! Who’s next?']):
      t(['کدام مهمان هر سه نشانه را دارد؟','Who matches all three clues?']));
    return {view:box('party',strip,cards),prompt,hint};
  });
}

const col=i=>i%8, rowOf=i=>Math.floor(i/8);
const distance=(a,b)=>Math.max(Math.abs(col(a)-col(b)),Math.abs(rowOf(a)-rowOf(b)));
const square=(x,y)=>x>=0&&x<8&&y>=0&&y<8?x+y*8:-1;
const compass=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
const around=i=>compass.map(([x,y])=>square(col(i)+x,rowOf(i)+y)).filter(k=>k!==-1);
function ray(queen,blocker,other) {
  const moves=[];
  for(const [dx,dy] of compass)for(let n=1;n<8;n++){
    const k=square(col(queen)+n*dx,rowOf(queen)+n*dy);
    if(k<0||k===blocker||k===other)break;
    moves.push(k);
  }
  return moves;
}
export function chessMoves({black,white,queen},selected) {
  return selected===white?around(white).filter(i=>i!==queen&&distance(i,black)>1)
    :selected===queen?ray(queen,white,black):[];
}
export function checkmate({black,white,queen}) {
  const covered=ray(queen,white,-1);
  return covered.includes(black)&&around(black).every(i=>distance(i,white)<=1 || covered.includes(i));
}
export function chessDeal(rng,level=1) {
  const mirror=rng()<.5, side=rng()<.5;
  const at=(x,y)=>side?square(mirror?7-y:y,x):square(x,mirror?7-y:y);
  if(level>=6) {
    // Each template has one mate. First find a back-rank mate by moving
    // straight, then find longer diagonal approaches from across the board.
    const boards=level<10?[[1,3,43],[2,4,36],[3,5,37],[3,1,33]]:
      level<14?[[1,5,29],[2,6,30],[3,7,31],[2,7,39]]:
      level<18?[[1,4,32],[2,5,33],[3,6,34],[3,7,35]]:
        [[1,6,41],[2,7,49],[1,7,56],[3,7,42]];
    const [x,end,start]=pick(boards,rng);
    const turn=rng()<.5;
    const map=(a,b)=>at(turn?7-a:a,b);
    return {black:map(x,0),white:map(x,2),queen:map(col(start),rowOf(start)),target:map(end,0),sel:null};
  }
  const x=1+Math.floor(rng()*6);
  const black=at(x,0),white=at(x,2),target=at(x,1);
  const starts=ray(target,white,black).filter(i=>!ray(i,white,-1).includes(black));
  return {black,white,queen:pick(starts,rng),target,sel:null};
}
function chessPiece(black,queen){
  const head=queen?'<path d="M11 34L5 13L15 20L17 9L23 17L30 9L32 20L41 13L35 34Z"/><circle cx="23" cy="14" r="2.4" fill="#f0bc41"/>':
    '<path d="M20 5H26V10H31V15H26V21H20V15H15V10H20Z"/><path d="M12 34L8 24Q6 14 23 20Q40 14 38 24L34 34Z"/>';
  return svg('0 0 46 46','<g stroke="#152a3c" stroke-width="2" stroke-linejoin="round" fill="'+(black?'#17364b':'#fffef3')+'">'+head+
    '<path d="M11 31H35L38 39Q23 43 8 39Z"/><path d="M12 28H34M13 36H33" stroke="'+(black?'#fbca62':'#94501c')+'"/></g>');
}
export function chess(ctx) {
  const {t,num,rng}=ctx;
  return board(ctx,'chess',()=>chessDeal(rng,ctx.level),(s,change)=>{
    const moves=chessMoves(s,s.sel);
    function choose(i){
      change(()=>{
        if([s.white,s.queen].includes(i)){
          s.sel=i===s.sel?null:i;
          return {};
        }
        if(!moves.includes(i))return {skip:true};
        const piece=s.sel===s.queen?'queen':'white';
        if(checkmate({...s,[piece]:i})){s[piece]=i;s.sel=null;return {win:true};}
        s.sel=null;
        return {assist:'miss',note:t(['شاه هنوز راه فرار دارد.','No mate yet. Try another square.'])};
      });
    }
    const view=tiles(8,range(64).map(i=>{
      const label=i===s.black?['شاه سیاه','Black king']:i===s.white?['شاه سفید','White king']:
        i===s.queen?['وزیر','Queen']:['خانه','Square'];
      const shape=i===s.black||i===s.white||i===s.queen?chessPiece(i===s.black,i===s.queen):'';
      const cls='pl-check '+((rowOf(i)+i)%2?'pl-tan ':'')+(s.sel===i?'pl-chosen':moves.includes(i)?'pl-move':'');
      return key(shape,()=>choose(i),cls,t(label)+' '+String.fromCharCode(65+col(i))+num(8-rowOf(i)),
        i!==s.white&&i!==s.queen&&!moves.includes(i));
    }));
    return {view:box('chessboard',view),prompt:t(s.sel==null?['با یک حرکت مات کنید. سفید بازی می‌کند.','White to play. Find mate in one.']:
      ['یک خانهٔ نقطه‌دار را بزنید.','Tap a dotted square.']),hint:()=>choose(s.sel!==s.queen?s.queen:s.target)};
  });
}

export function raceMoves(pieces,dice){
  const options=[];
  dice.forEach((d,k)=>pieces.forEach((v,i)=>{
    if(v && (d<=i+1 || !pieces.slice(i+1).some(Boolean)))options.push([k,i]);
  }));
  return options;
}
export function raceStep(pieces,i,d){
  pieces[i]--;
  if(i>=d)pieces[i-d]++;
}
function diceRoll(rng){return [1+Math.floor(rng()*6),1+Math.floor(rng()*6)];}
export function gammon(ctx) {
  const {t,num,rng,level}=ctx;
  function deal(random=rng){
    const pieces=[0,0,1,1,1,1];
    for(let i=0;i<Math.min(8,Math.floor(level/2),3+Math.floor(level/4));i++)pieces[2+i%4]++;
    return {you:pieces,other:pieces.slice(),dice:diceRoll(random),sel:null,over:false};
  }
  return board(ctx,'gammon',deal,(s,change,nextDraw)=>{
    function turn(){
      const moves=raceMoves(s.you,s.dice);
      function choose(k,i) {
        change(()=>{
          if(!moves.some(([a,b])=>a===k&&i===b))return {skip:true};
          raceStep(s.you,i,s.dice.splice(k,1)[0]);
          s.sel=null;
          if(!s.you.some(Boolean))return {win:true};
          if(s.dice.length)return {};
          const their=diceRoll(nextDraw);
          for(const die of their) {
            if(!s.other.some(Boolean))break;
            const options=raceMoves(s.other,[die]);
            const j=options.find(([,where])=>where+1===die) || options.at(-1);
            raceStep(s.other,j[1],die);
          }
          s.dice=diceRoll(nextDraw);
          s.over=!s.other.some(Boolean);
          return {assist:s.over?'retry':null,note:s.over?t(['حریف رسید. تاس را دوباره بریزید.','Computer finished. Try another roll.']):
            t(['تاس حریف','Computer rolled'])+' '+their.map(num).join(' + '),cue:'turn'};
        });
      }
      const track=(values,other)=>tiles(6,values.map((v,i)=>{
        const active=moves.some(([k,j])=>j===i&&k===s.sel);
        const stack=[txt(num(i+1)),box('discs',range(v).map(()=>txt('')))];
        return other?box('point pl-other',stack):key(stack,()=>choose(s.sel,i),'pl-point',num(i+1)+' · '+num(v),!active||s.over);
      }));
      const dice=row(s.dice.map((d,k)=>key(num(d),()=>change(()=>{s.sel=k;},{select:true}),
        'pl-die '+(s.sel===k?'pl-chosen':''),null,s.over||!moves.some(([index])=>index===k))));
      const pips=a=>num(a.reduce((n,v,i)=>n+v*(i+1),0));
      const view=box('race',t(ctx.guests?.seats[1]||['حریف','Computer'])+' · '+pips(s.other),track(s.other,true),
        row('←',t(['خانه','Home'])),track(s.you,false),t(['شما','You'])+' · '+pips(s.you),dice);
      const hint=()=>{const [k,i]=moves.find(([k,i])=>s.dice[k]===i+1)||moves.at(-1);choose(k,i);};
      return {view,hint:!s.over&&hint,actions:s.over&&key(t(['بازی تازه','New game']),()=>{if(ctx.ease?.())return;change(()=>{Object.assign(s,deal(nextDraw));});},'pl-action'),prompt:t(s.over?['یک حرکت برگردید.','Undo to try again.']:s.sel==null?
        ['تاس را انتخاب کنید.','Choose a die. Move all your pieces off the left end.']:['ستونی را بزنید.','Choose a highlighted stack.'])};
    }
    return turn();
  });
}
