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
  blocked:['برای یک خانه جایی نمانده است. یک گربه را بردارید یا راهنما را بزنید.','A house has no space left. Remove a cat or tap Hint.'],
};
// The house keeps its own coat color when a cat moves or a round resumes.
function stamp(house,index,home){
  const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
  el.setAttribute('viewBox','0 0 80 80');
  el.setAttribute('aria-hidden','true');
  const [coat,stripe,roof]=[
    ['#ffb649','#d06926','#bd4532'],['#d7dee6','#718094','#386c9d'],
    ['#ffefba','#b67248','#894f9c'],['#dfa383','#8b5041','#257b73'],
  ][index%4];
  el.innerHTML=house ? `
    <ellipse cx="40" cy="68" rx="36" ry="7" fill="#35623255"/>
    <path d="M51 26V10H62V33" fill="#d9ad7f" stroke="#694034" stroke-width="3"/>
    <path d="M49 9H64" stroke="#69352c" stroke-width="5" stroke-linecap="round"/>
    <path d="M12 37 40 13 68 37V68H12Z" fill="#ffebbc" stroke="#69352c" stroke-width="3"/>
    <path d="M13 49V38L40 14 67 38V49L40 27Z" fill="#cf9064" opacity=".7"/>
    <path d="M4 37 40 6 76 37 69 45 40 20 11 45Z" fill="${roof}" stroke="#5a332e" stroke-width="3" stroke-linejoin="round"/>
    <path d="M10 36 40 11 69 36" fill="none" stroke="#ffd68d" stroke-width="2.4"/>
    <circle cx="40" cy="32" r="5" fill="#ffc149" stroke="#995328" stroke-width="2"/>
    <path d="M27 68V55A13 13 0 0 1 53 55V68Z" fill="${home?'#ffd579':'#502d32'}" stroke="#733530" stroke-width="3"/>
    ${home?'<path d="M32 56 38 62 48 50" fill="none" stroke="#116954" stroke-width="5" stroke-linecap="round"/>':''}
    <g fill="#427535"><path d="M8 69Q1 52 14 63Q11 46 21 52L22 68Z"/><path d="M59 69Q57 45 68 59Q81 52 72 69Z"/></g>
    <g fill="#fff6bd"><circle cx="10" cy="58" r="3"/><circle cx="65" cy="56" r="3"/></g>` : `
    <ellipse cx="40" cy="67" rx="30" ry="7" fill="#8d50212c"/>
    <path d="M11 40 12 9Q13 5 17 8L31 20Q40 17 49 20L63 8Q67 5 68 10L69 40Q74 66 40 68Q6 66 11 40Z" fill="${coat}" stroke="#58312a" stroke-linejoin="round" stroke-width="3.3"/>
    <path d="M17 32 16 14 28 23ZM63 32 64 14 52 23Z" fill="#ef927a"/>
    <path d="M33 21 35 30 39 20 42 32 47 21M13 42 21 46 12 47M68 42 59 46 68 47" fill="${stripe}" stroke="${stripe}" stroke-width="2"/>
    <ellipse cx="40" cy="54" rx="18" ry="11" fill="#fff5dc"/>
    <g fill="#351f1b"><ellipse cx="27" cy="40" rx="4" ry="5"/><ellipse cx="53" cy="40" rx="4" ry="5"/>
      <path d="M34 47Q40 45 46 47L40 53Z"/></g>
    <g fill="#fff"><circle cx="28" cy="38" r="1.5"/><circle cx="54" cy="38" r="1.5"/></g>
    <path stroke="#613125" stroke-width="2.4" stroke-linecap="round" fill="none"
      d="M31 54Q35 60 40 53Q45 60 49 54M4 48L21 51M6 59L21 55M76 48L59 51M74 59L59 55"/>`;
  return el;
}

export function cats(ctx){
  const {root,t,num,level,state,rng,save,sound,burst,win}=ctx;
  const game=catGarden(level,rng,ctx.adaptive), {houses,n,rows,cols}=game,answer=catSolutions(game)[0];
  const history=[...(state?.history||[])];
  let placed=state?.placed||[],note,issue;
  function move(i,element,hint=false) {
    issue=null;
    if(placed.includes(i)){
      history.push(placed);placed=placed.filter(c=>c!==i);
      note=hint?'repair':null;
      if(!hint)ctx.assist?.('undo');
      sound('undo');
    }else{
      note=catProblem(game,placed,i);
      if(note){issue=i;if(!hint)ctx.assist?.('miss');return draw();}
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
    // Spot dead ends from visible constraints, without flagging a plausible
    // choice just because it differs from the final solution.
    const blocked=houses.some(i=>!placed.some(j=>adjacent(i,j,n)) &&
      ![i-n,i+1,i+n,i-1].some(j=>j>=0&&j<n*n&&adjacent(i,j,n)&&!catProblem(game,placed,j)));
    const message=note||(blocked?'blocked':null);
    grid.append(h('span',{class:'cat-paw','aria-hidden':true}),...cols.map((v,i)=>clue(v,currentCols[i])));
    for(let i=0;i<n*n;i++){
      const r=row(i,n), c=i%n;
      if(c===0)grid.append(clue(rows[r],currentRows[r]));
      const house=houses.includes(i),cat=placed.includes(i);
      const name=t(house?['خانه','House']:cat?['گربه','Cat']:['چمن','Grass']);
      const home=house&&placed.some(j=>adjacent(i,j,n));
      const index=houses.findIndex(j=>house?j===i:adjacent(i,j,n));
      const label=name+' · '+t(['ردیف ','Row '])+num(r+1)+t([' ستون ',' column '])+num(c+1)
        +' · '+num(currentRows[r])+' / '+num(rows[r])+' · '+num(currentCols[c])+' / '+num(cols[c]);
      const full=!cat&&!house&&(currentRows[r]===rows[r]||currentCols[c]===cols[c]);
      const tile=h('button',{type:'button',class:house?'hut':cat?'kitten':'grass',
        'aria-label':label,disabled:house,onClick:e=>move(i,e.currentTarget)},house||cat?stamp(house,index,home):null);
      if(full)tile.classList.add('cat-full');
      if(i===issue)tile.classList.add('cat-issue');
      grid.append(tile);
    }
    const old=root.querySelector('.cat-garden');
    const focus=old?[...old.querySelectorAll('button')].indexOf(document.activeElement):-1;
    root.replaceChildren(h('div',{class:'cat-garden'},
      h('p',{role:'status'},h('span',{},message?t(notes[message]):t(['کنار هر خانه یک گربه بگذارید.','Put a cat beside each house.'])),
        h('bdi',{dir:'ltr'},num(placed.length)+' / '+num(houses.length))),
      grid,h('div',{class:'cat-controls'},
        h('button',{type:'button',disabled:!history.length,onClick:()=>{ctx.assist?.('undo');placed=history.pop();note=null;issue=null;sound('undo');store();}},t(['برگردان','Undo'])),
        h('button',{type:'button',class:'primary cats-first',onClick:()=>{
          ctx.assist?.('hint');
          const wrong=placed.find(c=>!answer.includes(c));
          move(wrong??answer.find(c=>!placed.includes(c)),null,true);
        }},t(['راهنما','Hint'])))));
    if(focus>=0)root.querySelectorAll('.cat-garden button')[focus]?.focus({preventScroll:true});
  }
  draw();
}
