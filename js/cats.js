import {h} from './ui.js';

const range=n=>Array.from({length:n},(_,i)=>i);
const row=(i,n)=>Math.floor(i/n);
function adjacent(i,j,n,diagonal=false) {
  const x=Math.abs(i%n-j%n),y=Math.abs(row(i,n)-row(j,n));
  return diagonal?Math.max(x,y)<=1:x+y===1;
}
const totals=(cats,n,vertical)=>range(n).map(i=>cats.filter(c=>(vertical?c%n:row(c,n))===i).length);
function order(items,rng) {
  const list=items.slice();
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
export function catProblem(game,cats,spot) {
  const {houses,n,rows,cols}=game;
  if(houses.includes(spot))return 'house';
  const near=houses.filter(j=>adjacent(j,spot,n));
  if(near.length!==1)return 'near';
  if(cats.some(c=>adjacent(c,spot,n,true)))return 'touch';
  if(cats.some(c=>adjacent(c,near[0],n)))return 'taken';
  if(cats.filter(c=>row(c,n)===row(spot,n)).length>=rows[row(spot,n)])return 'row';
  if(cats.filter(c=>c%n===spot%n).length>=cols[spot%n])return 'col';
  return null;
}

// Try the four sides of each house. Stop as soon as a second solution appears.
export function catSolutions(game) {
  const {houses,n}=game, found=[];
  const visit=cats=>{
    if(found.length>1)return;
    if(cats.length===houses.length){found.push(cats);return;}
    const at=houses[cats.length];
    for(const spot of [at-n,at-1,at+1,at+n]){
      if(spot>=0 && spot<n*n && adjacent(at,spot,n) && !catProblem(game,cats,spot))
        visit([...cats,spot]);
    }
  };
  visit([]);
  return found;
}

export function catGarden(level,rng,adaptive=true){
  const n=adaptive&&level>=22?7:level>9?6:level>2?5:4;
  const size=n===7?8:level>18?7:level>9?6:level>5?5:level>2?4:3;
  const all=range(n*n);
  for(let attempt=0;attempt<50;attempt++){
    const cats=[],houses=[];
    for(const cat of order(all,rng)){
      if(houses.includes(cat)||houses.some(i=>adjacent(i,cat,n))||cats.some(i=>adjacent(i,cat,n,true)))continue;
      const house=order(all,rng).find(j=>!houses.includes(j)&&adjacent(j,cat,n)&&!cats.some(c=>adjacent(j,c,n)));
      if(house===undefined)continue;
      cats.push(cat);houses.push(house);
      if(cats.length===size)break;
    }
    if(cats.length<size)continue;
    const game={houses,n,rows:totals(cats,n,false),cols:totals(cats,n,true)};
    if(catSolutions(game).length===1)return game;
  }
  // Even a constant shuffle must yield one cat next to exactly one house.
  const [spots,homes]={
    4:[[15,13,3],[11,12,7]],
    5:[[9,17,24,10,20],[8,22,23,5,21]],
    6:[[11,13,34,15,31,2,0],[5,7,33,21,30,3,6]],
    7:[[0,2,4,6,42,44,46,48],[7,9,11,13,35,37,39,41]],
  }[n];
  const cats=spots.slice(0,size);
  return {houses:homes.slice(0,size),n,rows:totals(cats,n,false),cols:totals(cats,n,true)};
}

const notes={
  near:['کنار یک خانه، از بالا، پایین یا پهلو را بزنید.','Choose a spot beside just one house, above, below or to the side.'],
  touch:['بین گربه‌ها یک خانه فاصله بگذارید.','Leave a space between the cats, even diagonally.'],
  taken:['این خانه گربه دارد.','This house already has a cat.'],
  row:['این ردیف کامل است.','This row is full.'],
  col:['این ستون کامل است.','This column is full.'],
  repair:['یک گربه جابه‌جا شد تا راه باز شود.','One cat moved aside to make room.'],
};
function stamp(house){
  const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
  el.setAttribute('viewBox','0 0 60 60');
  el.setAttribute('aria-hidden','true');
  el.innerHTML=house?
    '<rect x="10" y="22" width="40" height="31" rx="4" fill="#ffebc6" stroke="#703033" stroke-width="3"/><path d="M5 28L30 6L55 28" stroke="#81292d" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="#d65442"/><path d="M22 53V40a8 8 0 1 1 16 0v13" fill="#773d34"/><circle cx="30" cy="21" r="4" fill="#ffe899"/>':
    '<path d="M8 31L9 6L23 16Q30 14 37 16L51 6L52 31Q55 54 30 54T8 31Z" fill="#ffbd56" stroke="#703523" stroke-width="3" stroke-linejoin="round"/><path stroke="#d47124" stroke-width="3" d="M24 17l1 6m5-7v9m6-8l-1 6"/><path fill="#fff1d2" d="M30 34Q50 34 42 48Q30 56 18 48Q10 34 30 34"/><g fill="#462322"><circle cx="20" cy="31" r="3"/><circle cx="40" cy="31" r="3"/><path d="M26 36h8l-4 5Z"/></g><path stroke="#703523" stroke-width="2" fill="none" d="M23 42q4 5 7-1q3 6 7 1M4 37l10 2M6 46l9-4M56 37l-10 2M54 46l-9-4"/>';
  return el;
}

export function cats(ctx){
  const {root,t,num,level,state,rng,save,sound,burst,win}=ctx;
  const game=catGarden(level,rng,ctx.adaptive), {houses,n,rows,cols}=game,answer=catSolutions(game)[0];
  const history=state?.history||[];
  let placed=state?.placed||[],note;
  function move(i,element,hint=false) {
    if(placed.includes(i)){
      history.push(placed);placed=placed.filter(c=>c!==i);
      note=hint?'repair':null;
      if(!hint)ctx.assist?.('undo');
      sound('undo');
    }else{
      note=catProblem(game,placed,i);
      if(note){if(!hint)ctx.assist?.('miss');return draw();}
      history.push(placed);placed=[...placed,i];
      sound('good');
      if(element){
        const r=element.getBoundingClientRect();
        burst(r.x+r.width/2,r.y+r.height/2,'spark');
      }
    }
    store();
  }
  function store(){
    if(history.length>24)history.shift();
    save({placed,history});
    draw();
    if(placed.length===houses.length)win();
  }
  function draw(){
    const grid=h('div',{class:'cat-grid',dir:'ltr',style:{'gridTemplateColumns':'26px repeat('+n+', minmax(0,1fr))'}});
    const clue=(v,count)=>h('span',{class:v===count?'met':''},num(v));
    const currentRows=totals(placed,n,false),currentCols=totals(placed,n,true);
    grid.append(h('span'),...cols.map((v,i)=>clue(v,currentCols[i])));
    for(let i=0;i<n*n;i++){
      const r=row(i,n), c=i%n;
      if(c===0)grid.append(clue(rows[r],currentRows[r]));
      const house=houses.includes(i),cat=placed.includes(i);
      const name=t(house?['خانه','House']:cat?['گربه','Cat']:['چمن','Grass']);
      const label=name+' · '+t(['ردیف ','Row '])+num(r+1)+t([' ستون ',' column '])+num(c+1);
      grid.append(h('button',{type:'button',class:house?'hut':cat?'kitten':'grass',
        'aria-label':label,disabled:house,onClick:e=>move(i,e.currentTarget)},house||cat?stamp(house):null));
    }
    root.replaceChildren(h('div',{class:'cat-garden'},
      h('p',{role:'status'},note?t(notes[note]):t(['کنار هر خانه یک گربه بگذارید.','Put a cat beside each house.'])+' '+num(placed.length)+' / '+num(houses.length)),
      grid,h('div',{class:'cat-controls'},
        h('button',{type:'button',disabled:!history.length,onClick:()=>{ctx.assist?.('undo');placed=history.pop();note=null;sound('undo');store();}},t(['برگردان','Undo'])),
        h('button',{type:'button',class:'primary cats-first',onClick:()=>{
          ctx.assist?.('hint');
          const wrong=placed.find(c=>!answer.includes(c));
          move(wrong??answer.find(c=>!placed.includes(c)),null,true);
        }},t(['راهنما','Hint'])))));
  }
  draw();
}
