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

// Small vector scenes for the rest of the library. Coordinates are in the
// same 160 by 100 frame as the game covers above.
const words=(x,y,label,size,color=navy) => '<text x="'+x+'" y="'+y+'" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="'+size+'" text-anchor="middle" fill="'+color+'">'+label+'</text>';
const move=(x,y,scale,body)=>'<g transform="translate('+x+' '+y+') scale('+scale+')">'+body+'</g>';
const plum='#704693', dark='#213952',leaf='#55a33f';
const heart=path('M0 15L-14 1C-23 -10 -10 -21 0 -11C10 -21 23 -10 14 1Z',red);
const spade=path('M0 -19Q-24 2 -12 8Q-7 12 -2 6L-6 15H6L2 6Q10 14 15 6Q21 0 0 -19',dark);
const ace=(x,y,a,shape=heart,letter='A',bg=cream)=>rotate(a,slab(x-23,y-32,46,62,6,bg,'#24345255')+words(x-14,y-16,letter,15)+move(x,y+5,1,shape),x,y);
const packet=(shape)=>ace(54,49,-19,spade)+ace(81,45,1,heart)+ace(103,54,14,shape);
const marker=(x,y,text,c=cream,fg=navy,size=24)=>slab(x,y,size,size,4,c,'#24345266')+words(x+size/2,y+.76*size,text,.75*size,fg);
function matrix(text,active=[],tilt=-5,shade=navy) {
  const n=Math.sqrt(text.length),step=69/n;
  return rotate(tilt,panel(shade)+times(text.length,i=>{
    const on=active.includes(i);
    return marker(46+i%n*step,14+Math.floor(i/n)*step,text[i]==='.'?'':text[i],on?yellow:cream,shade,step-1.3);
  }));
}
const grid4=(c1,c2)=>panel('#714633')+times(16,i=>rect(45+i%4*17.8,13+Math.floor(i/4)*17.8,17.7,17.7,1,(i+Math.floor(i/4))%2?c1:c2));
const gem=(x,y)=>path('M'+x+' '+(y-12)+'l10 12-10 12-10-12Z',red);
const berry=(x,y,scale)=>move(x,y,scale,line('M0 -5Q0 -20 9 -24','#75432f',4)+path('M0 -15Q-17 -12 -18 -27Q-2 -28 0 -15',leaf)+chip(-5,1,13,red)+disk(6,1,13,red)+disk(-8,-4,4,'#fff5'));
const cloud=(x,y,s=1)=>move(x,y,s,rect(-22,0,45,11,5,cream)+disk(-10,0,9,cream)+disk(4,-3,13,cream)+disk(15,2,7,cream));
const wing=(x,y,s=1)=>move(x,y,s,path('M17 2L-24 -8L-12 10Q-6 21 11 12Z',navy)+disk(7,1,14,yellow)+path('M4 2Q-7 -12 -25 -9Q-15 12 4 2','#fa8355')+disk(11,-3,4,cream)+disk(12,-3,2,navy)+path('M19 -1L29 3L19 7',red));
const frog=(x,y,c)=>move(x,y,.85,chip(-12,-9,11,c)+chip(12,-9,11,c)+rect(-24,-11,48,34,17,c)+disk(-11,-8,5,cream)+disk(11,-8,5,cream)+disk(-11,-7,3,navy)+disk(11,-7,3,navy)+line('M-11 6Q0 18 11 6',navy,2.6));
const die=(x,y,a,c=cream,fg=navy)=>rotate(a,slab(x-19,y-19,38,38,7,c,'#3f346577')+chip(x,y,3.8,fg)+times(4,i=>disk(x-11+i%2*22,y-11+Math.floor(i/2)*22,3.2,fg)),x,y);
const crown=(x,y,c)=>move(x,y,1,path('M-22 -12L-11 -1L0 -18L11 -1L22 -12L15 12H-15Z',c,'#a2582d',2)+rect(-17,11,34,6,3,c)+gem(0,1));
const pawn=(x,y,s,c)=>move(x,y,s,disk(0,-15,10,c)+path('M-7 -8L-11 15H11L7 -8Z',c)+rect(-15,12,30,7,3,c)+rect(-10,-8,20,4,2,c));
const clockFace=(x,y,r,c)=>disk(x,y,r+3,cream)+disk(x,y,r,c)+disk(x,y,r*.55,cream)+disk(x,y,r*.3,c);
const scenes={
  solitaire:()=>packet(heart),
  freecell:()=>slab(40,15,80,33,5,'#126368','#20445d')+times(3,i=>rect(44+i*26,19,20,24,3,'#9fe2d8'))+ace(67,57,-12,heart)+ace(95,57,12,spade),
  spider:()=>ace(73,47,-16,spade)+line('M96 11V43M80 39L119 63M79 64L117 38M77 50H122',navy,3)+disk(99,52,15,navy)+disk(94,49,4,cream)+disk(104,49,4,cream)+disk(94,49,2,navy)+disk(104,49,2,navy),
  pyramid:()=>times(3,r=>times(r+1,i=>marker(67-r*14+i*28,10+r*24,[5,3,7,1,9][i+r],cream,r%2?red:navy,26))),
  hearts:()=>ace(62,47,-14,heart,'3')+ace(94,49,13,heart,'A')+move(78,69,1.25,heart),
  spades:()=>ace(60,50,-8,spade,'5')+ace(99,46,13,spade,'A')+shine(107,64,1.4),
  colors:()=>ace(51,47,-20,disk(0,0,12,cream),'1',red)+ace(79,43,0,flower(0,0,13,cream),'2',sky)+ace(107,50,17,shine(0,0,1.9),'3',teal),
  pairs:()=>ace(55,48,-10,flower(0,0,19,red),'')+ace(106,48,11,flower(0,0,19,red),''),
  letters:()=>line('M44 21Q81 33 117 22','#794033',4)+times(4,i=>move(48+18*i,15,1,path('M0 8Q-18 2 -13 -10Q3 -10 0 8',leaf)))+times(3,i=>marker(33+32*i,39,'L_F'[i],i===1?yellow:cream,navy,30)),
  guess:()=>matrix('HATC_ATAN',[3,5,7]),
  finder:()=>matrix('SATBURCEN',[0,4,8])+line('M54 26L103 67','#ed4269aa',10),
  jumble:()=>berry(80,31,1)+times(5,i=>rotate([7,-6,3,-7,8][i],marker(22+i*24,56,'PAELP'[i],cream,teal,22),34+i*24,66)),
  portraits:()=>times(2,i=>move(57+i*47,53+(i?-6:5),.95,rect(-23,12,46,21,10,i?teal:plum)+disk(0,-4,21,i?'#e5a572':'#ffcd9f')+rect(-19,-37,38,24,12,i?yellow:navy)+rect(-25,-20,50,7,3,i?yellow:navy)+disk(-8,-3,3,navy)+disk(8,-3,3,navy)+line('M-5 8Q0 12 5 8',navy,2))),
  chess:()=>rotate(-7,grid4(cream,'#c08960'))+pawn(63,54,1.6,navy)+pawn(102,50,1.5,cream)+crown(100,28,yellow),
  gammon:()=>rotate(-4,slab(27,14,106,71,7,'#7d4030','#523341')+times(6,i=>path('M'+(33+16*i)+' 20l7 44 7-44Z',i%2?red:cream))+times(5,i=>chip(42+16*i,73,8,i%2?cream:navy)))+die(96,50,16),
  orchard:()=>line('M45 72H71Q86 72 86 57T71 42H54Q41 42 41 29T54 16H69',teal,16)+disk(50,72,15,'#1c8e70')+disk(47,65,4,cream)+disk(47,65,2,navy)+line('M35 73L25 74',red,2)+berry(113,36,.94),
  flutter:()=>cloud(45,64,.8)+cloud(114,22,.82)+wing(79,47,1.44),
  stack:()=>times(5,i=>slab([40,46,40,45,54][i],73-i*16,80-i*5,13,4,colors[i],'#17354966')),
  roll:()=>line('M30 24L73 52L119 31L101 79H49','#12556c',15)+line('M30 24L73 52L119 31L101 79H49',cream,10)+chip(69,34,17,red)+shine(59,22),
  paint:()=>rotate(-8,panel(navy)+line('M54 23H105V72H57V46H80',red,14)+line('M54 23H105V72H57V46H80',yellow,8)+chip(80,46,11,cream)),
  clouds:()=>cloud(43,73,.94)+cloud(103,47,1.1)+cloud(53,21,.78)+wing(100,27,.7),
  fruit:()=>chip(78,58,26,'#ffc34f')+berry(107,63,1.22)+berry(55,35,1)+times(3,i=>chip(45+i*12,71-i%2*10,10,plum)),
  shapes:()=>panel('#563f66')+times(16,i=>rect(45+i%4*17.8,13+Math.floor(i/4)*17.8,16.5,16.5,3,colors['1110240024402333'[i]]))+flower(119,72,17,cream),
  sand:()=>rotate(9,path('M56 17H104Q104 42 84 49Q105 61 104 81H56Q55 61 76 49Q55 42 56 17',cream)+path('M60 27H100L80 48ZM59 78H101L80 60Z',yellow)+line('M80 48V60',yellow,3)+rect(50,10,60,9,4,navy)+rect(50,80,60,9,4,navy)),
  catch:()=>times(3,i=>move(49+i*28,[34,14,29][i],1,path('M0 17Q-17 -5 5 -7Q24 16 0 17',[red,leaf,yellow][i])+line('M-3 20L5 2',cream,2)))+path('M40 55H120L108 84H52Z','#ae6935')+rect(36,51,88,10,4,yellow)+line('M51 69H109',yellow,4),
  chimes:()=>rotate(-13,times(5,i=>slab(36+i*18,12+4*i,16,72-8*i,7,colors[i],'#13234566')+disk(44+i*18,21+4*i,2,cream)))+line('M108 83L72 47',cream,5)+chip(71,45,10,navy),
  echo:()=>times(2,i=>move(55+i*50,51,1,chip(0,0,24,i?teal:plum)+line('M-2 7V-10L11 -13',cream,5)+disk(-7,8,7,cream))),
  balloons:()=>times(3,i=>move([46,82,115][i],[46,28,46][i],1,line('M0 12L'+(i===0?27:i===2?-27:0)+' '+(i===1?61:43),'#fff8cb',2)+chip(0,0,19,colors[i])+words(0,7,i+1,20,i===1?navy:cream))),
  sails:()=>disk(106,30,18,yellow)+path('M37 63H125L106 80H55Z',navy)+path('M78 12V59H39Z',cream)+path('M84 22V58H117Z',red)+line('M22 83Q42 77 62 83T102 83T142 83',cream,4),
  orbit:()=>disk(78,49,25,'#f58055')+disk(83,44,18,yellow)+rotate(-20,'<ellipse cx="80" cy="49" rx="55" ry="17" fill="none" stroke="#fff4d5" stroke-width="4"/>'+chip(130,55,10,sky))+shine(44,23,1.2),
};
const pin=(x,y,c)=>disk(x,y,12,navy)+chip(x,y,10,c);
const target=(x,y,c)=>disk(x,y,9,cream)+disk(x,y,5,c);
const board=(c=teal)=>rotate(-4,slab(28,12,104,72,9,c,navy));
Object.assign(drawings,scenes,{
  escape:()=>board(navy)+slab(36,17,43,18,4,sky,dark)+slab(83,11,18,26,4,yellow,dark)+slab(49,40,55,19,4,red,dark)+line('M76 50H126L118 44M126 50L118 56',cream,4)+slab(72,63,39,15,4,teal,dark)+slab(30,41,15,35,4,yellow,dark),
  pointers:()=>rotate(-5,panel(navy)+line('M54 77V23H103L95 15M103 23L95 31',yellow,6)+line('M108 42V72H76L86 63M76 72L86 81',cream,6)+line('M70 56V42H91L86 37M91 42L86 47',red,5)),
  spools:()=>slab(27,77,106,8,3,'#804536',dark)+times(3,i=>rect(44+i*33,14,7,65,3,cream)+times(3-i%2,j=>slab(33+i*33,58-17*j,29,15,5,colors[(j+i)%3],dark))),
  harbor:()=>board('#187baf')+times(3,i=>line('M40 '+(31+i*19)+'q10 6 20 0t20 0t20 0t20 0','#a0dcfa',3))+move(75,42,1,path('M-28 9H35L20 23H-14Z',red)+path('M-2 -21V6H-25Z',cream)+path('M2 -15V6H23Z',yellow))+shine(108,20),
  football:()=>board('#228c5d')+line('M32 48H127M59 17V28H101V14M60 82V69H100V79',cream,3)+chip(76,50,23,cream)+path('M76 39L87 47L82 59H70L65 47Z',navy)+times(5,i=>rotate(i*72,disk(76,31,4,navy),76,50)),
  bullseye:()=>clockFace(78,48,38,red)+disk(78,48,23,cream)+disk(78,48,15,sky)+chip(78,48,9,yellow)+line('M26 48H53M103 48H130M78 5V23M78 73V93',navy,3),
  royal:()=>rotate(-4,grid4('#7a4f41','#f2cb89'))+move(81,43,1.2,path('M-18 27L-12 -1Q-26 -21 0 -13Q26 -21 12 -1L18 27Z',cream,navy,3)+rect(-20,22,40,9,3,navy)+line('M0 -26V-10M-7 -20H7M-12 0H12',navy,5)),
  cats:()=>path('M44 40L44 9L66 25Q80 22 94 25L116 9V40C132 105 28 105 44 40Z',yellow,'#783833',3)+times(2,i=>chip(62+36*i,48,5,navy))+disk(80,66,15,cream)+path('M74 59H86L80 65Z',red)+line('M69 68Q74 76 80 65Q86 76 91 68M31 57L52 61M35 69L53 66M108 61L129 57M107 66L125 69',navy,3),

  doubles:()=>rotate(-10,marker(30,34,2,cream,navy,35))+rotate(6,marker(94,30,4,yellow,navy,40))+words(79,59,'+',24,cream),
  chain:()=>line('M44 69L78 30L114 66',cream,9)+[0,1,2].map(i=>marker(28+i*35,i===1?13:51,i+1,colors[i],i===1?navy:cream,31)).join(''),
  safe:()=>matrix('11.2.12.1',[0,1,3],6)+line('M83 57V24',navy,4)+path('M84 22L113 31L84 42Z',red),
  regions:()=>rotate(-6,panel(navy)+rect(45,14,33,68,3,yellow)+rect(81,14,33,30,3,cream)+rect(81,47,33,35,3,sky)+words(62,57,8,26)+words(98,36,4,20)+words(98,72,4,22)),
  cages:()=>matrix('1..4.3....2.3..1',[0,1,5,6,7,10],5)+line('M48 29H80V48H114',navy,3),
  sums:()=>matrix('..6.7...2.31.1.4',[2,4,8,12],-4,plum),
  bridges:()=>rotate(-6,line('M45 28H114V72H45ZM45 35H106',navy,4)+times(4,i=>chip(45+i%2*69,i<2?28:72,14,cream)+words(45+i%2*69,i<2?35:79,i<2?3:2,21))),
  wires:()=>board(navy)+line('M49 34H85V69H114',red,9)+line('M48 64H61V49',yellow,9)+target(49,34,red)+target(114,69,red)+target(48,64,yellow)+target(61,49,yellow),
  matchnum:()=>rotate(-12,marker(31,21,7,yellow,navy,43))+rotate(12,marker(84,22,3,cream,navy,43))+chip(79,69,20,teal)+words(79,77,10,22,cream),
  towers:()=>times(3,i=>slab(37+i*30,64-23*i,27,20+23*i,4,colors[i],navy)+words(50+i*30,80-23*i,i+1,17,i===1?navy:cream)),
  binary:()=>matrix('1010011010010110',[0,2,5,6,8,11,13,14],6),
  loops:()=>board(cream)+line('M48 28H112V50H82V68H48Z',teal,7)+times(9,i=>disk(48+i%3*32,28+Math.floor(i/3)*21,4,navy)),
  balance:()=>path('M61 84L80 44L99 84Z',navy)+rotate(-9,slab(28,47,104,8,4,cream,navy)+marker(35,17,6,red,cream,26)+marker(86,23,2,yellow)+marker(109,23,4,teal,cream)),
  stars:()=>rotate(5,grid4('#194659','#21847a')+shine(54,39,2)+shine(90,21,2)+shine(72,74,2)+shine(107,57,2)),
  locks:()=>line('M59 45V31A21 21 0 0 1 101 31V45',navy,13)+slab(41,37,78,46,10,yellow,'#824927')+times(3,i=>chip(56+i*24,59,10,[red,cream,teal][i])),
  noughts:()=>rotate(-6,line('M66 11V85M94 11V85M39 36H121M39 63H121',cream,4)+times(3,i=>move(52+i*28,22+i*28,1,line('M-8 -8L8 8M-8 8L8 -8',red,6)))+clockFace(108,22,8,navy)+clockFace(52,78,8,navy)),
  draughts:()=>rotate(-8,grid4('#d18e59','#ffe1a2')+times(6,i=>chip(54+([1,3,0,1,2,0][i])*18,22+[0,0,1,2,3,3][i]*17.6,8,i<3?navy:red))),
  sow:()=>rotate(-7,slab(21,17,118,62,22,'#da9958','#7c413b')+times(8,i=>disk(43+i%4*25,34+Math.floor(i/4)*27,12,'#79402f')+times(3,j=>chip(39+i%4*25+[0,8,4][j],32+Math.floor(i/4)*27+[0,0,7][j],4,colors[(j+i)%5])))),
  dice:()=>die(55,36,-19)+die(104,42,15,red,cream)+die(76,66,11,yellow),
  bones:()=>times(2,i=>move(53+i*51,49,1,rotate(i?13:-12,slab(-19,-34,38,68,7,i?cream:navy,plum)+line('M-14 0H14',i?navy:cream,2)+times(4,j=>disk(-9+j%2*18,-25+Math.floor(j/2)*14,4,i?navy:cream))+disk(0,15,5,red),0,0))),
  race:()=>rotate(-6,rect(27,63,105,18,5,cream)+times(5,i=>rect(30+i*21,67,16,10,2,colors[i])))+pawn(53,44,1.45,red)+die(101,38,12),
  capture:()=>rotate(-4,panel('#e9b264')+times(4,i=>line('M49 '+(19+i*20)+'h60M'+(49+i*20)+' 19v60','#874829',2))+times(5,i=>chip([49,69,89,89,69][i],[39,19,59,39,39][i],9,i===4?navy:cream))),
  knights:()=>rotate(4,grid4('#388284','#e4d19e'))+path('M59 69Q61 51 83 44L64 50L57 42L75 21L75 12Q110 23 102 70Z',navy,cream,2)+disk(78,33,3,cream)+rect(55,68,53,10,4,navy),
  queens:()=>rotate(-5,grid4(plum,'#efb8a1'))+move(80,50,1.5,crown(0,0,yellow)),
  pegs:()=>rotate(6,rect(27,27,106,44,8,navy)+rect(59,7,42,84,8,navy)+times(16,i=>{const x=31+i%5*20,y=19+Math.floor(i/5)*20;return i<5||i>14?'':chip(x+8,y,8,teal)})+chip(79,18,8,yellow)+disk(79,79,8,dark)),
  mill:()=>rotate(-5,panel(cream)+line('M52 21H108V77H52ZM52 77L108 21M52 21L108 77M80 21V77M52 49H108',navy,3)+pin(52,21,red)+pin(80,49,red)+pin(52,49,teal)+pin(108,77,teal)),
  frogs:()=>rect(20,68,120,10,5,teal)+frog(52,48,'#91d94f')+frog(108,42,yellow),
  rally:()=>board(teal)+line('M80 18V80M56 40L103 60',cream,3)+slab(33,22,11,37,4,red,navy)+slab(115,42,11,37,4,yellow,navy)+chip(96,57,10,cream),
  pockets:()=>rotate(-5,slab(20,12,120,72,12,'#854731',navy)+rect(27,18,106,60,7,teal)+times(4,i=>disk(30+i%2*100,i<2?22:75,7,dark))+chip(56,36,12,cream)+chip(89,58,15,dark)+disk(89,58,9,cream)+words(89,63,8,14)+chip(107,34,12,yellow)),
  curls:()=>clockFace(98,45,31,red)+disk(98,45,11,sky)+rotate(-14,chip(55,60,20,navy)+chip(55,58,16,yellow)+rect(45,52,20,8,4,navy)),
});
const skies=Object.values(palettes);
Object.keys(drawings).forEach((id,i)=>{palettes[id] ??= skies[(7*i+8+Math.floor(i/12))%12];});
