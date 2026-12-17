// Original illustrations. All SVG markup below is local, with no text from the book.
function art(viewBox, className, markup) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = markup;
  return svg;
}
const times = (n,f) => Array.from({length:n},(_,i) => f(i)).join('');
const path = (d,fill,stroke='none',w=1) => '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
const line = (d,color,w) => path(d,'none',color,w);
const disk = (x,y,r,c) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const rect = (x,y,w,h,r,c) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
const rotate = (a,body,x=80,y=50) => '<g transform="rotate('+a+' '+x+' '+y+')">'+body+'</g>';
// Small enamel details keep the buttons legible while echoing the endpaper.
const gold='#e7a939', coral='#ca423b', lagoon='#138880', pearl='#fff8e8';
const bead=(x,y,c)=>disk(x,y,4.2,'currentColor')+disk(x,y,3.1,c)+disk(x,y,1.8,gold)+disk(x-.7,y-.8,.97,pearl);
const shapes = {
  search: line('M15 15L21.5 21.5','currentColor',3.5)+line('M17 17L21 21',gold,1.5)+
    disk(10,10,9,'currentColor')+disk(10,10,7,gold)+disk(10,10,5.7,lagoon)+line('M6.5 10Q7 7 10 6.5',pearl,1.7),
  clear: line('M6 6L18 18M6 18L18 6','currentColor',2.8),
  music: path('M8 5L20 2V8L8 11Z',gold,'currentColor',1.7)+line('M8 8V17M20 7V14','currentColor',2.1)+
    line('M10 7L18 5',pearl,1)+bead(5.5,17,lagoon)+bead(17.4,14,coral),
  brand: times(8,i=>rotate(i*45,path('M12 13Q5 6 12 .7Q19 6 12 13',i%2?coral:lagoon,gold,1),12,12))+
    disk(12,12,5,pearl)+disk(12,12,3.5,gold)+disk(12,12,1.6,coral),
  album: rect(1,3,22,18,3,'currentColor')+rect(3,5,18,14,2,'#9ddfe8')+disk(16,9,2.5,gold)+
    path('M3 17L9 10L15 16L18 13L21 16V19H3Z',lagoon)+path('M6 14L9 10L12 13L9 12Z',pearl),
  word: path('M12 6Q8 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q16 3 12 6V21',pearl,'currentColor',1.9)+
    line('M5 9L9 10M5 13L9 14M15 10L19 9M15 14L19 13',lagoon,1.6)+path('M15 4V9L17 7L19 8V3Z',coral),
  note: path('M2 5H22V20H2Z',pearl,'currentColor',1.7)+path('M2 5L12 14L22 5Z','#f7dcae','currentColor',1.7)+disk(12,14,3,coral)+disk(12,14,1.2,gold),
  home: path('M4 11L12 5L20 11V21H4Z','#ffdf9d','currentColor',1.7)+path('M9 21V16A3 3 0 0 1 15 16V21Z',lagoon,'currentColor',1.5)+
    path('M1 11L12 2L23 11L20 13L12 6L4 13Z',coral,'currentColor',1.25)+disk(12,9,1.4,pearl),
  settings: line('M2 7H22M2 17H22','currentColor',2.7)+line('M2 7H22M2 17H22',gold,.9)+bead(7,7,coral)+bead(17,17,lagoon),
  star: path('M12 2L15 8.5L22 9L16.6 14L18.5 21.5L12 17.6L5.5 21.5L7.4 14L2 9L9 8.5Z','var(--gold,none)','currentColor',1.8),
  play:path('M6 3L21 12L6 21Z','currentColor'),
  again:line('M4 11A8 8 0 1 1 6 18','currentColor',3.4)+line('M4 11A8 8 0 1 1 6 18',gold,1.2)+
    path('M2 4V12H10Z',coral,'currentColor',1.5),
  down:line('M6 9L12 15L18 9','currentColor',2.4),
  sound:path('M3 9H7L12 5V19L7 15H3Z',gold,'currentColor',2)+line('M16 8Q20 12 16 16M19 5Q26 12 19 19','currentColor',2),
};
export const glyph = name => art('0 0 24 24','glyph '+name+'-glyph',shapes[name]);

const paintings = [
  'bounce nonogram pour four streams sudoku maze slide reversi flood',
  'lanterns boxes solitaire freecell spider pyramid pairs hearts spades colors',
  'letters guess finder jumble portraits chess gammon orchard flutter stack',
  'roll paint clouds fruit shapes sand catch chimes echo balloons',
  'sails orbit doubles chain safe regions cages sums bridges wires',
  'matchnum towers binary loops balance stars locks noughts draughts sow',
  'dice bones race capture knights queens pegs mill frogs rally',
  'pockets curls escape pointers spools harbor football bullseye royal cats',
];
// The cover layout is independent of shelf order, language and favorites.
const positions = new Map(paintings.flatMap((group,i) => group.split(' ').map((name,slot) => [name,[i,slot]])));
export function cover(id){
  if(id==='shiraz')return {backgroundImage:'url("'+new URL('../assets/art/parlor/shiraz-garden.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center top'};
  if(id==='hafez')return {backgroundImage:'url("'+new URL('../assets/art/hafez/offer.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center 22%'};
  if(id==='avalon')return {backgroundImage:'url("'+new URL('../assets/art/avalon/backdrop.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='khayyam')return {backgroundImage:'url("'+new URL('../assets/art/khayyam.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='rumi')return {backgroundImage:'url("'+new URL('../assets/art/rumi.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='tarot')return {backgroundImage:'url("'+new URL('../assets/art/tarot.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='iching')return {backgroundImage:'url("'+new URL('../assets/art/iching.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='tahdig')return {backgroundImage:'url("'+new URL('../assets/art/tahdig.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='mahjong')return {backgroundImage:'url("'+new URL('../assets/art/mahjong.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='carpet')return {backgroundImage:'url("'+new URL('../assets/art/carpet.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='proverbs')return {backgroundImage:'url("'+new URL('../assets/art/proverbs.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='teatable')return {backgroundImage:'url("'+new URL('../assets/art/teatable.webp',import.meta.url).href+'")',backgroundSize:'cover',backgroundPosition:'center'};
  if(id==='portraits')return {backgroundImage:'url("'+new URL('../assets/art/parlor/guests-green.webp',import.meta.url).href+'")',backgroundSize:'150% 200%',backgroundPosition:'left top'};
  const [sheet,slot]=positions.get(id);
  const image=new URL('../assets/art/covers/'+(sheet+1)+'.webp',import.meta.url).href;
  const [x,y,right,bottom]=bounds(sheet,slot);
  const w=right-x,h=bottom-y;
  return {backgroundImage:'url("'+image+'")',backgroundPosition:(100*x/(1-w))+'% '+(100*y/(1-h))+'%',
    backgroundSize:(100/w)+'% '+(100/h)+'%'};
}
function bounds(sheet,slot){
  const x=slot%2, y=Math.floor(slot/2);
  // Sheet 1 and 6 have slightly uneven joins. Inset the visible frame
  // enough to avoid color bleeding at fractional browser zoom levels.
  const rows=sheet===0?[0,293,596,895,1195,1536]:
    sheet===5?[0,306,612,907,1228,1536]:[0,307,614,921,1228,1536];
  return [x*.5+.019, (rows[y]+9)/1536,(x+1)*.5-.019,(rows[y+1]-9)/1536];
}
// Keep the fixed picture boxes but only request art near the viewport.
// Shiraz uses the actual garden and three matching pieces from the board.
function paintCover(el,id) {
  Object.assign(el.style,cover(id));
  if (id !== 'shiraz') return;
  const sheet = new URL('../assets/art/parlor/shiraz.webp',import.meta.url).href;
  el.style.position='relative';
  for (const left of [14,39,64]) {
    const fruit = document.createElement('span');
    Object.assign(fruit.style,{
      position:'absolute', width:'22%', aspectRatio:'1', left:left+'%', bottom:'4%',
      background:'url("'+sheet+'") left top / 300% 200% no-repeat',
      filter:'drop-shadow(0 1px 2px #201220dd)',
    });
    el.append(fruit);
  }
}

export function coverObserver() {
  if (!globalThis.IntersectionObserver) return;
  return new IntersectionObserver((entries, observer) => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      observer.unobserve(target);
      paintCover(target,target.dataset.painting);
    }
  }, {rootMargin:'320px 0px'});
}

export function illustration(id, observer) {
  const el=document.createElement('span');
  el.className='picture art-'+id;
  el.setAttribute('aria-hidden','true');
  if (observer) {
    el.dataset.painting=id;
    observer.observe(el);
  } else paintCover(el,id);
  return el;
}
