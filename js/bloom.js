// A matched pair of illuminated margins. All geometry is in miniature
// coordinates. The centre of the painting stays clear throughout.
let instance = 0;
const at = (x,y,angle,size,art) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">${art}</g>`;
const ring = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');

function ornaments(id) {
  return `<defs>
    <g id="${id}leaf">
      <path d="M0 0C-11 -9 -17 -18 -14 -30L-10 -27Q-13 -39 -4 -46L-2 -41Q3 -55 14 -58C6 -46 16 -31 13 -22L10 -24Q13 -8 0 0Z" fill="#167b83" stroke="#133749" stroke-width="3.6"/>
      <path d="M0 -2C-4 -26 -1 -32 12 -55C6 -40 13 -33 9 -20L6 -23Q9 -12 0 -2" fill="#3bd7c7"/>
      <path d="M0 -1Q-6 -23 9 -51M-1 -14L-9 -24M0 -24L7 -31M2 -34L-2 -42" fill="none" stroke="#ffecae" stroke-width="2.2"/>
      <path d="M-2 -3Q-16 -19 -12 -29M2 -45L12 -55" fill="none" stroke="#f7bf55" stroke-width="2.4"/>
    </g>
    <g id="${id}bud">
      <path d="M0 1C-18 -10 -12 -29 0 -34C13 -27 17 -11 0 1" fill="#db3439" stroke="#6a1929" stroke-width="2.8"/>
      <path d="M0 -32C3 -22 -7 -20 0 -7C-12 -14 -10 -24 0 -32" fill="#ffad71"/>
      <path d="M0 1Q-12 0 -15 -16L-4 -9L0 -20L5 -9L15 -16Q12 -1 0 1Z" fill="#177e74" stroke="#ffd872" stroke-width="2"/>
      <circle cy="-35" r="2.6" fill="#fff1a5"/>
    </g>
    <g id="${id}petal">
      <path d="M0 1C-9 -8 -24 -29 -16 -35Q-14 -40 -9 -37Q-6 -46 0 -41Q6 -45 9 -37Q17 -42 19 -31Q17 -11 0 1Z" fill="currentColor" stroke="#811f30" stroke-width="2.6"/>
      <path d="M-16 -32Q-14 -39 -9 -34Q-5 -43 0 -38Q5 -42 9 -34Q16 -39 17 -30" fill="none" stroke="#ffce88" stroke-width="2.7"/>
      <path d="M0 -4Q-7 -19 -4 -31Q-1 -22 1 -19L6 -30Q8 -18 0 -4" fill="#ff9a64"/>
      <path d="M0 -5Q0 -17 12 -26Q6 -21 0 -5M-2 -5L-11 -26" fill="none" stroke="#aa2331" stroke-width="1.6"/>
    </g>
    <g id="${id}pollen">
      <circle r="13.5" fill="#a52a28" stroke="#721837" stroke-width="2"/>
      ${ring(10,i=>at(0,0,i*36,1,'<path d="M0 -5L0 -16" stroke="#ffe0a1" stroke-width="1.8"/><circle cy="-16" r="2.6" fill="#fff2b5"/>'))}
      <circle r="8" fill="#ffc84e" stroke="#ffefbb" stroke-width="2"/>
      <circle r="3" fill="#8f341c"/>
    </g>
    <g id="${id}gleam" fill="#fffbce" stroke="#eda633" stroke-width="1.6">
      <path d="M0 -15Q2 -2 10 0Q2 2 0 15Q-2 2 -10 0Q-2 -2 0 -15Z"/>
      <circle cx="8" cy="-10" r="1.7"/><circle cx="-7" cy="8" r="1.4"/>
    </g>
  </defs>`;
}

function border(id,offset) {
  const use=name=>`<use href="#${id}${name}"/>`;
  const unfold=(art,time,kind='sprout')=>
    `<g class="bloom-${kind}" style="--grow:${time+offset}ms">${art}</g>`;
  const sprig=(name,x,y,angle,size,time)=>at(x,y,angle,size,unfold(use(name),time));
  const shine=(x,y,size,time)=>at(x,y,0,size,unfold(use('gleam'),time,'shine'));
  // Three pen strokes on one path give the tendrils a dark enamel edge,
  // a gold body and a fine, slightly off-centre glint.
  function tendril(d,start,duration) {
    const stroke=(color,width,shift)=>`<path d="${d}" pathLength="100" stroke="${color}"
      transform="translate(0 ${shift})" stroke-width="${width}"/>`;
    return `<g class="bloom-vine" style="--grow:${start+offset}ms;--length:${duration}ms" fill="none">
      ${stroke('#463043',8,0)}${stroke('#ecaa3a',5.4,0)}${stroke('#fff1a3',2.2,-1)}
    </g>`;
  }
  function flower(x,y,size,angle,start) {
    // Overlapping rings open in opposite directions, then the stamens rise.
    const petals=(count,r,tilt,delay,color)=>ring(count,i=>
      at(0,0,tilt+i*360/count,r,`<g color="${color}">${unfold(use('petal'),delay+i*18,'petal')}</g>`));
    return at(x,y,angle,size,
      petals(7,1,0,start,'#c92640')+petals(6,.74,27,start+95,'#f54c38')+
      unfold(use('pollen'),start+233,'centre'));
  }
  return [
    tendril('M-8 307C55 276 7 221 31 184C51 152 2 125 15 85C26 50 65 74 46 97C38 107 24 95 33 86',0,610),
    tendril('M-3 312C44 265 66 301 103 283C144 263 160 313 205 289C235 272 203 247 188 267C176 284 207 289 201 274',25,640),
    tendril('M23 256C58 266 33 164 78 164C109 164 105 199 83 195C71 191 76 178 84 183',125,495),
    tendril('M77 290C131 275 104 224 146 231C171 236 156 268 139 257Q131 248 142 245',195,476),
    sprig('leaf',20,277,-10,.83,65),
    sprig('leaf',58,294,80,.86,110),
    sprig('leaf',37,209,25,.85,190),
    sprig('leaf',32,170,-25,.76,230),
    sprig('leaf',94,285,8,.91,230),
    sprig('leaf',118,278,57,.89,315),
    sprig('leaf',127,278,99,.64,340),
    sprig('leaf',22,128,42,.7,342),
    sprig('leaf',169,294,15,.51,420),
    sprig('leaf',17,82,-12,.55,442),
    sprig('bud',64,167,20,.93,398),
    sprig('bud',126,239,-21,1.04,457),
    sprig('bud',215,281,53,.85,557),
    flower(53,237,1.04,9,232),
    flower(22,133,.53,-10,436),
    flower(110,276,.6,15,497),
    shine(78,198,1,789),shine(47,78,.87,938),shine(164,249,.95,1040),
    shine(215,279,.73,1173),
  ].join('');
}

export function bloom(painting) {
  if (!painting?.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const id='bloom-'+(++instance)+'-';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','bloom');
  svg.setAttribute('viewBox','0 0 540 304');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML=ornaments(id)+border(id,0)+
    '<g transform="translate(540 0) scale(-1 1)">'+border(id,54)+'</g>';
  const dialog=painting.closest('dialog');
  const remove=()=>{
    dialog?.removeEventListener('close',remove);
    svg.remove();
  };
  const end=event=>{if(event.target===svg)remove();};
  svg.addEventListener('animationend',end);
  svg.addEventListener('animationcancel',end);
  dialog?.addEventListener('close',remove,{once:true});
  painting.append(svg);
  return remove;
}
