import { h } from './ui.js';
import { createGarden, gardenHint, gardenSwap, remixGarden, resizeGarden } from './shiraz-engine.js';

const names = [
  ['انار','Pomegranate'],['گلابی','Pear'],['قوری','Teapot'],
  ['گل زعفران','Saffron crocus'],['بته جقه','Paisley'],['ماهی قرمز','Goldfish'],
];
const bonuses = {
  line:['یک ردیف کامل!','Line sweep!'],
  color:['همهٔ هم‌رنگ‌ها!','Color sweep!'],
  burst:['شکوفه‌ها!','Garden burst!'],
};
const treats = [
  ['دانه‌های انار','Ruby seeds'],['گلابی شیرین','Sweet pears'],['وقت چای','Tea time'],
  ['زعفران','Saffron'],['گل طلایی','Golden stars'],['موج آبی','Splash'],
];
const arrows = {ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]};

export function shiraz(ctx) {
  const {root,level,num,t,win,save,rng} = ctx;
  const old = ctx.state?.id==='shiraz' && ctx.state.level===level ? ctx.state : null;
  let s = old?.s || createGarden(level,rng);
  let cols,rows,pieces,toastTimer;
  let history = old?.history?.slice() || [], hint = old?.hint, selected = null;
  let busy = false, left = false, drag, suppressClick = false, pending;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const waiting = new Set();
  const summary = h('b',{dir:'ltr'}), score = h('b',{dir:'ltr'});
  const fill = h('span');
  const meter = h('div',{class:'shz-meter'},
    h('div',{},t(['گردآوری','Collected']),summary),
    h('div',{},t(['امتیاز','Score']),score),
    h('div',{class:'shz-track','aria-hidden':'true'},fill));
  const status = h('p',{role:'status',class:'shz-status'});
  const action = (title,cls,onClick)=>h('button',{type:'button',class:'shz-'+cls,onClick},t(title));
  const undo = action(['برگردان','Undo'],'undo',()=>{
    if(drag||!history.length||busy&&!pending)return;
    cancelTransition();
    s=history.pop();
    ctx.assist?.('undo');
    reset(t(['برگشتیم.','Move undone.']));
  });
  const mix = action(['بُر بزن','Shuffle'],'mix',()=>{
    pending?.();
    if(busy||drag)return;
    remember();
    s=remixGarden(s);
    reset(t(['امتیازتان محفوظ است.','Shuffled. Score kept.']));
    pieces.forEach((p,i)=>animate(p.firstChild,[{transform:'scale(.35) rotate(-20deg)'},{transform:'none'}],220,i%cols*18));
  });
  const help = action(['راهنما','Hint'],'hint',()=>{
    pending?.();
    if(busy||drag)return;
    if(hint)return swap(...hint);
    ctx.assist?.('hint');
    selected=null;
    hint=gardenHint(s);
    if(!hint)return mix.click();
    persist();
    showChoice();
  });
  const size=action(['اندازه','Size'],'size',()=>{
    pending?.();
    if(busy||drag)return;
    remember();
    s=resizeGarden(s,cols===9?6:9);
    reset(s.cols===9 ? t(['باغ بزرگ · ۹ × ۹','Full garden · 9 × 9']) : t(['مهره‌های بزرگ · ۶ × ۷','Larger pieces · 6 × 7']));
  });
  const makePiece=(_,i)=>h('button',{
    type:'button',class:'shz-piece','data-index':i,tabindex:i===0?0:-1,
    onClick:e=>{
      if(suppressClick&&e.detail)return;
      if(busy)return pending?.();
      activate(i);
    },
    onKeydown:e=>{
      if(busy){if(e.key==='Escape')pending?.();return;}
      if(e.key==='Escape'){clearChoice();return;}
      const step=arrows[e.key];
      if(!step)return;
      e.preventDefault();
      const next=neighbor(i,...step);
      if(next!=null)pieces[next].focus({preventScroll:true});
    },
    onFocus:()=>{for(const p of pieces)p.tabIndex=p===pieces[i]?0:-1;},
  },h('span',{'aria-hidden':'true'}));
  const grid=h('div',{class:'shz-grid',dir:'ltr',role:'group','aria-label':t(['باغ شیراز','Shiraz Garden'])});
  const panel=h('div',{class:'shiraz','data-game':'shiraz'},h('div',{class:'shz-board'},meter,grid),
    status,h('div',{class:'shz-actions'},undo,mix,size,help));
  root.replaceChildren(panel);

  function arrange(){
    cols=s.cols;rows=s.rows;
    pieces=s.tiles.map(makePiece);
    panel.dataset.cols=cols;
    grid.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
    grid.replaceChildren(...pieces);
    const title=t(cols===9?['مهره‌های بزرگ‌تر، ۶ در ۷','Larger pieces, 6 by 7']:['باغ بزرگ، ۹ در ۹','Full board, 9 by 9']);
    size.title=title;
    size.textContent=cols===9?num(6)+'×'+num(7):num(9)+'×'+num(9);
    size.setAttribute('aria-label',size.textContent+' · '+title);
    size.dir='ltr';
  }
  function remember(){history=[...history.slice(-29),s];}
  function persist(){save({id:'shiraz',level,s,history:history.slice(),hint});}
  function neighbor(i,dx,dy){
    const x=i%cols+dx, y=Math.floor(i/cols)+dy;
    return x>=0&&y>=0&&x<cols&&y<rows ? y*cols+x : null;
  }
  function paint(tiles){
    tiles.forEach((kind,i)=>{
      const cell=pieces[i];
      if(cell.dataset.kind===String(kind))return;
      cell.dataset.kind=kind;
      const y=num(Math.floor(i/cols)+1), x=num(1+i%cols);
      cell.setAttribute('aria-label',t(names[kind])+' · '+t(['ردیف '+y+'، ستون '+x,'Row '+y+', column '+x]));
    });
  }
  function metrics(count,points){
    summary.textContent=num(Math.min(s.goal,count))+' / '+num(s.goal);
    score.textContent=num(points);
    fill.style.width=Math.min(100,100*count/s.goal)+'%';
  }
  function showChoice(note){
    clearTimeout(toastTimer);
    status.classList.remove('shz-toast');
    pieces.forEach((p,i)=>{
      p.setAttribute('aria-pressed',String(selected===i));
      p.classList.toggle('shz-mark',!!hint?.includes(i));
    });
    help.textContent=t(hint?['انجام بده','Play hint']:['راهنما','Hint']);
    status.textContent=note||t(hint ? ['دو مهرهٔ درخشان را جابه‌جا کنید.','Swap the two glowing pieces.']
      : selected!=null ? ['یکی از همسایه‌ها را بزنید.','Tap a neighbor to swap.']
      : ['سه‌تا را ردیف کنید. عجله نکنید.','Match 3 in a row. Take your time.']);
  }
  function clearChoice(note){
    const hadHint=!!hint;
    selected=null;hint=null;
    if(hadHint)persist();
    showChoice(note);
  }
  function refresh(note){
    if(cols!==s.cols)arrange();
    paint(s.tiles);metrics(s.collected,s.score);
    undo.disabled=!history.length;
    showChoice(note);
  }
  function reset(note){
    selected=null;hint=null;
    persist();refresh(note);
  }
  function activate(i){
    if(selected==null){
      selected=i;
      if(hint&&!hint.includes(i)){hint=null;persist();}
      showChoice();return;
    }
    if(selected===i)return clearChoice();
    if(Math.abs(selected%cols-i%cols)+Math.abs(Math.floor(selected/cols)-Math.floor(i/cols))!==1){
      clearChoice();selected=i;showChoice();return;
    }
    swap(selected,i);
  }

  // The animation shows the move one wave at a time. The saved game already
  // contains the settled board if the player leaves while pieces are falling.
  function animate(node,frames,duration,delay=0){
    if(left||reduce.matches||!node.animate)return;
    const a=node.animate(frames,{duration,delay,easing:'ease-in-out',fill:'backwards'});
    waiting.add(a);
    return a.finished.catch(()=>{}).finally(()=>waiting.delete(a));
  }
  // A single live region doubles as a toast, keeping rewards clear of
  // both the playing field and the next tap. A cascade replaces its last line.
  function toast(label,points,kind){
    clearTimeout(toastTimer);
    status.classList.add('shz-toast');
    status.replaceChildren(h('i',{'aria-hidden':'true','data-treat':kind}),
      h('span',{},label),h('b',{dir:'ltr'},'+'+num(points)));
    animate(status,[{transform:'translateY(5px) scale(.94)'},{transform:'none'}],165);
    toastTimer=setTimeout(()=>{if(!left&&!busy)showChoice();},2150);
  }
  // Each open fruit is split on its own painted seam. The flower sheds
  // petals, and the fish dives through a spray of water.
  function reveal(piece,delay,duration){
    const kind=+piece.dataset.kind;
    const layer=h('i',{class:'shz-reward','aria-hidden':'true'});
    piece.append(layer);
    piece.classList.add('shz-open');
    const fruit=kind<2;
    const split=kind===0?'59% 0,42% 100%':'56% 0,45% 100%';
    const images=fruit?[-1,1]:[0];
    for(const side of images){
      const part=h('i',{'data-treat':kind});
      if(side)part.style.clipPath='polygon('+(side<0?'0 0,'+split+',0 100%':'100% 0,'+split+',100% 100%')+')';
      layer.append(part);
      const out=side?'translateX('+(side*5)+'%) rotate('+(side*5)+'deg)':'rotate('+(kind===4?45:0)+'deg)';
      const start=kind===4?'rotate(-75deg)':kind===5?'translateY(15%)':'rotate(0deg)';
      animate(part,[
        {transform:start+' scale(.52)',opacity:0},
        {transform:'scale(1.05)',opacity:1,offset:.19},
        {transform:out+' scale(1.03)',opacity:1,offset:.79},
        {transform:out+' translateY(-15%) scale(.53)',opacity:0},
      ],duration-60,delay+60);
    }
    animate(piece.firstChild,[
      {transform:'none',opacity:1},{transform:['scale(1.08)','scale(1.08)','rotate(-35deg)','scale(1.2)','rotate(40deg)','translateY(-22%) rotate(-22deg)'][kind],offset:.13,opacity:1},
      {transform:'scale(.65)',opacity:0,offset:.25},{opacity:0},
    ],duration,delay);
    for(let n=0;n<5;n++){
      const angle=2*Math.PI*(n+.3)/5, x=Math.cos(angle)*piece.clientWidth*.62, y=Math.sin(angle)*piece.clientHeight*.6;
      const drop=h('i',{class:'shz-drop'});
      layer.append(drop);
      animate(drop,[{opacity:0,transform:'none'},{opacity:1,transform:'translate('+x+'px,'+(y-6)+'px) rotate('+n*74+'deg)',offset:.57},
        {opacity:0,transform:'translate('+1.18*x+'px,'+(y+4)+'px) scale(.35)'}],duration*.69,delay+duration*.26);
    }
    return animate(layer,[{opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.92},{opacity:0}],duration,delay);
  }
  function waveLabel(w,index,kind){
    const title=w.bonus?t(bonuses[w.bonus]):t(treats[kind]);
    return index?title+' ×'+num(index+1):title;
  }
  // A tap settles the current cascade without starting a second move.
  // Undo can also interrupt it. Old animation callbacks must never repaint
  // a restored board or award a canceled win.
  function cancelTransition(){
    if(!pending)return;
    pending=null;
    for(const a of waiting)a.cancel();
    for(const p of grid.querySelectorAll('.shz-open')){
      p.querySelector('.shz-reward')?.remove();
      p.classList.remove('shz-open');
    }
    grid.removeAttribute('aria-busy');
    busy=false;
  }
  async function transition(i,j,result,before,finish){
    const a=pieces[i],b=pieces[j],dx=b.offsetLeft-a.offsetLeft,dy=b.offsetTop-a.offsetTop;
    const slide=(node,x,y)=>{
      const across={transform:'translate('+x+'px,'+y+'px) scale(1.08)'};
      const start={transform:'none'};
      return animate(node.firstChild,result?[start,across]:[start,across,start],result?172:312);
    };
    await Promise.all([slide(a,dx,dy),slide(b,-dx,-dy)]);
    if(left||pending!==finish||!result)return;
    const tiles=before.tiles.slice();
    [tiles[i],tiles[j]]=[tiles[j],tiles[i]];
    paint(tiles);
    let count=before.collected,points=before.score;
    const dyRow=pieces[cols].offsetTop-pieces[0].offsetTop;
    for(const [index,w] of result.waves.entries()){
      const kind=+pieces[w.cleared[0]].dataset.kind;
      toast(waveLabel(w,index,kind),w.points,kind);
      const duration=index?482:594;
      await Promise.all(w.cleared.map((k,n)=>reveal(pieces[k],Math.min(n,5)*12,duration)));
      if(left||pending!==finish)return;
      for(const k of w.cleared){
        pieces[k].lastChild.remove();
        pieces[k].classList.remove('shz-open');
      }
      count+=w.cleared.length;points+=w.points;
      paint(w.tiles);metrics(count,points);
      await Promise.all(w.from.map((source,k)=>{
        if(source===k)return;
        const distance=(source-k)/cols;
        return animate(pieces[k].firstChild,[
          {transform:'translateY('+distance*dyRow+'px)'},
          {transform:'translateY(2px)',offset:.85},{transform:'none'},
        ],Math.min(390,185+Math.abs(distance)*36));
      }));
      if(left||pending!==finish)return;
    }
  }
  async function swap(i,j){
    if(busy)return;
    busy=true;
    const before=s,result=gardenSwap(s,i,j);
    const hadHint=hint;
    hint=null;selected=null;
    if(result){
      remember();s=result.state;
      persist();
    }else if(hadHint)persist();
    showChoice();
    grid.setAttribute('aria-busy','true');
    undo.disabled=!history.length;
    function finish(){
      if(left||pending!==finish)return;
      cancelTransition();
      settle(result,before,i,j);
    }
    pending=finish;
    if(!reduce.matches)await transition(i,j,result,before,finish);
    finish();
  }
  function settle(result,before,i,j){
    if(!result){
      refresh(t(['این بار نشد. دوباره امتحان کنید.','No match. Try another pair.']));
      return;
    }
    const n=result.waves.length,first=result.waves[0],k=first.cleared[0];
    const kind=before.tiles[k===i?j:k===j?i:k];
    refresh();
    const title=result.remixed?t(['چیدمان تازه','Fresh board']):n>1?t(['آبشار','Cascade'])+' ×'+num(n):waveLabel(first,0,kind);
    toast(title,s.score-before.score,kind);
    if(s.collected>=s.goal){busy=true;win({score:s.score,moves:s.moves});}
  }

  // Swipes select just the first neighbor in the dominant direction. Keeping
  // tap selection separate makes a slight tremor harmless.
  grid.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    suppressClick=busy;
    if(busy)return pending?.();
    const p=e.target.closest('.shz-piece');
    if(!p)return;
    drag={p,i:+p.dataset.index,id:e.pointerId,x:e.clientX,y:e.clientY};
    p.setPointerCapture(e.pointerId);
  });
  function direction(e){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    return Math.abs(dx)>Math.abs(dy)?[dx,0]:[0,dy];
  }
  grid.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId||busy||reduce.matches)return;
    const [x,y]=direction(e),p=drag.p,limit=p.offsetWidth*.48;
    const clamp=v=>Math.min(limit,Math.max(-limit,v));
    if(Math.abs(x+y)>8){
      p.style.zIndex=2;
      p.firstChild.style.transform='translate('+clamp(x)+'px,'+clamp(y)+'px)';
    }
  });
  function release(e){
    if(drag?.id!==e.pointerId)return;
    const {i,p}=drag, [x,y]=direction(e);
    drag=null;
    p.style.zIndex='';p.firstChild.style.transform='';
    if(e.type!=='pointerup'||Math.abs(x+y)<Math.max(15,p.offsetWidth*.32))return;
    suppressClick=true;
    const j=neighbor(i,Math.sign(x),Math.sign(y));
    if(j!=null)swap(i,j);
  }
  grid.addEventListener('pointerup',release);
  grid.addEventListener('pointercancel',release);
  grid.addEventListener('lostpointercapture',release);
  refresh();
  if(s.collected>=s.goal){
    busy=true;win({score:s.score,moves:s.moves});
  }
  return ()=>{left=true;cancelTransition();clearTimeout(toastTimer);for(const a of waiting)a.cancel();};
}
