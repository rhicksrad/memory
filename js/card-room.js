import { h } from './ui.js';
import { glyph } from './tiles.js';
import { WASTE, HOME, banked, cardHint, destinations, foundation, klondikeDeal, playCard, points, rank, solveDeal, suit } from './klondike.js';

const marks=['♥','♣','♦','♠'];
const names=[['دل','hearts'],['گشنیز','clubs'],['خشت','diamonds'],['پیک','spades']];
const face=(c,num)=>({1:'A',11:'J',12:'Q',13:'K'})[rank(c)] || num(rank(c));
const label=(c,ctx)=>face(c,ctx.num)+' '+ctx.t(names[suit(c)]);
const pipLayout=['','4','17','147','0268','02468','023568','023568a','023568ab','0235684cd','023568abcd'];
// The numbered pips are printed separately from the large corner index.
// Keeping the index in one row lets the top of a fanned card remain legible.
function pips(c) {
  const r=rank(c);
  if(r>10) return h('span',{class:'pl-court pl-court'+r});
  const node=h('span',{class:'pl-pips pl-dots'+r});
  for (const location of pipLayout[r]) {
    const i=parseInt(location,16);
    const [x,y]=i<9?[i%3,Math.floor(i/3)]:[[1,.5],[1,1.5],[0,1],[2,1]][i-10];
    const realY=r>=9 && (i===3||i===5)?.66:r>=9 && i>=12?1.34:y;
    const pos=h('i',{'data-suit':marks[suit(c)],style:{left:(x*32+18)+'%',top:(11+realY*39)+'%'}});
    if(realY>1)pos.className='pl-inverted';
    node.append(pos);
  }
  return node;
}
export function playingCard(c,{num},covered=false) {
  return h('span',{class:'pl-card pl-face pl-s'+suit(c),dir:'ltr','aria-hidden':'true'},
    h('b',{class:'pl-index'},face(c,num),h('i',{},marks[suit(c)])),!covered&&pips(c));
}
const back=()=>h('span',{class:'pl-back','aria-hidden':'true'});
const slot=(i,title)=>h('span',{class:'kl-slot','aria-hidden':'true'},i==null?title:marks[i]);
const metric=(name,value,cls)=>h('span',{class:'pl-metric '+cls},h('span',{},name),h('b',{dir:'ltr'},value));
export const ribbon=(...metrics)=>h('div',{class:'pl-ribbon'},metrics.map(args=>metric(...args)));

function control(child,action,cls,name,disabled=false) {
  return h('button',{type:'button',class:'pl-btn '+cls,onClick:action,'aria-label':name,disabled},child);
}

// Pointer capture stays on the board. Release on a legal column or suit,
// including the exposed upper part of a card. Regular taps still work.
export function dragCards(root,commit) {
  let drag, ignore;
  function start(event) {
    if(!event.isPrimary || event.button!==0)return;
    const node=event.target.closest('[data-from]');
    if(!node)return;
    const i=+node.dataset.from,j=+node.dataset.index;
    drag={id:event.pointerId,node,i,j,x:event.clientX,y:event.clientY};
  }
  function move(e) {
    if(!drag || drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.nodes) {
      if(Math.hypot(dx,dy)<7)return;
      root.setPointerCapture(e.pointerId);
      const column=drag.node.closest('.pl-column');
      // The head can move even when none of its followers can move alone.
      drag.nodes=[drag.node];
      if(column)for(let n=drag.node.nextElementSibling;n;n=n.nextElementSibling)drag.nodes.push(n);
      for(const node of drag.nodes)node.classList.add('kl-lift');
      root.classList.add('kl-dragging');
      for(const area of root.querySelectorAll('[data-target]')){
        if(drag.node.dataset.options.split(' ').includes(area.dataset.target))area.classList.add('kl-aim');
      }
    }
    for(const node of drag.nodes)node.style.translate=dx+'px '+dy+'px';
  }
  function end(e) {
    if(!drag || (e && drag.id!==e.pointerId))return;
    const {nodes,i,j}=drag;
    drag=null;
    if(!nodes)return;
    const target=e && document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-target]');
    for(const node of nodes){node.style.translate='';node.classList.remove('kl-lift');}
    root.classList.remove('kl-dragging');
    for(const node of root.querySelectorAll('.kl-aim'))node.classList.remove('kl-aim');
    if(e?.type==='pointerup') {
      ignore=e.pointerId;
      if(target && root.contains(target))commit([i,j,+target.dataset.target]);
    }
  }
  function click(e) {
    if(ignore!=null && e.detail && (e.pointerId==null||e.pointerId===ignore)){
      e.stopImmediatePropagation();
      e.preventDefault();
    }
    ignore=null;
  }
  const down=e=>{ignore=null;start(e);};
  const events={pointerdown:down,pointermove:move,pointerup:end,pointercancel:end,lostpointercapture:end,click};
  for(const [type,fn] of Object.entries(events))root.addEventListener(type,fn,true);
  return ()=>{end();for(const [type,fn] of Object.entries(events))root.removeEventListener(type,fn,true);};
}

export function solitaireTable(ctx) {
  const {root,t,num,level,rng}=ctx;
  const old=ctx.state?.s?.hidden && ctx.state.level===level ? ctx.state : null;
  let s=old ? structuredClone(old.s) : klondikeDeal(level,rng);
  let history=old?.history.slice() || [],forward=old?.forward?.slice() || [];
  let selected,notice,backTo,ended=false;
  const title=t(['دسته را بزنید یا ورق‌ها را جابه‌جا کنید.','Tap the deck or move a card.']);
  const save=()=>ctx.save({id:'solitaire',level,s:structuredClone(s),history:history.slice(),forward:forward.slice()});
  function commit(move,help=false){
    if(ended || !move)return;
    backTo=null;
    const prev=structuredClone(s);
    selected=null;
    if(!playCard(s,move)){
      notice=t(['رنگ مخالف و یک شماره بالاتر را پیدا کنید.','Choose the opposite color, one rank higher.']);
      render();
      return;
    }
    history=[...history.slice(-159),prev];
    forward=[];
    if(help)ctx.assist?.('hint');
    notice=move==='draw' && !s.waste.length?t(['دسته دوباره آماده شد.','Deck turned over.']):null;
    ended=banked(s)===52;
    save();
    render();
    if(ended)ctx.win({score:points(s),moves:s.moves});
  }
  function rewind(undo,count=1){
    if(ended)return;
    const a=undo?history:forward,b=undo?forward:history;
    if(!a.length)return;
    if(undo)ctx.assist?.('undo');
    while(count-->0 && a.length){
      b.push(s);
      s=a.pop();
    }
    notice=selected=backTo=null;
    save();
    render();
  }
  function tap(i,j) {
    backTo=null;
    if(selected){
      const [from,k]=selected;
      if(destinations(s,from,k).includes(i))return commit([from,k,i]);
      selected=null;
      if(i===from&&k===j){notice=null;render();return;}
    }
    const opts=destinations(s,i,j);
    if(opts.length===1 || opts[0]>=HOME)return commit([i,j,opts[0]]);
    if(opts.length){
      selected=[i,j];
      notice=t(['یکی از جاهای طلایی را بزنید.','Choose a gold destination.']);
    } else {
      notice=t(['راهی نیست. ورق دیگری را امتحان کنید.','No move there. Try another card.']);
    }
    render();
  }
  function render(){
    const choices=selected?destinations(s,...selected):[];
    const area=(node,i)=>{
      node.dataset.target=i;
      if(choices.includes(i))node.classList.add('kl-drop');
      return node;
    };
    function tile(i,j,c,covered=false){
      const opts=destinations(s,i,j);
      const hint=opts[0]>=HOME;
      const raised=selected?.[0]===i && j>=selected[1];
      const where=i===WASTE?t(['ورق رو','Drawn card']):i<HOME?t(['ستون ','Column '])+num(i+1):t(['خانه','Foundation']);
      const node=control(playingCard(c,ctx,covered),()=>tap(i,j),
        'kl-tile'+(hint?' kl-bank':'')+(raised?' kl-chosen':''),label(c,ctx)+' · '+where);
      if(opts.length)Object.assign(node.dataset,{from:i,index:j,options:opts.join(' ')});
      return node;
    }
    const n=s.pack.length;
    const stock=control(n?[back(),h('b',{class:'kl-count'},num(n))]:s.waste.length?glyph('again'):slot(null,'✓'),
      ()=>commit('draw'),'kl-stock pl-start pl-first'+(n?' kl-full':''),
      n?t(['کشیدن ورق','Draw a card'])+' · '+num(n):t(['برگرداندن دسته','Turn the deck over']),!n&&!s.waste.length);
    const waste=h('div',{class:'pl-stock kl-waste'},s.waste.length?tile(WASTE,s.waste.length-1,s.waste.at(-1)):slot(null,''));
    const home=s.home.map((v,i)=>area(h('div',{class:'pl-home'},v?tile(HOME+i,0,foundation(s,i)):
      control(slot(i),()=>tap(HOME+i,0),'kl-empty',t(names[i])+' · A',!choices.includes(HOME+i))),HOME+i));
    const rack=h('div',{class:'kl-rack',dir:'ltr'},stock,waste,h('span'),home);
    const columns=s.stacks.map((cards,i)=>{
      const hidden=s.hidden[i];
      const stack=cards.map((c,j)=>j<hidden?back():tile(i,j,c,j!==cards.length-1));
      const c=h('div',{class:'pl-column'},stack.length?stack:control(slot(null,'K'),()=>tap(i,0),'kl-empty',t(['شاه','King']),!choices.includes(i)));
      c.style.setProperty('--down',hidden);
      c.style.setProperty('--up',Math.max(1,cards.length-hidden-1));
      return area(c,i);
    });
    const flat=h('div',{class:'pl-tiles kl-table',dir:'ltr'},columns);
    const board=h('div',{class:'pl-felt kl-felt'},rack,flat);
    const clear=!s.hidden.some(Boolean)&&!s.pack.length&&!s.waste.length&&!ended;
    const finish=()=>{
      const path=solveDeal(s);
      if(!path)return;
      // Settle once so there is just one DOM update, one save, one win.
      for(const step of path)playCard(s,step);
      ended=true;
      selected=null;
      render();
      ctx.win({score:points(s),moves:s.moves});
    };
    const ask=()=>{
      if(backTo)return rewind(true,backTo);
      const move=cardHint(s);
      if(move)return commit(move,true);
      const last=history.findLastIndex(prev=>solveDeal(prev));
      if(last>=0)backTo=history.length-last;
      notice=backTo
        ? t(['برای رسیدن به راه حل، '+num(backTo)+' حرکت برگردیم؟','Go back '+num(backTo)+' moves to a winning path?'])
        : t(['راهی پیدا نشد. مسیر دیگری را امتحان کنید.','No hint found. Try another route.']);
      render();
    };
    const controls=h('div',{class:'pl-row'},
      control(t(['برگردان','Undo']),()=>rewind(true),'pl-undo',null,!history.length),
      control(t(['بازانجام','Redo']),()=>rewind(false),'kl-redo',null,!forward.length),
      ctx.decks && control([back(),t(['طرح','Deck'])],ctx.decks,'kl-deck',t(['طرح پشت ورق‌ها','Deck design'])),
      control(t(clear?['پایان','Finish']:backTo?['برگشت','Go back']:['راهنما','Hint']),clear?finish:ask,'pl-hint'));
    const visit=ctx.openCard && s.home.every(Boolean) && !clear && !ended && !notice;
    const text=visit ? control([h('img',{src:ctx.tea,alt:''}),
      t(['دو مهمان برای چای','Two guests for tea'])],ctx.openCard,'kl-surprise') :
      h('p',{class:'pl-prompt',role:'status'},notice || (clear?t(['همهٔ ورق‌ها آماده‌اند.','All cards are ready to go home.']):title));
    const metrics=ribbon([t(['امتیاز','Score']),num(points(s)),'pl-points'],
      [t(['حرکت','Moves']),num(s.moves),'pl-moves'],
      [t(['ورق‌ها','Cards']),num(banked(s))+' / '+num(52),'pl-banked'],
      [t(['بهترین','Best']),ctx.record?.score?num(ctx.record.score):'—','pl-best']);
    const wrap=h('div',{class:'pl-board pl-solitaire kl-board','data-game':'solitaire'},metrics,board,text,controls);
    wrap.inert=ended;
    root.replaceChildren(wrap);
  }
  render();
  const stop=dragCards(root,commit);
  return ()=>{ ended=true;stop(); };
}
