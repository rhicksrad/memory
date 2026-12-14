// A little card room and picture puzzles. Only JSON snapshots leave a board.
import { h } from './ui.js';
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
    const wrap=box('board pl-'+id,prompt,ui.view,controls);
    wrap.dataset.game=id;
    root.replaceChildren(wrap);
    const first=wrap.querySelector('.pl-start:enabled') || (id==='gammon' ? wrap.querySelector('.pl-die:enabled') : null) || hint || wrap.querySelector('button:enabled');
    first?.classList.add('pl-first');
    if (result || ui.done) {
      ended=true;
      wrap.inert=true;
      win();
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
    if (!options.select && !result.reject) history=[...history.slice(-19),before];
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
const face = (c,num)=> rank(c)===1?'A':num(rank(c));
const cardName=(c,{t,num})=> face(c,num)+' '+t(names[suit(c)]);
function card(c,{num}) {
  return h('span',{class:'pl-card pl-s'+suit(c),dir:'ltr'},txt(face(c,num)),txt(suits[suit(c)]));
}
const aim=(text)=>h('strong',{class:'pl-goal'},text);
const oppose=(x,y)=>suit(x)%2!==suit(y)%2;

export function cardDeal(kind,level,rng) {
  const spider=kind==='spider', free=kind==='freecell';
  const columns=spider ? 5 : 6;
  const n=Math.min(10,4+Math.floor(level/3));
  const stacks=range(columns).map(()=>[]), pack=[];
  if (spider && level>=6) {
    // Break three runs into progressively smaller bands. The three copies
    // of each band are on top of the next band, ready to join the heads.
    const count=Math.min(6,2+Math.floor(level/5));
    const cuts=[0,...mix(range(n-1).map(k=>k+1),rng).slice(0,count-1).sort((a,b)=>a-b),n];
    const run=range(n).reverse();
    for(let k=count-1;k>=0;k--){
      const band=run.slice(cuts[k],cuts[k+1]);
      for(let i=0;i<3;i++)stacks[k===0?i:3+(i+k)%2].push(...band);
    }
    return {n,stacks:mix(stacks,rng),pack,free:[],home:[],selected:null,cleared:0};
  }
  if (spider) {
    // Split three complete runs and put the last tail on another tail.
    // Unwinding those transfers always reconstructs a legal complete run.
    const tails=[];
    for (let i=0;i<3;i++) {
      const cut=1+Math.floor(rng()*(n-1));
      stacks[i]=range(n-cut).map(k=>n-k-1);
      tails.push(range(cut).reverse());
    }
    stacks[3].push(...tails[0],...tails[2]);
    stacks[4].push(...tails[1]);
    return {n,stacks:mix(stacks,rng),pack,free:[],home:[],selected:null,cleared:0};
  }
  if(level>=5) {
    // Put even cards in front of their predecessors in one suit. A free
    // cell or a reserved opposite-color support lets each pair unwind.
    const red=pick([0,2],rng)*13, dark=pick([1,3],rng)*13;
    const guards={}, blocked=stacks[0];
    blocked.push(dark,...range(n).reverse().map(i=>red+i));
    const obstacles=Math.min(4,Math.floor(level/5));
    for(let j=1;j<=obstacles;j++){
      const k=blocked.length-2*j;
      [blocked[k],blocked[k+1]]=[blocked[k+1],blocked[k]];
      guards[blocked[k+1]]=dark+2*j;
    }
    const supports=Object.values(guards);
    for(let r=n-1;r>=0;r--){
      if(r && (free||!supports.includes(dark+r)))stacks[5].push(dark+r);
      const columns=mix([1,2,3,4],rng);
      stacks[columns[0]].push(52-dark+r);
      if(!free && r%2===0)pack.push(26-red+r);
      else stacks[columns[1]].push(26-red+r);
    }
    if(!free)supports.forEach((c,i)=>stacks[i+1].push(c));
    const table=mix(stacks,rng);
    return {n,stacks:table,source:table.indexOf(blocked),guards,pack,free:free?[[],[]]:[],
      home:[0,0,0,0],selected:null,cleared:0};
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

function patience(ctx,kind) {
  const {t,num,level,rng}=ctx, spider=kind==='spider', free=kind==='freecell';
  return board(ctx,kind,()=>cardDeal(kind,level,rng),(s,change)=>{
    const cols=s.stacks.length;
    const piles=[...s.stacks,...s.free,s.pack], stock=piles.length-1;
    const selected=s.selected;
    const canHome=c=>!spider && c!=null && s.home[suit(c)]+1===rank(c);
    const fits=(a,b)=>rank(a)===rank(b)+1&&(spider||oppose(a,b));
    const canTake=(i,j)=>j===piles[i].length-1 || (spider && piles[i].slice(j+1).every((c,k)=>fits(piles[i][j+k],c)));
    const fitsDest=(from,j,to)=>from!==to && to!==stock && (to<cols
      ? (!piles[to].length || fits(piles[to].at(-1),piles[from][j]))
      : !piles[to].length);
    function act(i,j) {
      change(()=>{
        if (selected) {
          const [from,start]=selected;
          s.selected=null;
          if (from===i && start===j) return {};
          if (fitsDest(from,start,i)) {
            piles[i].push(...piles[from].splice(start));
            if (spider && piles[i].length>=s.n && piles[i].slice(-s.n).every((c,k)=>rank(c)===s.n-k)) {
              piles[i].splice(-s.n); s.cleared++;
              return {cue:'good',win:s.cleared===3};
            }
            return {};
          }
        }
        if(!piles[i].length || !canTake(i,j)) return {reject:true,assist:'miss',note:t(['ورق آزاد را بزنید.','Pick a free card.'])};
        const c=piles[i][j];
        if (canHome(c) && j===piles[i].length-1) {
          s.home[suit(c)]++;piles[i].pop();
          return {cue:'good',win:s.home.every(x=>x===s.n)};
        }
        if (i===stock) {
          s.pack.unshift(s.pack.pop());
          return {note:t(['ورق بعدی','Next card'])};
        }
        s.selected=[i,j];
        return {};
      });
    }
    const hand=(i,j,c)=>key(card(c,ctx),()=>act(i,j),
      [canHome(c)&&j===piles[i].length-1?'pl-ready pl-start':'', selected?.[0]===i&&j>=selected[1]?'pl-chosen':''].join(' '),
      cardName(c,ctx)+' · '+num(i+1),!canTake(i,j)&&!selected);
    const column=(cards,i)=> box('column', cards.length ? cards.map((c,j)=>hand(i,j,c))
      : key('+',()=>act(i,0),'pl-space',t(['خانهٔ خالی','Empty space']),!selected));
    const top=spider ? aim(t(['رشته‌ها','Runs'])+' '+num(s.cleared)+' / '+num(3)+' · '+num(s.n)+' → A')
      : row(!free&&box('stock',s.pack.length ? hand(stock,s.pack.length-1,s.pack.at(-1)) : txt('✓')),
        free&&s.free.map((a,i)=>column(a,cols+i)),
        s.home.map((n,i)=>box('home',n?card(13*i+n-1,ctx):txt(suits[i],'pl-s'+i))));
    const view=box('felt',top,tiles(cols,s.stacks.map(column)));
    const guard=s.guards?.[piles[s.source]?.at(-1)];
    function hint() {
      if(selected) {
        const [i,j]=selected;
        if(i===s.source && guard!=null) {
          const to=free?s.free.findIndex(p=>!p.length):s.stacks.findIndex(p=>p.at(-1)===guard);
          if(to>=0)return act(free?cols+to:to,free?0:s.stacks[to].length-1);
        }
        const destination=s.stacks.findIndex((dest,k)=>dest.length&&fitsDest(i,j,k));
        if(destination>=0)return act(destination,s.stacks[destination].length-1);
        return change(()=>{s.selected=null;},{select:true});
      }
      const ready=piles.findIndex(p=>canHome(p.at(-1)));
      if(ready>=0) return act(ready,piles[ready].length-1);
      if(guard!=null)return act(s.source,piles[s.source].length-1);
      if(!spider && s.pack.length) return act(stock,s.pack.length-1);
      const all=[];
      s.stacks.forEach((cards,i)=>cards.forEach((c,j)=>{
        if(!canTake(i,j))return;
        s.stacks.forEach((dest,k)=>{
          if(dest.length && fitsDest(i,j,k) && (!j || !fits(cards[j-1],c))) all.push([i,j,k]);
        });
      }));
      all.sort(([a,b,c],[d,e,f]) => Number(s.stacks[f].length+s.stacks[d].length-e===s.n) - Number(s.stacks[c].length+s.stacks[a].length-b===s.n));
      if(all.length) return change(()=>{
        const [i,j,k]=all[0];s.selected=[i,j];
        return {note:t(['ستون '+num(k+1)+' از چپ را بزنید.','Tap column '+num(k+1)+' from the left.'])};
      },{select:true});
      return change(()=>({reject:true,note:t(['از برگردان برای عوض کردن مسیر استفاده کنید.','Undo a move to try another route.'])}));
    }
    return {view,hint,prompt:t(selected ? ['ستون مقصد را بزنید.','Tap a destination column.']
      : spider?['از عدد بزرگ تا آس بچینید.','Build three runs down to the ace.']
      : guard!=null&&!piles.some(p=>canHome(p.at(-1))) ?
        (free?['یک ورق را در خانهٔ آزاد بگذارید.','Park a card in a free space.']:
          ['یک ورق را روی رنگ مخالف بگذارید.','Move a card onto the opposite color.'])
      : ['ورق‌های طلایی را به خانه ببرید.','Tap gold-edged cards to bring them home.'])};
  });
}
export const solitaire=ctx=>patience(ctx,'solitaire');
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
    return {view,hint,prompt:sel==null?t(['دو عدد با جمع ده پیدا کنید.','Clear the pyramid in pairs of ten.'])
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
export function heartsPossible(s,limit) {
  if(s.score[0]>limit)return false;
  if(!s.hands[0].length)return true;
  const start={hands:s.hands.map(h=>h.slice()),lead:s.lead,score:s.score.slice(),table:[]};
  advance(start,false);
  return legalTrick(start.hands[0],start.table).some(c=>{
    const turn={...start,hands:start.hands.map(h=>h.slice()),score:start.score.slice(),table:start.table.slice()};
    takeTrick(turn,c,false);
    return heartsPossible(turn,limit);
  });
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
    if(trump||attempt===6||heartsPossible(s,limit))return {...s,n,minBid,limit};
  }
}
function tricks(ctx,id) {
  const {t,num,rng,level}=ctx, trump=id==='spades';
  const seats=[['شما','You'],['غرب','West'],['شمال','North'],['شرق','East']];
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
    const next=()=>change(()=>{s.table=[];advance(s,trump);},{cue:'turn'});
    const hand=tiles(Math.min(n,5),hands[0].map(c=>key(card(c,ctx),()=>play(c),'',cardName(c,ctx),!s.bid||full||!allowed.includes(c))));
    const trick=tiles(4,range(4).map(i=>{
      const move=table[i];
      return move?box('played'+(full&&move.p===s.lead?' pl-taken':''),t(seats[move.p]),card(move.card,ctx)):box('placeholder');
    }));
    const scoreboard=tiles(4,score.map((v,i)=>box('score',t(seats[i]),h('b',{},num(v)))));
    const bid=range(Math.min(4,n-minBid+1)).map(i=>key(num(i+minBid),()=>change(()=>{s.bid=i+minBid;})));
    return {view:box('felt',scoreboard,s.bid?trick:row(bid),hand),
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
    const view=box('felt',aim(t(['حریف','Computer'])+' · '+num(bot.length)),row(cardColor(pile.at(-1))),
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
      return key(open?blossom(v):'✦',()=>match(i),'pl-petal '+(done?'pl-found':open?'pl-up':''),
        open?t(['گل','Flower'])+' '+num(v+1):t(['کاشی','Tile'])+' '+num(i+1),done);
    }));
    return {view,hide:s.open.length===2?()=>{s.open=[];}:null,
      prompt:t(['گل‌های یکسان را پیدا کنید.','Find the matching flowers.'])+' '+num(s.found.length)+' / '+num(n),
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
      const choose=i=>change(()=>{
        if(s.selected==null||s.selected===i){s.selected=s.selected===i?null:i;return;}
        if((s.selected===start&&i===goal)||(s.selected===goal&&i===start)){
          s.selected=start;s.done=true;return {win:true};
        }
        s.selected=null;
        return {assist:'miss',note:t(['حرف اول و آخر را بزنید.','Try the first and last letters.'])};
      });
      const cells=tiles(n,grid.map((c,i)=>key(c,()=>choose(i),s.selected===i?'pl-chosen':
        s.done&&word.some((_,j)=>start+j*step===i)?'pl-ready':'')));
      cells.dir=view.dir;
      view.append(marker,cells);
      prompt=t(['واژه را در ردیف یا ستون پیدا کنید.','Find the word across or down.']);
      hint=()=>choose(s.selected==null?start:s.selected===start?goal:s.selected);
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
      if(jumble)view.append(picture);
      else {
        const feedback=s.tries.slice(-3).map(trial=>{
          const marks=grades(word,trial);
          return row(trial.map((c,i)=>h('span',{class:'pl-letter pl-mark'+marks[i]},c,
            h('small',{},['–','↔','✓'][marks[i]]))));
        });
        view.append(box('trials',feedback));
      }
      view.append(row(word.map((_,i)=>i<typed.length?
        key(answer[i],()=>change(()=>{typed.splice(i,1);}), 'pl-letter'):txt('_','pl-letter'))),
        tiles(5,deck.map((c,i)=>key(c,()=>choose(i),'',c,(jumble && typed.includes(i))||typed.length===word.length))));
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
const attire=['#ffbd2e','#3f78cf','#db5044','#127764','#8653bd'];
export function guest(i){
  const specs=Math.floor(i/3)%2,skin=['#f8ccaa','#d1926d','#fac6a0','#ae7354'][i%4];
  const hair=['#443244','#76533c','#423334','#e1d1ba'][i%4];
  return svg('0 0 100 104','<circle cx="50" cy="52" r="45" fill="#ffe4ad"/>'+
    '<path d="M19 78Q8 26 50 20Q92 25 81 78" fill="'+hair+'"/>'+
    '<path d="M10 103Q11 76 50 73Q89 76 90 103" fill="'+attire[3+(i>=6?1:0)]+'"/>'+
    '<path d="M32 78L50 94 69 78 50 83Z" fill="#fff7df"/>'+
    '<rect x="40" y="66" width="20" height="18" rx="7" fill="'+skin+'"/>'+
    '<ellipse cx="50" cy="50" rx="28" ry="29" fill="'+skin+'"/>'+
    '<path fill="'+hair+'" d="M20 49Q15 20 50 17Q83 19 81 47L64 33Q45 44 20 49"/>'+
    '<g fill="#45303c"><circle cx="38" cy="54" r="3"/><circle cx="62" cy="54" r="3"/></g>'+
    '<path d="M43 67Q50 74 57 67" fill="none" stroke="#843d39" stroke-width="2.5" stroke-linecap="round"/>'+
    (specs?'<g fill="none" stroke="#223e4a" stroke-width="2.8"><circle cx="37" cy="54" r="10"/><circle cx="63" cy="54" r="10"/><path d="M47 53H53"/></g>':'')+
    '<g transform="rotate(-5 50 30)" fill="'+attire[i%3]+'"><path d="M19 30Q29 -13 68 8L82 33Z"/>'+
    '<rect x="25" y="23" width="51" height="7" fill="#fff7df"/><rect x="9" y="29" width="82" height="8" rx="4"/></g>');
}
export function portraits(ctx) {
  const {t,rng,level}=ctx;
  const who=i=>[t(['کلاه '+hats[i%3][0],hats[i%3][1]+' hat']), t(i%6>=3?['با عینک','glasses']:['بدون عینک','no glasses']),
    t(['لباس '+shirts[+(i>=6)][0],shirts[+(i>=6)][1]+' shirt'])].join(' · ');
  return board(ctx,'portraits',()=>{
    const choices=mix(range(12),rng).slice(0,level>6?12:level>2?9:6);
    const answer=pick(choices,rng);
    const more=level>=18?2:level>=10?1:0;
    const queue=more?mix(choices.filter(i=>i!==answer),rng).slice(0,more):[];
    return {choices,answer,miss:[],queue,total:more+1};
  },(s,change)=>{
    function choose(i){
      change(()=>{
        if(i===s.answer){
          if(s.queue?.length){s.answer=s.queue.shift();s.miss=[];return {cue:'good'};}
          s.found=true;return {win:true};
        }
        s.miss.push(i);return {cue:'turn',assist:'miss'};
      });
    }
    return {view:tiles(s.choices.length>9?4:3,s.choices.map(i=>key(guest(i),()=>choose(i),'pl-guest '+(s.found&&i===s.answer?'pl-chosen':''),who(i),s.miss.includes(i)))),
      prompt:who(s.answer)+(s.total>1?' · '+ctx.num(s.total-s.queue.length)+' / '+ctx.num(s.total):''),hint:()=>choose(s.choices.find(i=>i!==s.answer&&!s.miss.includes(i))??s.answer)};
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
      const view=box('race',t(['حریف','Computer']),track(s.other,true),row('←',t(['خانه','Home'])),track(s.you,false),t(['شما','You']),dice);
      const hint=()=>{const [k,i]=moves.find(([k,i])=>s.dice[k]===i+1)||moves.at(-1);choose(k,i);};
      return {view,hint:!s.over&&hint,actions:s.over&&key(t(['بازی تازه','New game']),()=>{if(ctx.ease?.())return;change(()=>{Object.assign(s,deal(nextDraw));});},'pl-action'),prompt:t(s.over?['یک حرکت برگردید.','Undo to try again.']:s.sel==null?
        ['تاس را انتخاب کنید.','Choose a die. Move all your pieces off the left end.']:['ستونی را بزنید.','Choose a highlighted stack.'])};
    }
    return turn();
  });
}
