import { h } from './ui.js';
import { actionClock, fitPlayfield, saveOnExit } from './leisure.js';

// Logic and hit targets use 360 × 300 coordinates. On portrait fields the
// vertical distances expand, while the pieces retain their proportions.
const paintings = new Set(['flutter','stack','clouds','catch','sails','sand','chimes','echo','orbit','balloons']);
const W = 360, H = 300, TAU = 2 * Math.PI;
const ink = '#193d43', gold = '#ffce4d', cream = '#fff6d7';
const paints = ['#db553f', '#169586', '#7059b6', '#e09624', '#3477c6', '#b94878'];
const marks = ['●', '◆', '★', '▲', '♥', '■'];
const dirs = [[0,-1], [1,0], [0,1], [-1,0]];
const arrows = ['↑','→','↓','←'];
const compass = [['بالا','Up'],['راست','Right'],['پایین','Down'],['چپ','Left']];
const start = ['شروع','Start'], undo = ['برگردان','Undo'];
const list = (n, fn) => Array.from({ length:n }, (_,i) => fn(i));
const pick = (a, rng) => a[Math.floor(rng() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const mix = (a,b,t) => a + (b-a)*t;
const effect = (sound, x, y, kind = 'spark') => ({ sound, x, y, kind });
const good = (x, y, k) => effect('good', x, y, k);
const tap = () => effect('tap');
const miss = (s, assist = 'miss') => {
  s.miss = true;
  return { ...effect('wall'), assist };
};
const tier = level => Math.min(4, Math.floor(Math.sqrt(level - 1)));
function shuffle(items, rng) {
  for (let i=items.length-1;i>0;i--) {
    const j = Math.floor(rng()*(i+1));
    [items[i],items[j]] = [items[j],items[i]];
  }
  return items;
}
function remember(s, keys) {
  s.history.push(Object.fromEntries(keys.map(key => [key,s[key]])));
  if (s.history.length > 64) s.history.shift();
}
function back(s) {
  if (!s.history.length) return;
  Object.assign(s, s.history.pop());
  s.running = false;
  s.anim = 0;
  s.tip = null;
  return { ...effect('undo'), assist:'undo' };
}

function finish(c, fill, edge, width) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
}
function oval(c, x, y, w, h, fill, edge, width=2) {
  c.beginPath(); c.ellipse(x, y, w, h, 0, 0, TAU); finish(c, fill, edge, width);
}
function disk(c, x, y, r, fill, edge, width=2) {
  oval(c,x,y,r,r,fill,edge,width);
}
function rect(c,x,y,w,h,r,fill,edge,width=2) {
  c.beginPath(); c.roundRect(x,y,w,h,r); finish(c,fill,edge,width);
}
function line(c, points, color, width=2, fill) {
  c.beginPath();
  points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
  finish(c, fill, color, width);
}
function label(c, value, x, y, size, fill=ink) {
  c.font = 'bold '+size+'px "Atkinson Hyperlegible",Vazirmatn,sans-serif';
  c.fillStyle = fill;
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText(value, x, y+1);
}
function wash(c, a, b, h=H) {
  const g = c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,a); g.addColorStop(1,b);
  c.fillStyle=g; c.fillRect(0,0,W,h);
}
function star(c,x,y,r,fill=gold,edge='#a0531d') {
  const path = list(11,i => {
    const a = i*TAU/10, d = i%2 ? r*.51 : r;
    return [x+Math.sin(a)*d,y-Math.cos(a)*d];
  });
  line(c,path,edge,1.5,fill);
}
// Paint the scenery once per board at the actual backing resolution.
const scenery = new WeakMap();
function backdrop(c, paint) {
  if (!scenery.has(c)) {
    const layer=document.createElement('canvas');
    layer.width=c.canvas.width; layer.height=c.canvas.height;
    const pen=layer.getContext('2d');
    pen.scale(layer.width/W,layer.height/H);
    pen.lineCap=pen.lineJoin='round';
    paint(pen);
    scenery.set(c,layer);
  }
  c.drawImage(scenery.get(c),0,0,W,H);
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  disk(c,x,y,r,g);
}
function cloud(c,x,y,r) {
  oval(c,x,y+3,r,r*.29,'#addbea');
  oval(c,x,y,r,r*.29,'#edfaff');
  disk(c,x-r*.25,y-r*.17,r*.34,'white');
  disk(c,x+r*.22,y-r*.23,r*.45,'white');
  oval(c,x+r*.22,y+r*.1,r*.38,r*.1,'#d5f2ff');
}
function sun(c,x,y) {
  glow(c,x,y,76,'#fff9ab');
  for(let i=0;i<12;i++) {
    const a=i*TAU/12;
    line(c,[29,34].map(d=>[x+Math.cos(a)*d,y+Math.sin(a)*d]),cream,3);
  }
  disk(c,x,y,23,gold,'#fff4b4',3);
  oval(c,x-7,y-9,8,5,'#fff2aa');
}
function shade(c,x,y,r,a,b) {
  const g=c.createRadialGradient(x-r*.32,y-r*.42,r*.05,x,y,r*1.15);
  g.addColorStop(0,'#fff2cb');
  g.addColorStop(.24,a);
  g.addColorStop(.75,b);
  g.addColorStop(1,'#331431');
  return g;
}
const highlights=['#ff9370','#66e4ce','#aca0fd','#ffe681','#72ccf3','#ff8dbc'];
function glaze(c,i,x,y,r) {
  return shade(c,x,y,r,highlights[i%6],paints[i%6]);
}
function gild(c,x,y,w,h) {
  const g=c.createLinearGradient(x,y,x+w,y+h);
  for (const [p,color] of [[0,'#b76a2b'],[.25,'#ffedb5'],[.5,'#dc9739'],[.75,'#ffe290'],[1,'#a75821']])g.addColorStop(p,color);
  return g;
}
function face(c,x,y,r) {
  for(const sign of [-1,1]) {
    const xx=x+sign*r*.36;
    oval(c,xx,y,r*.135,r*.2,ink);
    disk(c,xx-1,y-1,r*.05,'#fff');
  }
  c.beginPath(); c.arc(x,y+r*.06,r*.22,.15,Math.PI-.15); finish(c,null,ink,1.6);
}
function leaf(c,x,y,r,fill) {
  c.save(); c.translate(x,y); c.scale(r/20,r/20);
  if(typeof fill==='number')fill=glaze(c,fill,0,0,20);
  c.beginPath(); c.moveTo(-16,14); c.quadraticCurveTo(-25,-14,16,-15);
  c.quadraticCurveTo(20,18,-16,14); finish(c,fill,'#425d38',1.8);
  line(c,[[-21,19],[7,-6]],'#425d38',2);
  c.restore();
}
const fruitNames = [['گیلاس','Cherry'],['پرتقال','Orange'],['سیب','Apple'],['گلابی','Pear'],['هندوانه','Melon'],['آناناس','Pineapple'],['انار','Pomegranate']];
function ripe(c, kind, x, y, r) {
  c.save(); c.translate(x,y); c.scale(r/20,r/20);
  if (kind===0) {
    line(c,[[-10,5],[3,-16],[12,4]],'#725128',2.5);
    for (const sign of [-1,1]) {
      disk(c,sign*10,7,10,'#c53059','#6a1c34');
      disk(c,sign*10-3,3,2.8,'#ffbbd2');
    }
  } else if (kind===6) {
    line(c,[[-5,-9],[-8,-20],[0,-15],[8,-20],[5,-9]],'#872033',2,'#c73451');
    oval(c,0,3,18,16,'#b51c45','#72233b');
    oval(c,-8,-4,5,3,'#ff93a6');
    for (const i of [-1,0,1]) disk(c,i*6,7-Math.abs(i),2,'#f86580');
  } else {
    if (kind===5) {
      for (const i of [-1,0,1]) line(c,[[0,-11],[i*12,-21+3*Math.abs(i)]],'#3a803b',7);
    } else {
      line(c,[[0,-6],[0,-19]],'#6b4826',3);
      leaf(c,7,-16,7,'#66ae50');
    }
    const color=['','#ffa12d','#ec4b39','#a7cc4c','#459c65','#fec63a'][kind];
    if (kind===3) disk(c,0,-5,11,color,'#646224');
    oval(c,0,4,kind===3?15:18,16,color,kind===3?'#646224':'#613622');
    if (kind===4) {
      for(const a of [-10,0,10]) line(c,[[a*.7,-7],[a,4],[a*.7,15]],'#1e623c',3);
    }
    if (kind===5) for(let i=0;i<9;i++) disk(c,(i%3-1)*9,Math.floor(i/3)*9-5,2,'#b37518');
    oval(c,-8,-3,4,3,'#fff6c4bc');
  }
  c.restore();
}

// Presses and time steps below mutate only small JSON snapshots. Random
// layouts are generated once from the level seed, including on a resume.
function show(ctx,id) {
  const {root,t,num,level,rng} = ctx;
  const game = fairRound(id,level,rng,ctx.adaptive !== false);
  const s = ctx.state?.id===id ? structuredClone(ctx.state) : {id,...game.initial};
  if (game.pause) {
    s.running = false;
    s.anim = 0;
  }
  // Interrupted playback must start with the first audible note when the
  // listener requests it. Preserve partial answers during the player's turn.
  if (id==='chimes' && s.running) Object.assign(s,{at:-1,lit:-1,anim:0,running:false});
  const title = h('span'), detail = h('span',{class:'sr-only'});
  const score = h('strong',{dir:'ltr'});
  const status = h('div',{class:'fair-status',role:'status','aria-atomic':'true'},title,score,detail);
  const canvas = h('canvas',{'aria-hidden':'true'});
  const stage = h('div',{class:'fair-stage',dir:'ltr'},canvas);
  const actions = h('div',{class:'fair-actions'});
  const portrait = paintings.has(id);
  root.replaceChildren(h('div',{class:'fair fair-'+id+(portrait?' fair-portrait':'')},status,stage,actions));
  const c = canvas.getContext('2d');
  const scale = Math.max(2,Math.min(3,Math.ceil(devicePixelRatio)));
  let fieldHeight = H;
  function sizeCanvas(ratio) {
    fieldHeight = W*ratio;
    canvas.width = W*scale;
    canvas.height = Math.round(fieldHeight*scale);
    c.scale(scale,scale);
    c.lineJoin=c.lineCap='round';
  }
  if (!portrait) sizeCanvas(H/W);
  const updates = [];
  let done = false, hover = -1, windowOpen = false;
  const clock = actionClock(loop);
  // One timed mistake per deliberate attempt. Restoring a moving scene,
  // pausing or leaving the basket idle must not rack up repeated misses.
  let attempting = false, scoreAtPress;
  const mutedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function draw() {
    c.save();
    if (portrait) c.clearRect(0,0,W,fieldHeight+1);
    game.draw(c,s,num,mutedMotion.matches,hover,fieldHeight);
    c.restore();
    if (id==='clouds') {
      const offset = mutedMotion.matches ? 0 : -(s.anim||0)/.36 * 75/64 * 100;
      stage.style.setProperty('--jump',offset+'%');
    }
    if (game.ready) {
      const aligned = !!s.running && game.ready(s);
      if (windowOpen !== aligned) {
        windowOpen = aligned;
        const action = actions.querySelector('.fair-main');
        action.classList.toggle('fair-ready',aligned);
        if (aligned) action.setAttribute('aria-description',t(['حالا','Now']));
        else action.removeAttribute('aria-description');
      }
    }
  }
  function refresh() {
    const message = t(game.prompt(s,num));
    const progress = num(s.score)+' / '+num(game.goal);
    const caption = game.describe ? t(game.describe(s,num)) : '';
    if (message!==title.textContent) title.textContent=message;
    if (progress!==score.textContent) {
      score.textContent=progress;
      score.style.setProperty('--progress',100*s.score/game.goal+'%');
    }
    stage.classList.toggle('fair-error',!!s.miss);
    if (caption!==detail.textContent) detail.textContent=caption;
    for (const update of updates) update();
  }
  function update(ev) {
    if (ev) {
      if (ev.assist && attempting) ctx.assist?.(ev.assist);
      if (ev.assist || s.score !== scoreAtPress) attempting = false;
      refresh();
      if (ev.sound) ctx.sound?.(ev.sound);
      if (ev.x!=null && !mutedMotion.matches) {
        const box=canvas.getBoundingClientRect();
        ctx.burst?.(box.x+ev.x/W*box.width,box.y+ev.y/H*box.height,ev.kind);
      }
      if (s.score>=game.goal) { done=true; s.anim=0; }
      else ctx.save(structuredClone(s));
    }
    draw();
    if (done) { clock.stop(); ctx.win(); return; }
    if (s.running || s.anim>0) clock.start();
    else clock.stop();
  }
  function loop(dt) {
    if (done || !root.isConnected) return false;
    const ev = s.running ? game.tick(s,dt) : null;
    const lit = s.anim>0;
    if (lit) s.anim=Math.max(0,s.anim-dt);
    // These scenes only change between steps or when the lit note fades.
    if (!ev && s.running && ((id==='orchard'&&!lit) || id==='echo' || (id==='chimes' && lit===(s.anim>0)))) return;
    update(ev);
  }
  function press(key) {
    if (done) return;
    const scoreBefore = s.score;
    const ev=game.press(s,key);
    if (!ev) return;
    attempting = key !== 'pause';
    scoreAtPress = scoreBefore;
    hover=-1;
    update(ev);
  }
  function button(key, name, cls='', pos) {
    const b = h('button',{type:'button',class:cls,'data-move':key,onClick:()=>press(key)});
    if (pos) {
      b.classList.add('fair-hit');
      stage.append(b);
      if(game.fit) {
        const preview=()=>{ if(!b.disabled){hover=key;draw();} };
        const clear=()=>{if(hover===key){hover=-1;draw();}};
        b.onpointerenter=b.onfocus=preview;
        b.onpointerleave=b.onblur=clear;
      }
    } else actions.append(b);
    updates.push(()=>{
      const text = typeof name==='function' ? name(s) : name;
      if (text) {
        b.setAttribute('aria-label',t(text));
        if (!pos) b.textContent=t(text);
      }
      if (pos) {
        const p=typeof pos==='function' ? pos(s) : pos;
        b.hidden=!p;
        if (p) {
          const [x,y,w,h]=p;
          Object.assign(b.style,{left:(x-w/2)*100/W+'%',top:(y-h/2)*100/H+'%',
            width:w*100/W+'%',height:h*100/H+'%'});
        }
      }
    });
    return b;
  }
  game.build({button,s,t,num,updates});
  if (game.keys===arrowKeys) {
    stage.classList.add('fair-swipe');
    let origin;
    stage.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0)return;
      stage.setPointerCapture(e.pointerId);
      origin=e;
    };
    stage.onpointerup=e=>{
      if(e.pointerId!==origin?.pointerId)return;
      const dx=e.clientX-origin.clientX,dy=e.clientY-origin.clientY;
      origin=null;
      if(Math.max(Math.abs(dx),Math.abs(dy))<22)return;
      press(Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy>0?2:0);
    };
    stage.onpointercancel=()=>{origin=null;};
  }
  if (game.pause) {
    // Keep controls in place between the first and second tap.
    const pause=button('pause',st=>st.started&&!st.running?['ادامه','Resume']:['مکث','Pause'],'fair-pause');
    updates.push(()=>{pause.disabled=!s.started;pause.classList.toggle('fair-resume',!!s.started&&!s.running);});
  }
  if (s.history) {
    const btn=button('undo',undo,'fair-undo');
    updates.push(()=>{btn.disabled=!s.history.length;});
  }
  function keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') ||
        !root.isConnected || done || e.defaultPrevented) return;
    const key=game.keys?.[e.key.replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))];
    if (key===undefined) return;
    e.preventDefault();
    if(!e.repeat)press(key);
  }
  document.addEventListener('keydown',keydown);
  refresh();
  const unfit = portrait ? fitPlayfield(root,canvas,ratio=>{
    sizeCanvas(ratio);
    draw();
  }) : null;
  const unwatch = game.pause && saveOnExit(root,()=>{
    if (s.running && !done) ctx.save(structuredClone(s));
  });
  update();
  return () => {
    done=true;
    if (unwatch) unwatch();
    unfit?.();
    clock.stop();
    document.removeEventListener('keydown',keydown);
  };
}
const arrowKeys = {ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3};
function controls(ui, first=1) {
  const pad=h('div',{class:'fair-pad',dir:'ltr'});
  for(const i of [3,0,2,1]) {
    const b=ui.button(i,compass[i],i===first?'fair-first':'');
    ui.updates.push(()=>{ b.textContent=arrows[i]; });
    if(i===3)b.before(pad);
    pad.append(b);
  }
  return pad;
}
function oneTap(ui, action) {
  const name=s=>s.running?action:start;
  ui.button('go',name,'fair-surface',[180,150,W,H]);
  ui.button('go',name,'fair-main fair-first');
}
function begin(s) { s.started=true; s.running=true; }

function snakeGame(level,rng,extra) {
  const n=8, cell=40, goal=tier(level)+3+Math.ceil(extra/2);
  const apples=list(goal,()=>rng());
  const point=i=>[40+(i%n)*cell,30+Math.floor(i/n)*cell];
  function step(s,d) {
    const head=s.body[0], [dx,dy]=dirs[d];
    const x=head%n+dx, y=Math.floor(head/n)+dy;
    const to=y*n+x;
    if(x<0||x>=n||y<0||y>=7||s.body.slice(0,-1).includes(to)) {
      s.running=false; s.clock=0; return miss(s);
    }
    remember(s,['body','apple','score','dir']);
    const ate=to===s.apple;
    s.body=[to,...(ate?s.body:s.body.slice(0,-1))];
    s.dir=d; s.clock=0; s.anim=.14;
    if(ate) {
      s.score++;
      if(s.score<goal) {
        const open=list(56,i=>i).filter(i=>!s.body.includes(i));
        s.apple=open[Math.floor(apples[s.score]*open.length)];
      } else s.apple=-1;
      s.running=false;
      return good(...point(to),'flower');
    }
    return tap();
  }
  return {goal,initial:{body:[25,24],apple:29,score:0,dir:1,clock:0,history:[]},
    keys:arrowKeys,pause:true,build:controls,
    prompt:s=>s.miss?['راه بسته است، بچرخید','Turn away or undo']:['با کشیدن یا فلش‌ها به سمت سیب بروید','Swipe or use arrows to reach the apples'],
    press(s,d){begin(s); return step(s,d);},
    tick(s,dt){
      const period=1.06-tier(level)*.13-extra*.035;
      s.clock+=dt;
      if(s.clock<period)return;
      const remainder=s.clock-period;
      const result=step(s,s.dir);
      if(s.running)s.clock=remainder;
      return result;
    },
    draw(c,s,num,reduced){
      wash(c,'#a9d384','#568968');
      for(let i=0;i<56;i++) {
        const [x,y]=point(i);
        rect(c,x-19,y-19,38,39,7,'#468058');
        rect(c,x-19,y-19,38,36,7,(i+Math.floor(i/8))%2?'#f3edb2':'#dceca3');
        line(c,[[x-12,y-16],[x+8,y-16]],'#ffffdf80',3);
        if(i%5===2)line(c,[[x-9,y-6],[x-6,y-2],[x-4,y-8]],'#96b94a88',2);
        if(i%3===1) leaf(c,x+9,y+9,5,'#9fbe55');
      }
      if(s.apple>=0){
        const [x,y]=point(s.apple);
        disk(c,x,y,19,'#fff9cd','#e89e21');
        ripe(c,2,x,y,17);
      }
      const previous=s.history.at(-1)?.body;
      const f=reduced?0:(s.anim||0)/.14;
      const trail=s.body.map((cell,i)=>{
        const now=point(cell);
        if(!f||previous?.[i]==null)return now;
        const last=point(previous[i]);
        return now.map((v,j)=>mix(v,last[j],f*f));
      });
      line(c,trail,ink,30);line(c,trail,'#12897c',25);
      for(const [i,[x,y]] of trail.entries()){
        disk(c,x,y,i===0?17:13,i===0?'#54c7a7':'#169d87',ink);
        if(!i){
          const [dx,dy]=dirs[s.dir];
          face(c,x+dx*3,y+dy*3,18);
          disk(c,x+dx*17,y+dy*17,4,gold,ink);
        }
        else disk(c,x,y,5,'#d0f4a1');
      }
    }};
}

function birdGame(level,rng,extra) {
  const k=tier(level), goal=k+3+Math.ceil(extra/2), centres=list(goal,()=>92+rng()*116);
  const gap=94-8*k-3*extra;
  return {goal,centres,initial:{score:0,y:150,vy:0,x:332},pause:true,
    keys:{ArrowUp:'go'},build:ui=>oneTap(ui,['بال بزنید','Flap']),
    prompt:s=>s.miss?['همین راه را دوباره بروید','Try that gap again']:['برای پرواز ضربه بزنید','Tap to fly through the gaps'],
    press(s){begin(s); s.vy=-109;return tap();},
    tick(s,dt){
      s.y+=(s.vy+169*dt/2)*dt;s.vy+=169*dt;s.x-=(75+k*13+extra*3)*dt;
      if(s.y<16||s.y>284){s.y=clamp(s.y,16,284);s.vy=0;}
      if(Math.abs(s.x-67)<27&&Math.abs(s.y-centres[s.score])>gap-10){
        s.running=false; s.x=332;s.y=150;s.vy=0;return miss(s,'retry');
      }
      if(s.x<35){s.score++;s.x=356;return good(66,s.y,'star');}
    },
    draw(c,s,num,reduced,hover,height){
      const dy=height/H;
      if(s.score<goal){
        const y=centres[s.score]*dy;
        c.setLineDash([3,6]);
        line(c,[[s.x,y-gap*dy+8],[s.x,y+gap*dy-8]],'#154443bb',3);
        line(c,[[s.x,y-gap*dy+8],[s.x,y+gap*dy-8]],'#ffebbe',1.7);
        c.setLineDash([]);
        disk(c,s.x,y,11,'#fff8','#98512b',2);
        disk(c,s.x,y,10,null,gold,3);
      }
      if(s.score<goal)for(const sign of [-1,1]){
        const y=(centres[s.score]+sign*gap)*dy;
        const trunk=c.createLinearGradient(s.x-11,0,s.x+11,0);
        trunk.addColorStop(0,'#734222');trunk.addColorStop(.36,'#dd9a52');trunk.addColorStop(1,'#5c341f');
        rect(c,s.x-11,sign<0?-12:y,22,sign<0?y+12:height+12-y,9,trunk,'#57382a');
        for(let i=0;i<height/34;i++){
          const side=i%2?1:-1,cy=y+sign*(10+i*34);
          if(cy< -30||cy>height+30)break;
          leaf(c,s.x+side*10,cy,15,i%3?'#88b63d':'#437349');
          if(i%3===1)disk(c,s.x-side*12,cy+9,6,glaze(c,0,s.x-side*12,cy+9,6),ink,1.4);
        }
        oval(c,s.x,y,18,7,'#f0be7a','#57382a');
        oval(c,s.x,y,11,3,null,'#92552d',1.4);
      }
      const y=s.y*dy;
      for(const i of [-1,0,1])line(c,[[14-Math.abs(i)*7,y+i*6],[31,y+i*6]],'#ffffffbe',2.5);
      line(c,[[63,y-10],[51,y-21],[70,y-14]],ink,1.6,'#eb7846');
      line(c,[[55,y],[38,y-9],[41,y+7],[55,y]],ink,2,'#2875a3');
      oval(c,66,y,18,15,shade(c,66,y,18,'#ffdd69','#ed8c33'),ink);
      line(c,[[81,y-1],[93,y+3],[80,y+7]],ink,1.5,'#e95935');
      oval(c,68,y+7,10,6,'#fff2bb');oval(c,66,y+2,4,2,'#f2854f');
      disk(c,73,y-4,4,ink);disk(c,74,y-5,1.5,'white');
      const wing=y+clamp(s.vy/13,-8,8);
      oval(c,55,wing,11,7,glaze(c,4,55,wing,11),ink);
      for(let i=-1;i<2;i++)line(c,[[48,wing+i*3],[53,wing+i*2]],cream,1);
    }};
}

function towerGame(level,rng,extra) {
  const k=tier(level), goal=k+4, phase=rng()*Math.PI;
  const x=s=>180+94*Math.sin(s.phase);
  const ready=s=>Math.abs(x(s)-s.blocks.at(-1)[0])<22-3*extra;
  return {goal,ready,initial:{score:0,phase,blocks:[[180,180-14*extra]]},pause:true,
    build:ui=>oneTap(ui,['رها کنید','Drop']),
    prompt:s=>s.miss?['کمی نزدیک‌تر به وسط','Aim closer to the middle']:['قطعه را روی برج بیندازید','Drop a block onto the tower'],
    press(s){
      if(!s.running){begin(s);return tap();}
      const [mid,w]=s.blocks.at(-1);
      const d=x(s)-mid;
      if(Math.abs(d)>w*(.66-.06*extra))return miss(s);
      const snap=ready(s);
      const width=snap?w:Math.max(72-extra*6,w-Math.abs(d));
      const at=snap?mid:mid+d/2;
      s.blocks.push([at,width]); s.score++; s.anim=.32; s.phase=s.score%2?Math.PI/2:-Math.PI/2;
      return good(at,273-s.score*28,snap?'star':'spark');
    },
    tick(s,dt){s.phase+=dt*(1.48+k*.26+extra*.09);},
    draw(c,s,num,reduced,hover,height){
      const [mid,w]=s.blocks.at(-1);
      const aligned=ready(s), row=height*28/H;
      const top=i=>height*261/H-row*i;
      const suspended=i=>Math.min(height*.12,top(i)-14);
      if(s.score<goal){
        const y=top(s.score+1);
        for(const sign of [-1,1]){
          const x=mid+sign*w/2;
          c.setLineDash([4,5]);line(c,[[x,suspended(s.score+1)],[x,y+row]],'#ffefcfca',2);c.setLineDash([]);
          line(c,[[x,y-3],[x,y+row]],aligned?gold:cream,4);
        }
        if(y-suspended(s.score+1)>row+5){
          rect(c,mid-w/2,y,w,row-2,6,'#fff8cf45',aligned?gold:cream,2);
          if(aligned)star(c,mid,y+row/2,12);
        }
      }
      const rows=s.score===goal?s.blocks:[...s.blocks,[x(s),w]];
      rows.forEach(([cx,width],i)=>{
        const drop=i===s.score&&!reduced?(s.anim||0)/.32:0;
        const y=i>s.score?suspended(i):mix(top(i),suspended(i),drop*(2-drop));
        const left=cx-width/2;
        const wall=c.createLinearGradient(0,y,0,y+row);
        wall.addColorStop(0,'#113e49');wall.addColorStop(.4,i?paints[(i-1)%6]:'#257278');
        wall.addColorStop(1,'#102c43');
        const trim=gild(c,left,y,width,row);
        rect(c,left,y,width,row-1,4,wall,'#17293b');
        for(const [oy,h] of [[0,5],[row-5,4]])rect(c,left-2,y+oy,width+4,h,2,trim,'#654021',1);
        const count=Math.max(1,Math.floor(width/21));
        const a=Math.min(row*.42,16);
        for(let j=0;j<count;j++){
          const x=left+width/count*(j+.5), bottom=y+row-6;
          c.beginPath(); c.moveTo(x-5,bottom);
          c.quadraticCurveTo(x-7,y+a,x,y+6);
          c.quadraticCurveTo(x+7,y+a,x+5,bottom);
          c.closePath();finish(c,j%2?'#ffe6a3':'#fff6bd',ink,1.5);
          line(c,[[x,bottom],[x,y+row*.57]],'#c37436',1.3);
        }
        if(i===rows.length-1&&aligned)rect(c,left,y,width,row-1,5,null,gold,3);
      });
    }};
}

function marbleGame(level,rng,extra){
  // Later levels block both easy routes along the edge. Keep a crossing
  // clear at a different horizontal position, with room to hit the brake.
  const mid=level===1?344:100+Math.floor(rng()*160);
  const spots=list(15,i=>[50+i%5*63+rng()*10,77+Math.floor(i/5)*71+rng()*10]);
  const holes=shuffle(spots.filter(([x])=>Math.abs(x-mid)>36),rng).slice(0,3+tier(level)*2);
  const clearance=58-extra*6;
  if(level>1)holes.push([mid+clearance,27],[mid-clearance,273]);
  return {goal:1,holes,mid,initial:{score:0,x:30,y:30,vx:0,vy:0},keys:arrowKeys,pause:true,
    build(ui){controls(ui);ui.button('brake',['ترمز','Brake'],'fair-main');},
    prompt:s=>s.miss?['از چاله‌ها دوری کنید','Steer clear of the holes']:['به طرف پرچم بکشید یا فلش بزنید','Swipe or use arrows to reach the flag'],
    press(s,d){
      if(d==='brake'){s.vx=s.vy=0;s.running=s.started=false;return tap();}
      const [dx,dy]=dirs[d], speed=84+tier(level)*10+extra*5;
      s.vx=dx*speed+s.vx*.12;s.vy=dy*speed+s.vy*.12;
      begin(s);return tap();
    },
    tick(s,dt){
      s.x=clamp(s.x+s.vx*dt,16,344); s.y=clamp(s.y+s.vy*dt,16,284);
      if(s.x===16||s.x===344)s.vx=0;
      if(s.y===16||s.y===284)s.vy=0;
      if(!s.vx&&!s.vy)s.running=s.started=false;
      if(holes.some(([x,y])=>Math.hypot(x-s.x,y-s.y)<20)){
        Object.assign(s,{x:30,y:30,vx:0,vy:0,running:false,started:false});return miss(s,'retry');
      }
      if(Math.hypot(330-s.x,270-s.y)<28){s.score=1;return good(330,270,'star');}
      if(!s.running)return tap();
    },
    draw(c,s){
      backdrop(c,c=>{
        wash(c,'#d49c58','#aa603a');
        for(let i=0;i<8;i++){
          rect(c,0,i*38,360,37,2,i%2?'#ffdc9b':'#fbd494');
          for(let j=0;j<4;j++)line(c,list(25,k=>[k*15,i*38+6+8*j+Math.sin(i+j+k*.7)*2]),'#bc71462a',1.5);
          for(const x of [10,350]){
            disk(c,x,i*38+18,4,'#c98f54','#9f643e',1);
            line(c,[[x-1.5,i*38+20],[x+1.5,i*38+16]],'#704138',1.4);
          }
        }
      });
      for(const [x,y] of holes){
        disk(c,x,y+2,22,'#ffedb3');
        disk(c,x,y,20,'#70453a','#a96b3e',3);disk(c,x,y+2,15,'#181526');
        c.beginPath();c.arc(x,y,17,.52,2.61);finish(c,null,'#be7b56',2);
      }
      disk(c,330,270,23,'#cef0bb','#256753',3);
      line(c,[[330,270],[330,226]],ink,4);
      line(c,[[330,226],[307,235],[330,243]],'#a83422',1.5,'#e54931');
      for(const i of [1,2,3,4]){
        const x=s.x+s.vx*i*.13, y=s.y+s.vy*i*.13;
        if(!s.running || x<8||x>352||y<8||y>292)break;
        disk(c,x,y,3,'#146892',cream,1.5);
      }
      disk(c,s.x+1,s.y+3,14,'#4a282857');disk(c,s.x,s.y,14,'#175989',ink);
      disk(c,s.x-2,s.y-2,11,'#3cb4d5');disk(c,s.x-5,s.y-5,5,'white');
    }};
}

// Paint puzzles have a directed graph of stopping places. Require both
// coverage of every open square and a path back to the start at every stop.
function slideMap(n, walls) {
  const graph=new Map([[0,[]]]), covered=new Set([0]);
  for(const at of graph.keys()){
    const tracks=dirs.map(([dx,dy])=>{
      const trail=[];
      let x=at%n, y=Math.floor(at/n);
      while(true){
        x+=dx;y+=dy;
        if(x<0||x>=n||y<0||y>=n||walls.has(y*n+x))break;
        const j=y*n+x;
        trail.push(j);covered.add(j);
      }
      if(trail.length&&!graph.has(trail.at(-1)))graph.set(trail.at(-1),[]);
      return trail;
    });
    graph.set(at,tracks);
  }
  if(covered.size<4*(n-1))return;
  for(let i=0;i<n*n;i++)if(!covered.has(i))walls.add(i);
  const canReturn=new Set([0]);
  for(const i of canReturn)
    for(const [at,tracks] of graph)
      if(tracks.some(track=>track.at(-1)===i))canReturn.add(at);
  if(canReturn.size===graph.size)return graph;
}
function paintGame(level,rng,extra) {
  const n=Math.min(7,4+tier(level))+Number(extra>0&&level>=18)+Number(extra===3), cell=280/n;
  let walls, graph, candidates=0;
  // On larger boards prefer layouts with more reachable stopping places.
  for(let attempt=0;attempt<96+extra*48&&candidates<=extra;attempt++) {
    const blocked=new Set(list(n*n,i=>i).filter(i=>i>0&&rng()<.24));
    const options=slideMap(n,blocked);
    if(!options)continue;
    candidates++;
    if(!graph||options.size>graph.size) { walls=blocked; graph=options; }
  }
  if(!graph) {
    // A perimeter loop is always playable, even with a constant RNG.
    walls=new Set(list(n*n,i=>i).filter(i=>i%n&&i%n!==n-1&&i>=n&&i<n*n-n));
    graph=slideMap(n,walls);
  }
  const point=i=>[40+(i%n+.5)*cell,10+(Math.floor(i/n)+.5)*cell];
  function hint(s){
    const queue=new Map([[s.at,null]]);
    for(const [at,first] of queue){
      const tracks=graph.get(at);
      for(const [d,track] of tracks.entries()){
        if(!track.length)continue;
        if(track.some(i=>!s.painted.includes(i)))return first??d;
        if(!queue.has(track.at(-1)))queue.set(track.at(-1),first??d);
      }
    }
  }
  return {goal:n*n-walls.size,hint,initial:{at:0,painted:[0],score:1,history:[]},keys:arrowKeys,
    build(ui){
      const pad=controls(ui,hint(ui.s));
      ui.button('hint',['راهنما','Hint']);
      ui.updates.push(()=>{
        for(const b of pad.querySelectorAll('button'))b.classList.toggle('fair-tip',ui.s.tip===Number(b.dataset.move));
      });
    },
    prompt:s=>s.miss?['راه بسته است','Try another direction']:['با کشیدن یا فلش‌ها رنگ کنید','Swipe or use arrows to paint every path'],
    press(s,d){
      if(d==='hint'){
        const tip=hint(s), fresh=s.tip!==tip;
        s.tip=tip;
        return { ...effect('hint'), assist:fresh?'hint':undefined };
      }
      s.tip=null;
      const track=graph.get(s.at)[d];
      if(!track.length)return miss(s);
      remember(s,['at','painted','score']);
      s.from=s.at;s.at=track.at(-1);s.anim=.22;
      s.painted=[...new Set([...s.painted,...track])];
      s.score=s.painted.length;
      return effect('tap',...point(s.at));
    },
    draw(c,s,num,reduced){
      wash(c,'#336060','#123b40');
      for(let i=0;i<n*n;i++){
        const [x,y]=point(i);
        if(walls.has(i)){
          rect(c,x-cell/2+2,y-cell/2+2,cell-4,cell-4,6,'#467273');
          line(c,[[x-cell*.3,y-cell*.3],[x+cell*.3,y-cell*.3]],'#6e9892',3);
        }else if(s.painted.includes(i)){
          rect(c,x-cell/2+.5,y-cell/2+.5,cell-1,cell-1,5,'#ffb543');
          rect(c,x-cell*.42,y-cell*.42,cell*.84,cell*.84,5,null,'#ffe286',1.6);
          label(c,'✓',x,y,cell*.42,'#8e451f');
        } else rect(c,x-cell/2+.5,y-cell/2+.5,cell-1,cell-1,5,cream);
      }
      if(s.tip!=null)for(const i of graph.get(s.at)[s.tip]){
        disk(c,...point(i),cell*.36,'#15534d');
        label(c,arrows[s.tip],...point(i),cell*.55,cream);
      }
      const f=(reduced?0:s.anim||0)/.22;
      const [x,y]=point(s.at).map((a,i)=>mix(a,point(s.from??s.at)[i],f));
      c.save();c.translate(x,y);c.rotate(.55);
      disk(c,0,0,cell*.42,'#fffbed',ink);
      rect(c,-5,-cell*.4,10,cell*.45,5,'#61a3c1',ink);
      rect(c,-10,0,20,cell*.32,5,'#dc482f',ink);
      rect(c,-11,-3,22,8,2,'#ffe181',ink);c.restore();
    }};
}

function cloudsGame(level,rng,extra) {
  const goal=5+tier(level)*2+extra, rows=[[1]];
  let at=1;
  for(let i=1;i<=goal;i++){
    at=pick([at-1,at+1].filter(x=>x>=0&&x<4),rng);
    rows.push(i===goal?[at]:[at,pick([0,1,2,3].filter(x=>Math.abs(x-at)>=2),rng)]);
  }
  const xx=j=>45+j*90;
  const reach=s=>rows[s.score+1]?.filter(j=>Math.abs(j-s.at)<=1)??[];
  return {goal,rows,initial:{score:0,at:1,history:[]},
    build({button,s,num}){
      for(let i=0;i<4;i++)button(i,['ابر '+num(i+1),'Cloud '+num(i+1)],
        i===rows[s.score+1][0]?'fair-first':'',st=>rows[st.score+1]?.includes(i)?[xx(i),175,86,64]:null);
    },
    prompt:s=>!reach(s).length?['برگردید و ابر دیگری را بزنید','Undo and try the other cloud']:
      s.miss?['ابر نزدیک‌تر را بزنید','Choose a closer cloud']:['به ابر بعدی بپرید','Jump to the next cloud'],
    press(s,i){
      if(!reach(s).includes(i))return miss(s);
      remember(s,['score','at']);
      s.from=s.at;s.at=i;s.score++;s.anim=.36;
      return effect('launch',xx(i),175,'star');
    },
    draw(c,s,num,reduced,hover,height){
      const dy=height/H;
      const f=(reduced?0:s.anim||0)/.36;
      for(let i=s.score;i<=Math.min(goal,s.score+3);i++){
        const y=(250-(i-s.score+f)*75)*dy;
        for(const j of rows[i]){
          if(i===goal)sun(c,xx(j),y-20);
          if(i===s.score+1&&reach(s).includes(j)){
            oval(c,xx(j),y,42,19,'#ffef916e','#926324',3);
          }
          oval(c,xx(j),y+4,37,12,'#68b4ce');cloud(c,xx(j),y,37);
          if(i===s.score+1&&reach(s).includes(j))star(c,xx(j),y-2,11);
        }
      }
      const x=mix(xx(s.at),xx(s.from??s.at),f), y=250*dy-26-42*Math.sin(Math.PI*f);
      oval(c,x,250*dy,20,4,'#2e6b8766');
      for(const sign of [-1,1]){
        oval(c,x+sign*9,y-23,6,17,cream,ink);
        oval(c,x+sign*9,y-24,2.6,10,'#e29399');
        oval(c,x+sign*10,y+15,9,5,cream,ink);
      }
      line(c,[[x+2,y+12],[x-24,y+10],[x-30,y+15],[x-13,y+19]],'#a83436',2,'#ef6445');
      disk(c,x,y,18,shade(c,x,y,20,'#fffde1','#f3d6a8'),ink);face(c,x,y,20);
      for(const sign of [-1,1])oval(c,x+sign*11,y+4,3,2,'#ec9590');
    }};
}

function fruitGame(level,rng,extra) {
  const target=extra && level>=18 ? 6 : Math.min(5,tier(level)+2);
  // Mix each packet independently. The pomegranate takes another full
  // merge, so introduce it with more apples before reducing their share.
  const packet=target===5 ? [0,0,0,0,1,1,1,1]
    : extra===1 ? [0,0,1,2,2,2,2,2]
    : extra===2 ? [0,0,1,1,2,2,2,2]
    : [0,1,1,1,1,2,2,2];
  const order=extra ? list(4,()=>shuffle(packet.slice(),rng)).flat()
    : list(24,i=>i%4===2?1:i%4===3&&target>3?pick([1,2],rng):0);
  const xx=i=>60+60*i;
  return {goal:target,target,order,initial:{bins:[[0],[],[],[],[]],turn:0,score:0,history:[]},
    build({button,num}){
      for(let i=0;i<5;i++)button(i,['ستون '+num(i+1),'Column '+num(i+1)],i===0?'fair-first':'',[xx(i),174,59,232]);
    },
    describe:(s,num)=>['میوهٔ بعدی '+fruitNames[order[s.turn%order.length]][0],
      'Next fruit '+fruitNames[order[s.turn%order.length]][1]],
    prompt:s=>s.bins.every(bin=>bin.length===5&&bin.at(-1)!==order[s.turn%order.length])?
      ['برگردید و راه دیگری را امتحان کنید','Undo and try another drop']:s.miss?['ستون دیگری را بزنید','Try another column']:
      [fruitNames[target][0]+' بسازید','Grow '+(target===2?'an ':'a ')+fruitNames[target][1].toLowerCase()],
    press(s,i){
      const bin=s.bins[i].slice();
      let value=order[s.turn%order.length];
      if(bin.length===5&&bin.at(-1)!==value)return miss(s);
      remember(s,['bins','turn','score']);
      s.drop=value;
      while(bin.at(-1)===value){bin.pop();value++;}
      bin.push(value);
      s.bins=s.bins.map((b,j)=>i===j?bin:b);s.turn++;
      s.score=Math.max(s.score,value);
      s.to=i; s.anim=.28;
      return value!==s.drop?good(xx(i),313-44*bin.length,'flower'):tap();
    },
    draw(c,s,num,reduced){
      wash(c,'#f6d390','#b57341');
      for(let i=0;i<13;i++)rect(c,i*28,-5,28,44,10,i%2?cream:'#d75635');
      rect(c,20,6,320,47,16,cream,ink);
      ripe(c,order[s.turn%order.length],100,28,19);label(c,'↓',63,28,27);
      label(c,'←',135,28,18);ripe(c,order[(s.turn+1)%order.length],163,28,12);
      line(c,[[205,16],[205,40]],'#c39c6e',2);
      star(c,242,29,13);ripe(c,target,282,28,19);
      for(const [i,bin] of s.bins.entries()){
        const x=xx(i), match=bin.at(-1)===order[s.turn%order.length];
        rect(c,x-28,61,56,232,10,match?'#d9edbc':'#fff2cf',match?'#287857':'#704324',match?4:2);
        if(match)label(c,'↓',x,83,26,'#125439');
        for(let j=0;j<5;j++)disk(c,x,269-j*44,3,'#ccb288');
        bin.forEach((v,j)=>{
          const falling=i===s.to&&j===bin.length-1&&!reduced&&s.anim>0;
          const f=falling?s.anim/.28:0;
          ripe(c,falling&&f>.25?s.drop:v,x,mix(269-j*44,56,f*(2-f)),17+v);
        });
      }
    }};
}

const rotate = cells => {
  const points=cells.map(([x,y])=>[-y,x]);
  const left=Math.min(...points.map(([x])=>x));
  return points.map(([x,y])=>[x-left,y]).sort(([x,y],[a,b])=>y-b||x-a);
};
function shapeGame(level,rng,extra) {
  // Each packet tiles a complete strip. Rotating gives other placements,
  // but even the hardest bag has a guaranteed solution without discards.
  const domino=[[0,0],[1,0]], triple=[...domino,[2,0]];
  const ell=[[0,0],[1,0],[0,1]], block=[...ell,[1,1]];
  const goal=2+tier(level)+extra, bag=[domino];
  while(bag.length<32){
    if(level>2&&rng()<.55+extra*.09)bag.push(ell,rotate(rotate(ell)),block);
    else if(rng()<.5)bag.push(domino,triple);
    else bag.push(triple,domino);
  }
  const piece=s=>bag[s.turn%bag.length];
  function shape(s) {
    let cells=piece(s);
    for(let i=0;i<s.rotation;i++)cells=rotate(cells);
    return cells;
  }
  function fit(s,i) {
    const points=shape(s), ox=i%5-points[0][0];
    const cells=points.map(([x,y])=>(Math.floor(i/5)+y)*5+ox+x);
    return ox>=0&&points.every(([x])=>x+ox<5)&&cells.every(j=>j<25&&!s.board[j])?cells:null;
  }
  const point=i=>[84+48*(i%5),79+48*Math.floor(i/5)];
  const lines=list(10,i=>list(5,j=>i<5?5*i+j:5*j+i-5));
  function gem(c,x,y,size,color,mark=true) {
    rect(c,x-size/2,y-size/2,size,size,size*.18,paints[color-1],ink);
    rect(c,x-size*.42,y-size*.42,size*.84,size*.22,size*.06,'#fff5');
    if(mark)label(c,marks[color-1],x,y,size*.5,'white');
  }
  return {goal,shape,fit,initial:{turn:0,rotation:0,board:[...Array(20).fill(0),2,2,2,0,0],score:0,history:[]},
    build({button,updates,num,s}){
      const cells=list(25,i=>button(i,['خانهٔ '+num(i+1),'Square '+num(i+1)],i===23?'fair-first':'',[...point(i),47,47]));
      updates.push(()=>cells.forEach((b,i)=>{b.disabled=!fit(s,i);}));
      button('turn',['چرخش','Rotate'],'fair-main');
    },
    prompt:s=>!s.board.some((_,i)=>fit(s,i))?['بچرخانید یا برگردید','Rotate or undo']:
      ['نقطهٔ سفید را روی یک خانه بگذارید','Place the white dot on a square'],
    press(s,i){
      if(i==='turn'){s.rotation=(s.rotation+1)%4;return tap();}
      const squares=fit(s,i);
      if(!squares)return miss(s);
      remember(s,['turn','rotation','board','score']);
      const board=s.board.slice();
      for(const j of squares)board[j]=s.turn%6+1;
      const filled=lines.filter(row=>row.every(j=>board[j]));
      for(const j of filled.flat())board[j]=0;
      s.board=board;s.rotation=0;s.turn++;s.score=Math.min(goal,s.score+filled.length);
      return filled.length?good(...point(i),'star'):tap();
    },
    draw(c,s,num,reduced,hover){
      wash(c,'#215962','#193947');
      for(const x of [26,334])for(let i=0;i<6;i++) {
        const y=36+44*i;
        line(c,[[x,y-14],[x+10,y],[x,y+14],[x-10,y],[x,y-14]],'#72aaa7',1.5);
        disk(c,x,y,3,'#ecdfb8');
      }
      const preview=hover>=0?fit(s,hover):null;
      const next=bag[(s.turn+1)%bag.length];
      label(c,'←',252,25,18,cream);
      for(const [x,y] of next)gem(c,275+15*x,17+15*y,14,(s.turn+1)%6+1,false);
      const cells=shape(s);
      const w=Math.max(...cells.map(([x])=>x)), h=Math.max(...cells.map(([,y])=>y));
      const edge=Math.min(30,52/(h+1));
      cells.forEach(([x,y],i)=>{
        const cx=180+(x-w/2)*edge, cy=28+(y-h/2)*edge;
        gem(c,cx,cy,edge-1,s.turn%6+1,false);
        if(i===0)disk(c,cx,cy,edge*.29,'white',ink,1);
      });
      s.board.forEach((color,i)=>{
        const [x,y]=point(i);
        if(color)gem(c,x,y,44,color);
        else{
          rect(c,x-22,y-22,44,44,6,'#ecdfb8');
          if(preview?.includes(i)){
            c.globalAlpha=.7;gem(c,x,y,43,s.turn%6+1,false);c.globalAlpha=1;
          }
          if(fit(s,i))disk(c,x,y,6,'white',ink);
        }
      });
    }};
}

function sandGame(level,rng,extra) {
  const depth=Math.min(4,2+Math.floor(tier(level)/1.5)),goal=1+tier(level)+extra;
  const targets=list(goal,()=>Math.floor(rng()*(depth+1)));
  const gates=list(depth*(depth+1)/2,()=>rng()<.5?0:1);
  const spacing=310/(depth+1);
  const point=(i,j)=>[180+(j-i/2)*spacing,52+209*i/depth];
  function route(s) {
    const path=[0];
    for(let i=0;i<depth;i++){
      const j=path.at(-1);
      path.push(j+s.gates[i*(i+1)/2+j]);
    }
    return path;
  }
  if(route({gates}).at(-1)===targets[0])targets[0]=(targets[0]+1)%(depth+1);
  // Later pours always require rerouting at least one gate.
  if(extra)for(let i=1;i<targets.length;i++) {
    if(targets[i]===targets[i-1])targets[i]=(targets[i]+1+Math.floor(rng()*depth))%(depth+1);
  }
  return {goal,targets,route,initial:{gates,score:0,clock:0},
    build({button,updates,num,s}){
      const buttons=[];
      for(let i=0;i<depth;i++)for(let j=0;j<=i;j++){
        const k=buttons.length;
        buttons.push(button(k,st=>['دریچهٔ '+num(k+1)+' '+compass[st.gates[k]?1:3][0],
          'Gate '+num(k+1)+' '+compass[st.gates[k]?1:3][1]],k===0?'fair-first':'',[...point(i,j),58,52]));
      }
      buttons.push(button('release',['رها کنید','Release'],'fair-main'));
      updates.push(()=>buttons.forEach(b=>{b.disabled=!!s.running;}));
    },
    prompt:s=>s.miss?['مسیر دریچه‌ها را عوض کنید','Turn a gate and try again']:['شن را به ستاره برسانید','Guide the sand to the star'],
    press(s,key){
      if(s.running)return;
      if(key==='release'){s.running=true;s.clock=0;return effect('pour');}
      s.gates[key]=1-s.gates[key];return tap();
    },
    tick(s,dt){
      s.clock+=dt;
      if(s.clock<1.75)return;
      s.running=false;
      const j=route(s).at(-1);
      if(j!==targets[s.score])return miss(s,'retry');
      s.score++;return good(...point(depth,j),'star');
    },
    draw(c,s,num,reduced,hover,height){
      const at=(i,j)=>{
        const [x,y]=point(i,j);
        return [x,y*height/H];
      };
      const path=route(s);
      for(let i=0;i<depth;i++)for(let j=0;j<=i;j++){
        for(const d of [0,1]){
          const pts=[at(i,j),at(i+1,j+d)];
          line(c,pts,'#061b30',17);line(c,pts,'#f7c775',14);
          line(c,pts,'#36657b',11);line(c,pts,'#14354d',6);
        }
      }
      const routePoints=path.map((j,i)=>at(i,j));
      line(c,routePoints,'#feeab4',7);
      c.setLineDash([2,8]);line(c,routePoints,'#a55727',3);c.setLineDash([]);
      for(let i=0;i<depth;i++)for(let j=0;j<=i;j++){
        const [x,y]=at(i,j),d=s.gates[i*(i+1)/2+j]?1:-1;
        disk(c,x,y,24,gild(c,x-25,y-25,50,50),ink);
        disk(c,x,y-1,20,shade(c,x,y,24,cream,'#ffc973'));
        disk(c,x,y-2,18,null,path[i]===j?'#cb8524':'#c4ac89',2);
        line(c,[[x-d*9,y-10],[x+d*9,y+8]],ink,5);
        line(c,[[x-d*5,y+8],[x+d*9,y+8],[x+d*9,y-6]],ink,5);
      }
      for(let j=0;j<=depth;j++){
        const [x,y]=at(depth,j);
        const target=targets[s.score]===j;
        rect(c,x-24,y-8,48,38,10,target?gild(c,x-24,y,48,20):glaze(c,4,x,y+12,25),ink);
        rect(c,x-27,y-12,54,8,4,cream,ink);
        if(path.at(-1)===j)rect(c,x-22,y-6,44,34,8,null,'#fffef5',3);
        if(target)star(c,x,y+12,14,'#804427',ink);
        else for(const dx of [-14,0,14])disk(c,x+dx,y+10,4,'#296673');
      }
      rect(c,151,-8,58,28,8,gild(c,151,0,58,12),ink);
      rect(c,162,17,36,10,4,'#ffcf5c',ink);
      for(let i=0;i<3;i++)disk(c,180,31+i*7,2.8,gold,'#9b5317',1);
      if(s.running)for(let i=0;i<22;i++){
        const t=(s.clock-i*.021)/1.25*(depth+1);
        if(t<0||t>=depth+1)continue;
        const j=Math.floor(t), f=t-j;
        const a=j===0?[180,15]:at(j-1,path[j-1]), b=at(j,path[j]);
        disk(c,mix(a[0],b[0],f)+4*Math.sin(i*3),mix(a[1],b[1],f*f),3.3,gold,'#ae5415',1);
      }
    }};
}

function lanesGame(level,rng,race,extra) {
  const k=tier(level), goal=(race?4:3)+k+extra, lanes=k>2?5:3;
  const width=300/lanes, xx=i=>30+width*(i+.5);
  const routes=list(goal,()=>shuffle(list(lanes,i=>i),rng).slice(0,race?(level===1?2:1):1));
  if(extra)for(let i=1;i<goal;i++) {
    const last=routes[i-1][0];
    if(routes[i][0]===last)routes[i][0]=(last+1+Math.floor(rng()*(lanes-1)))%lanes;
  }
  const prior=routes.slice();
  if (race && level===1) {
    // Start with two clear lanes, then visit each lane with a rock. There
    // must be a steering decision even if the first tap was perfectly safe.
    const [a,b]=routes[0], c=3-a-b;
    routes[1]=[b,c]; routes[2]=[c,a]; routes[3]=[a,b];
  } else {
    for(let i=2;i<goal;i++){
      const lane=routes[i][0];
      if(routes[i-1][0]===lane&&routes[i-2][0]===lane)routes[i]=[(lane+1)%lanes];
    }
  }
  // A previously stored round keeps the exact lane that was in view.
  const route=s=>(s.course ? routes : prior)[s.score];
  const startX=xx(Math.floor(lanes/2));
  return {goal,routes,initial:{score:0,lane:Math.floor(lanes/2),x:startX,y:24,course:1},pause:true,
    keys:{ArrowLeft:'left',ArrowRight:'right'},
    build({button,num,s}){
      for(let i=0;i<lanes;i++)button(i,[race?'مسیر '+num(i+1):'سبد در ستون '+num(i+1),
        (race?'Lane ':'Basket in column ')+num(i+1)],i===route(s)[0]?'fair-first':'',[xx(i),150,width,H]);
      button('left',compass[3],'fair-prev');
      button('right',compass[1],'fair-next');
    },
    describe:(s,num)=>s.score>=goal?['','']:[(race?'مسیر باز ':'برگ در ستون ')+num(route(s)[0]+1),
      (race?'Open lane ':'Leaf in column ')+num(route(s)[0]+1)],
    prompt:s=>race?s.miss?['راه باز را انتخاب کنید','Try the open lane']:['از سنگ‌ها دوری کنید','Tap a lane to dodge the rocks']:
      s.miss?['برگ بعدی را بگیرید','Catch the next leaf']:['زیر برگ ضربه بزنید','Tap below the leaf'],
    press(s,key){
      s.lane=typeof key==='number'?key:clamp(s.lane+(key==='left'?-1:1),0,lanes-1);
      begin(s);return tap();
    },
    tick(s,dt){
      const speed=(race?81:69)+k*11+extra*5;
      const timeToLine=(239-s.y)/speed;
      const steer=seconds=>clamp(xx(s.lane)-s.x,-seconds*445,seconds*445);
      if(dt<timeToLine){s.y+=dt*speed;s.x+=steer(dt);return;}
      // Judge contact at the exact crossing, before this frame's remaining
      // steering. Carry the spare time into the next wave at any frame rate.
      const crossing=s.x+steer(timeToLine);
      const cleared=route(s).some(i=>Math.abs(crossing-xx(i))<width*.48);
      s.x+=steer(dt);
      s.y=16+(dt-timeToLine)*speed;
      if(!cleared){
        if(race){s.running=false;s.y=16;s.x=crossing;}
        return miss(s,race?'retry':'miss');
      }
      s.score++;
      return good(crossing,237,race?'splash':'flower');
    },
    draw(c,s,num,reduced,hover,height){
      const open=route(s)??[];
      const v=height-H-(race?height*.11:0);
      const start=race?height*.2:26;
      const y=start+(s.y-16)*(v+239-start)/(239-16);
      for(let i=0;i<lanes;i++){
        const x=xx(i),selected=s.lane===i;
        const railTop=race?height*.124:6;
        rect(c,x-width/2+1,railTop,width-2,v+295-railTop,12,selected?'#f6ffda29':'#07313918',
          selected?'#fff7c6af':'#fff7c646',selected?2.5:1);
        if(selected){
          line(c,[[x-11,v+289],[x,v+282],[x+11,v+289]],ink,5);
          line(c,[[x-11,v+289],[x,v+282],[x+11,v+289]],cream,2.5);
        }
        if(race&&!open.includes(i)&&s.score<goal){
          oval(c,x,y+8,27,17,'#d1f7fa99');
          oval(c,x,y+6,25,17,'#164855');
          oval(c,x,y,23,18,shade(c,x,y,22,'#ada8a1','#53515a'),ink);
          line(c,[[x-22,y+1],[x-14,y+10],[x+2,y+12],[x+13,y+8],[x+18,y+4]],'#424657',3);
          line(c,[[x-16,y+22],[x-4,y+24],[x+11,y+23]],cream,2);
        }
        if(!race&&open.includes(i)){
          const drift=reduced?0:Math.sin(s.y/35)*11;
          glow(c,x+drift,y,46,'#ffdb70');
          disk(c,x+drift,y,24,'#fffbd377','#fff8d0',1.7);
          leaf(c,x+drift,y,22,s.score%2?3:0);
        }
      }
      const x=s.x;
      if(race&&s.score===goal-1)for(let i=0;i<24;i++)rect(c,30+i*12.5,y-44,13,11,0,i%2?ink:cream);
      c.translate(0,v);
      if(race){
        for(const side of [-1,1]){
          c.beginPath();c.moveTo(x,225);c.quadraticCurveTo(x+side*35,252,x+side*15,295);
          finish(c,null,'#fffeeccd',3);
        }
        line(c,[[x-13,257],[x-24,294],[x+24,294],[x+13,257]],null,0,'#effffb8c');
        oval(c,x,251,18,26,gild(c,x-20,230,40,8),ink);
        line(c,[[x,216],[x+21,260],[x-12,257],[x,216]],ink,2,cream);
        line(c,[[x+4,232],[x+14,253],[x+4,252]],null,0,'#53abc6');
        line(c,[[x,217],[x,270]],ink,3);
        line(c,[[x,217],[x-20,222],[x,229]],'#a63323',1.5,'#e45234');
      } else {
        disk(c,x,258,34,'#1934407a','#fff1ae',1.5);
        c.beginPath();c.arc(x,250,20,Math.PI,TAU);finish(c,null,'#fccf7e',4);
        line(c,[[x-27,247],[x-21,278],[x+21,278],[x+27,247]],ink,3,'#c47237');
        for(let i=-2;i<=2;i++)line(c,[[x+i*10,249],[x+i*8,276]],'#f3b856',4);
        rect(c,x-29,243,58,9,4,'#f2b455',ink);
        line(c,[[x-20,264],[x+20,264]],'#864526',3);
        for(let i=-2;i<=2;i++)line(c,[[x+i*8-2,261],[x+i*8+2,267]],'#ffca66',3);
        leaf(c,x+15,255,10,'#acc449');
      }
    }};
}

function chimeGame(level,rng,extra){
  const n=3+Math.min(3,tier(level)), goal=3+tier(level)+extra;
  const melody=[];
  for(let i=0;i<goal;i++)melody.push(pick(list(n,i=>i).filter(i=>i!==melody.at(-1)),rng));
  const width=330/n, xx=i=>15+width*(i+.5);
  return {goal,melody,keys:Object.fromEntries(list(n,i=>[i+1,i])),initial:{score:0,at:-1,lit:-1},
    build({button,num,updates,s}){
      const bells=list(n,i=>button(i,['زنگ '+num(i+1),'Chime '+num(i+1)],'',[xx(i),150,width-3,236]));
      const play=button('play',st=>st.at<0?['پخش','Play']:['پخش دوباره','Replay'],'fair-first fair-main');
      updates.push(()=>{
        for(const b of bells)b.disabled=s.at<0||!!s.running;
        play.disabled=!!s.running;
      });
    },
    describe:(s,num)=>s.lit<0?['','']:['زنگ '+num(s.lit+1),'Chime '+num(s.lit+1)],
    prompt:s=>s.running?['نگاه کنید و گوش دهید','Watch and listen']:s.at<0?['پخش را بزنید','Play the tune first']:
      s.miss?['همان صدا را دوباره امتحان کنید','Try that note again']:['نوبت شماست','Your turn. Repeat the tune'],
    press(s,key){
      if(key==='play'){
        const replay=s.at>=0;
        s.at=0;s.score=0;s.running=true;s.clock=0;s.lit=melody[0];s.anim=.53;
        return { ...effect('note'+s.lit), assist:replay?'retry':undefined };
      }
      if(s.running||s.at<0)return;
      s.lit=key;s.anim=.37;
      if(key!==melody[s.score]){s.miss=true;return { ...effect('note'+key), assist:'miss' };}
      s.score++;
      return effect('note'+key,xx(key),146);
    },
    tick(s,dt){
      s.clock+=dt;
      const period=.82-extra*.045;
      if(s.clock<period)return;
      s.clock-=period;s.at++;
      if(s.at===goal){s.running=false;s.lit=-1;return effect();}
      s.lit=melody[s.at];s.anim=.53;
      return effect('note'+s.lit);
    },
    draw(c,s,num,reduced,hover,height){
      const bar=height*.063;
      rect(c,8,bar-5,344,14,7,gild(c,0,0,345,0),'#5d3819');
      line(c,[[15,bar-2],[345,bar-2]],'#ffedba',1.5);
      for(let i=0;i<n;i++){
        const x=xx(i),lit=s.lit===i&&s.anim>0,w=Math.min(58,width-12);
        const y=bar+30, length=Math.min(height-y-60,height*(.65-i*(.27/n)));
        const metal=c.createLinearGradient(x-w/2,0,x+w/2,0);
        for(const [p,color] of [[0,ink],[.17,paints[i]],[.29,highlights[i]],[.46,paints[i]],[1,'#182441']])metal.addColorStop(p,color);
        line(c,[[x,bar],[x,y+length+13]],'#f8dfa4',3);
        disk(c,x,y+length+14,8,gild(c,x-8,y+length,16,13),ink);
        disk(c,x,bar+3,5,gold,ink);
        if(lit)glow(c,x,y+length*.46,100,s.miss?'#ea4e42':'#ffdc4c');
        if(lit)rect(c,x-w/2-5,y-6,w+10,length+12,19,gold);
        rect(c,x-w/2,y,w,length,13,lit?cream:metal,'#f8da91',2);
        for(const dy of [length-22,length-17,8])line(c,[[x-w/2+4,y+dy],[x+w/2-4,y+dy]],'#f4d493',2);
        disk(c,x,y+33,17,ink,'#fedca2',1.5);
        label(c,num(i+1),x,y+33,23,cream);
        const cy=y+length*.57;
        disk(c,x,cy,17,lit?cream:'#17384499','#ffe4a7',1.5);
        label(c,marks[i],x,cy,25,lit?ink:'white');
      }
      for(let i=0;i<goal;i++){
        const playing=s.running&&i===s.at;
        disk(c,180+(i-(goal-1)/2)*24,height-24,playing?9:7,i<s.score?gold:playing?cream:ink,cream);
      }
    }};
}

function echoGame(level,rng,extra) {
  const goal=Math.min(6,3+tier(level)),cards=shuffle(list(goal*2,i=>i%goal),rng);
  const cols=goal<=4?goal:4, rows=Math.ceil(cards.length/cols);
  // At six distinct notes, shorten how long a mismatch stays face up
  // instead of adding duplicate sounds. There is no turn deadline.
  const reveal=extra ? 4.25-.55*(extra+Number(level>=18)) : 0;
  const w=336/cols,h=276/rows;
  const point=i=>[180+(i%cols-(Math.min(cols,cards.length-Math.floor(i/cols)*cols)-1)/2)*w,12+(Math.floor(i/cols)+.5)*h];
  const seen=(s,i)=>s.open.includes(i)||s.pairs.includes(cards[i]);
  return {goal,cards,initial:{open:[],pairs:[],score:0},
    build({button,num,updates,s}){
      const buttons=cards.map((v,i)=>button(i,st=>['کارت '+num(i+1)+(seen(st,i)?'، صدای '+num(v+1):''),
        'Card '+num(i+1)+(seen(st,i)?', note '+num(v+1):'')],i===0?'fair-first':'',[...point(i),w-5,h-5]));
      updates.push(()=>buttons.forEach((b,i)=>{
        b.disabled=s.pairs.includes(cards[i]);
        b.classList.toggle('fair-back',!seen(s,i));
      }));
    },
    prompt:s=>s.open.length===2?['دو کارت دیگر را امتحان کنید','Try another pair']:['صداهای یکسان را پیدا کنید','Match the sounds and symbols'],
    press(s,i){
      const k=cards[i];
      if(s.pairs.includes(k))return;
      if(s.open.length===2){s.open=[];s.running=false;}
      s.seen??=[];
      const known=s.seen.includes(i);
      if(!known)s.seen.push(i);
      if(!s.open.includes(i))s.open.push(i);
      if(s.open.length===2){
        if(cards[s.open[0]]===k){
          s.pairs.push(k);s.score++;s.open=[];
          return effect('note'+k,...point(i),'star');
        }
        if(reveal){s.running=true;s.clock=0;}
        if(known)return { ...effect('note'+k), assist:'miss' };
      }
      return effect('note'+k);
    },
    tick(s,dt){
      s.clock+=dt;
      if(s.clock<reveal)return;
      s.running=false;s.open=[];
      return effect();
    },
    draw(c,s,num,reduced,hover,height){
      const cardH=h*height/H;
      cards.forEach((v,i)=>{
        if(!seen(s,i))return;
        const [x,base]=point(i),y=base*height/H;
        rect(c,x-w/2+4,y-cardH/2+4,w-8,cardH-8,13,cream,paints[v],3);
        disk(c,x,y,28,glaze(c,v,x,y,28),ink);
        disk(c,x,y,24,null,'#fff6',1.5);
        label(c,marks[v],x,y,30,'white');
        if(s.pairs.includes(v))star(c,x+w/2-14,y-cardH/2+17,12);
        else rect(c,x-w/2+9,y-cardH/2+9,w-18,cardH-18,10,null,s.open.length===2?'#ad5336':gold,3);
      });
    }};
}

function balloonGame(level,rng,extra) {
  const goal=4+2*tier(level)+extra,cols=goal<=4?2:goal<=9?3:4;
  const rows=Math.ceil(goal/cols);
  const values=shuffle(list(goal,i=>i+1),rng);
  const point=i=>[180+(i%cols-(Math.min(cols,goal-Math.floor(i/cols)*cols)-1)/2)*352/cols,
    (Math.floor(i/cols)+.5)*292/rows];
  return {goal,values,initial:{score:0},
    build({button,num}){
      values.forEach((v,i)=>button(i,['بادکنک '+num(v),'Balloon '+num(v)],v===1?'fair-first':'',
        st=>v>st.score?[...point(i),Math.min(104,348/cols),Math.min(116,292/rows-2)]:null));
    },
    prompt:(s,num)=>s.score===goal?['آفرین','Well done']:['بادکنک شمارهٔ '+num(s.score+1)+' را بزنید',
      'Pop balloon '+num(s.score+1)],
    press(s,i){
      if(values[i]!==s.score+1)return miss(s);
      s.score++;return effect('brick',...point(i),'star');
    },
    draw(c,s,num,reduced,hover,height) {
      const r=Math.min(goal<=4?48:cols>3?34:40,height/rows*.365);
      values.forEach((v,i)=>{
        const [x,base]=point(i),y=base*height/H;
        if(v<=s.score){
          if(v===s.score)star(c,x,y,13);
          return;
        }
        if(s.miss&&v===s.score+1)disk(c,x,y,r+7,'#ffdb57',ink,2);
        const thread=Math.min(55,height/rows*.23);
        c.beginPath();c.moveTo(x,y+r);c.bezierCurveTo(x+11,y+r+10,x-10,y+r+thread-12,x,y+r+thread);
        finish(c,null,'#fff1bf',1.6);
        line(c,[[x,y+r-3],[x-6,y+r+6],[x+6,y+r+6],[x,y+r]],ink,1,paints[i%6]);
        oval(c,x,y,r,r+3,glaze(c,i,x,y,r),'#fff2c0',1.6);
        c.beginPath();c.arc(x,y,r-2,.16,2.45);finish(c,null,'#4615394a',4);
        oval(c,x-r*.49,y-r*.7,7,4,'#fff9');
        disk(c,x-r*.7,y-r*.42,2.8,'#ffffffba');
        disk(c,x,y+2,r*.6,cream,'#955e36',1.6);
        label(c,num(v),x,y+2,rows>3?26:30);
      });
    }};
}

function orbitGame(level,rng,extra) {
  const k=tier(level),goal=4+k,sign=rng()<.5?1:-1;
  const stars=[[66,235],[64,148],[67,55],[183,61],[181,157],[180,246],[295,241],[294,146],[294,54]];
  if(sign<0)for(const p of stars)p[0]=360-p[0];
  const arc=.88-k*.095-extra*.03;
  const heading=i=>Math.atan2(stars[i+1][1]-stars[i][1],stars[i+1][0]-stars[i][0]);
  const ready=s=>s.score<goal&&Math.cos(s.angle-heading(s.score))>=Math.cos(arc);
  return {goal,ready,initial:{score:0,angle:rng()*TAU},pause:true,
    build:ui=>oneTap(ui,['بپرید','Jump']),
    prompt:s=>s.miss?['کمی صبر کنید تا طلایی شود','Wait for the gold arc']:['روی بخش طلایی بپرید','Jump on the gold arc'],
    press(s){
      if(!s.running){begin(s);return tap();}
      if(!ready(s))return miss(s);
      s.score++;s.angle+=Math.PI;s.anim=.28;
      return good(...stars[s.score],'star');
    },
    tick(s,dt){s.angle+=sign*dt*(1.38+.28*k+.09*extra);},
    draw(c,s,num,reduced,hover,height){
      const active=stars.slice(0,goal+1).map(([x,y])=>[x,y*height/H]);
      c.setLineDash([3,8]);line(c,active,'#8eb3db',2);c.setLineDash([]);
      active.forEach(([x,y],i)=>{
        if(i===s.score+1)glow(c,x,y,52,'#fce672e0');
        disk(c,x,y,21,i<=s.score?'#1d3c68cc':'#09244ada',i<=s.score+1?'#edc278':'#91c7e4',1.3);
        star(c,x,y,i<=s.score+1?16:12,i<=s.score+1?gild(c,x-14,y-14,28,28):'#c7e7fb',ink);
      });
      if(s.score===goal)return;
      const [x,y]=active[s.score];
      disk(c,x,y,38,null,'#c3eeff',3);
      const a=heading(s.score);
      c.beginPath();c.arc(x,y,38,a-arc,a+arc);finish(c,null,gold,9);
      const f=!reduced&&s.score>0?(s.anim||0)/.28:0;
      const px=mix(x+38*Math.cos(s.angle),active[Math.max(0,s.score-1)][0],f);
      const py=mix(y+38*Math.sin(s.angle),active[Math.max(0,s.score-1)][1],f);
      if(!reduced&&!f)for(let i=1;i<=8;i++){
        const trail=s.angle-sign*i*.104;
        disk(c,x+38*Math.cos(trail),y+38*Math.sin(trail),6-i*.6,ready(s)?gold:'#72d3ef');
      }
      if(ready(s)){
        const [tx,ty]=active[s.score+1];
        disk(c,tx,ty,24,null,gold,2);
        line(c,[[x+38*Math.cos(a),y+38*Math.sin(a)],[tx-24*Math.cos(a),ty-24*Math.sin(a)]],gold,3);
      }
      disk(c,px,py,16,ready(s)?'#ffdd6288':'#88e9f477');
      disk(c,px,py,10,glaze(c,ready(s)?3:4,px,py,10),cream);
      disk(c,px-3,py-3,3,'white');
    }};
}

const factories = {orchard:snakeGame,flutter:birdGame,stack:towerGame,roll:marbleGame,
  paint:paintGame,clouds:cloudsGame,fruit:fruitGame,shapes:shapeGame,sand:sandGame,
  catch:(level,rng,extra)=>lanesGame(level,rng,false,extra),chimes:chimeGame,echo:echoGame,
  balloons:balloonGame,sails:(level,rng,extra)=>lanesGame(level,rng,true,extra),orbit:orbitGame};
export function fairRound(id,level,rng,adaptive=true) {
  // Fill the gaps between the original square-root tiers and extend the
  // last one. Old saves regenerate their layout from the original seed.
  const extra=adaptive ? Number(level>=14)+Number(level>=22)+Number(level>=26) : 0;
  const game=factories[id](level,rng,extra);
  const move=game.press;
  game.press=(s,key)=>{
    s.miss=false;
    if(key==='undo')return back(s);
    if(key==='pause'){s.running=!s.running;return tap();}
    return move(s,key);
  };
  return game;
}
export const orchard = ctx=>show(ctx,'orchard');
export const flutter = ctx=>show(ctx,'flutter');
export const stack = ctx=>show(ctx,'stack');
export const roll = ctx=>show(ctx,'roll');
export const paint = ctx=>show(ctx,'paint');
export const clouds = ctx=>show(ctx,'clouds');
export const fruit = ctx=>show(ctx,'fruit');
export const shapes = ctx=>show(ctx,'shapes');
export const sand = ctx=>show(ctx,'sand');
const leafCatch = ctx=>show(ctx,'catch');
export {leafCatch as catch};
export const chimes = ctx=>show(ctx,'chimes');
export const echo = ctx=>show(ctx,'echo');
export const balloons = ctx=>show(ctx,'balloons');
export const sails = ctx=>show(ctx,'sails');
export const orbit = ctx=>show(ctx,'orbit');
