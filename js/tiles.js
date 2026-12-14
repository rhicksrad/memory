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
const flower = (x,y,r,c) => times(6,i => rotate(i*60, disk(x,y-r*.57,r*.43,c),x,y))+disk(x,y,r*.39,'#ffba37');
const shapes = {
  music: line('M9 17V6L20 3V14M9 10L20 7','currentColor',2.3)+disk(6,17,3.8,'currentColor')+disk(17,14,3.8,'currentColor'),
  brand: times(6,i => rotate(i*60,rect(9,.3,6,11,3,['#ec6c51','#ffb530','#499e64','#138880','#3d8ccc','#9d70be'][i]),12,12)) + disk(12,12,5,'#fff8e8') + disk(12,12,3.2,'#f4ad2a'),
  album: line('M3 6Q3 4 5 4H19Q21 4 21 6V18Q21 20 19 20H5Q3 20 3 18ZM4 16L9 11L14 16L17 13L21 17','currentColor',2)+disk(16,9,2,'currentColor'),
  word: line('M12 6Q8 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q16 3 12 6V21','currentColor',2),
  note: line('M2 5H22V20H2ZM2 5L12 13L22 5','currentColor',2),
  home: line('M2 11L12 3L22 11M5 9V21H10V14H14V21H19V9','currentColor',2.2),
  settings: line('M3 7H21M3 17H21','currentColor',2.2)+disk(8,7,4,'currentColor')+disk(16,17,4,'currentColor')+disk(8,7,1.7,'var(--card)')+disk(16,17,1.7,'var(--card)'),
  star: path('M12 2L15 8.5L22 9L16.6 14L18.5 21.5L12 17.6L5.5 21.5L7.4 14L2 9L9 8.5Z','var(--gold,none)','currentColor',1.8),
  play:path('M6 3L21 12L6 21Z','currentColor'),
  again:line('M4 11A8 8 0 1 1 6 18M4 4V11H11','currentColor',2.2),
  down:line('M6 9L12 15L18 9','currentColor',2.4),
  sound:line('M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19','currentColor',2),
};
export const glyph = name => art('0 0 24 24','glyph '+name+'-glyph',shapes[name]);
const cream = '#fff8e6', red = '#f2504c', teal = '#0f8585', yellow = '#ffc141', navy = '#21486b', sky = '#46b9ed';
const colors = [red,yellow,teal,sky,'#8e6add'];
const palettes = {
  bounce:['#4ec6ef','#4376db'],nonogram:['#ffb48c','#f27774'],pour:['#bca2ee','#7760cd'],
  four:['#ffdd78','#f29c3a'],streams:['#a8e49a','#45b780'],sudoku:['#82ded9','#22aaaf'],
  maze:['#a1d6ff','#5d91db'],slide:['#ffbe77','#f18153'],reversi:['#7bdbb7','#279796'],
  flood:['#f4a8d5','#c975bb'],lanterns:['#8083d8','#354690'],boxes:['#8bddea','#4eb3d5'],
};
const chip = (x,y,r,c) => disk(x,y+2,r,'#10245666')+disk(x,y,r,c)+
  line('M'+(x-r*.6)+' '+(y-r*.45)+'q'+(r*.4)+' '+(-r*.45)+' '+(r*.9)+' '+(-r*.27),'#fff9',r*.21);
const shine = (x,y,size=1) => '<g transform="translate('+x+' '+y+') scale('+size+')">'+
  path('M0 -8Q1 -1 7 0Q1 1 0 8Q-1 1 -7 0Q-1 -1 0 -8','#fff9dd')+'</g>';
const slab = (x,y,w,h,r,c,edge) => rect(x,y+3,w,h,r,edge)+rect(x,y,w,h,r,c)+rect(x+3,y+2,w-6,2,1,'#ffffff59');
const panel = (c,edge='#283d6a77')=>slab(41,10,78,77,9,c,edge);
function numbers(slide) {
  const n = slide ? 3 : 4, step = 68/n;
  return rotate(slide ? 6 : -6, panel(slide ? '#944641' : '#19567a')+
    times(n*n,i => {
      const x = 46+i%n*step,y = 14+Math.floor(i/n)*step;
      if (slide && i === 7) return '';
      const value = slide ? (i===8 ? 8 : i+1) : [1,2,'',4,'',4,1,'',2,1,'',3,'',3,2,1][i];
      const c = slide ? (i===8 ? yellow : cream) : value ? cream : '#7ad5ea';
      return slab(x,y,step-1,step-2,3,c,'#0003')+'<text x="'+(x+step/2-.5)+'" y="'+(y+step*.74)+'" font-size="'+(step*.84)+'" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" fill="'+(slide ? '#7d3334':navy)+'">'+value+'</text>';
    }));
}
function lamp(x,y,scale) {
  return '<g transform="translate('+x+' '+y+') scale('+scale+')">'+
    line('M0 -70V-30M0 27V37',yellow,2)+disk(0,0,33,'#ffd35e26')+
    rect(-20,-24,40,48,17,'#ef6337')+rect(-14,-24,28,48,13,'#ffab26')+
    rect(-7,-24,14,48,7,'#ffdc59')+rect(-10,-28,20,6,2,'#fdce68')+
    rect(-10,22,20,6,2,'#f6b349')+shine(0,-2,1.4)+disk(0,37,3,yellow)+'</g>';
}
const drawings = {
  bounce:()=> times(7,i => {
    const x=[23,52,81,110,37,66,95][i],y=i<4?13:31;
    return slab(x,y,26,13,4,[yellow,red,cream,yellow,cream,yellow,red][i],'#203e7d85');
  })+line('M33 86L70 48L92 68','#fff8',4)+times(5,i=>disk(33+i*8,86-i*8,2.7,'white'))+
    chip(99,72,18,'#d73341')+disk(98,69,16,red)+disk(93,63,5,'#fff7df')+shine(126,54,.85),
  nonogram:()=>rotate(-6,panel(cream,'#b04d54')+times(49,i=>{
    const v=['0000000','0110110','1111111','1111111','0111110','0011100','0001000'][Math.floor(i/7)][i%7];
    return rect(46+i%7*9.9,14+Math.floor(i/7)*9.9,8.6,8.6,1.6,v==='1' ? (i<20?'#ff6560':'#de3151'):'#f1d9c8');
  })),
  pour:()=>times(3,i=>{
    const x = 37+i*33;
    return rotate([ -11,0,11 ][i],rect(x,18,23,67,11,'#fff9')+rect(x-3,14,29,7,3,cream)+
      times(3,j=>rect(x+3,25+j*18,17,19,j===2?7:2,colors[[0,1,2,1,2,0,2,0,1][i*3+j]]))+
      rect(x+5,22,3,50,1.5,'#fff8'),x+11,65);
  }),
  four:()=>rotate(5,slab(32,13,96,69,8,'#2368bf','#2a468d')+times(24,i=>{
    const x=43+i%6*14.8,y=25+Math.floor(i/6)*15;
    const v='020000012000021210211122'[i];
    return disk(x,y,6.8,'#173d86')+(v==='0'?disk(x,y+1,5.5,'#ffe5a4'):chip(x,y-.8,5.9,v==='1'?red:yellow));
  })+rect(28,83,104,6,3,navy)),
  streams:()=>line('M43 24V56Q43 72 60 72H83V38H107', '#176976',19)+
    line('M43 24V56Q43 72 60 72H83V38H107', '#90f2ec',12)+
    line('M43 24V56Q43 72 60 72H83V38H107', '#29acdd',7)+
    rect(29,18,28,10,4,'#248499')+rect(30,18,26,4,2,'#acf9fb')+
    line('M111 41V76','#167450',6)+path('M111 68Q111 48 134 54Q129 71 111 68','#228a46')+
    flower(111,32,21,cream)+flower(51,75,12,'#ff8072'),
  sudoku:()=>numbers(false),
  maze:()=>rotate(-4,panel(cream)+line('M60 16V32H81V45H96V29H87V17M47 46H67V61H55V78M81 60V80M81 71H102V58H114M113 30H108V48', '#3469a1',4)+
    disk(51,22,8,'#273656')+disk(51,24,7,red)+disk(48,24,1.5,navy)+disk(54,26,1.5,navy)+flower(111,78,14,'#ff676d')),
  slide:()=>numbers(true),
  reversi:()=>rotate(8,panel('#164854')+times(16,i=>{
    const x=45+i%4*17.8,y=13+Math.floor(i/4)*17.8;
    const v='0010012012110200'[i];
    return rect(x,y,16.6,16.6,2,'#2e9990')+(v==='0'?'':chip(x+8,y+8,7.1,v==='1'?cream:'#24324c'));
  }))+chip(117,72,16,'#25324d')+chip(45,73,16,cream),
  flood:()=>rotate(-7,panel('#642d73')+times(16,i=>rect(45+i%4*17.8,13+Math.floor(i/4)*17.8,17,17,3,
    colors['0001001122132333'[i]])))+shine(95,39,1.5),
  lanterns:()=>lamp(40,34,.68)+lamp(121,38,.72)+lamp(80,49,1.07),
  boxes:()=>rotate(5,panel(cream)+rect(51,19,28,29,1,'#6ad7bf')+rect(80,48,29,29,1,'#ffcf59')+
    line('M51 48V19H80V48H51M80 19H109M80 48V77H109',teal,4)+line('M51 77H80M80 48H109V77','#e1792d',4)+
    times(9,i=>disk(51+i%3*29,19+Math.floor(i/3)*29,4.5,navy))),
};
export function illustration(id) {
  const [a,b] = palettes[id];
  const node=art('0 0 160 100','picture', disk(80,134,90,'#fff1')+disk(80,124,66,'#fff1')+
    '<ellipse cx="81" cy="89" rx="48" ry="5" fill="#19244621"/>'+
    shine(21,39,.8)+shine(137,72,.6)+disk(133,22,2,'#fff9')+disk(25,71,2.5,'#fff9')+drawings[id]());
  node.classList.add('art-'+id);
  node.style.background='linear-gradient(145deg, '+a+', '+b+')';
  node.setAttribute('preserveAspectRatio','xMidYMid meet');
  return node;
}
