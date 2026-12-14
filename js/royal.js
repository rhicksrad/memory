import { h } from './ui.js';

// A8 is 0, H1 is 63. A position is a compact JSON value, independent of
// the UI. White is +1 (uppercase), Black is -1 (lowercase).
const white = 1, black = -1;
const file = i => i % 8;
const row = i => Math.floor(i / 8);
const square = (x,y) => x>=0 && x<8 && y>=0 && y<8 ? 8*y+x : -1;
const side = piece => !piece || piece==='.' ? 0 : piece<='Z' ? white : black;
const own = (letter,color) => color===white ? letter : letter.toLowerCase();
const straight = [[1,0],[-1,0],[0,1],[0,-1]];
const diagonal = [[1,1],[-1,1],[1,-1],[-1,-1]];
const all = [...straight,...diagonal];
const knight = [[1,2],[2,1],[1,-2],[2,-1],[-1,2],[-2,1],[-1,-2],[-2,-1]];
const rays = { Q:all, R:straight, B:diagonal, K:all, N:knight };
const homeRooks = {0:'q',7:'k',56:'Q',63:'K'};
const promotions = ['Q','R','B','N'];

export function royalStart() {
  return {
    board: 'rnbqkbnrpppppppp'+'.'.repeat(32)+'PPPPPPPPRNBQKBNR',
    turn:white, rights:'KQkq', ep:-1, half:0,
  };
}

function attacked(board,at,by) {
  const x=file(at), y=row(at);
  for (const dx of [-1,1])
    if (board[square(x+dx,y+by)]===own('P',by)) return true;
  for (const [dx,dy] of knight)
    if (board[square(x+dx,y+dy)]===own('N',by)) return true;
  for (const [dx,dy] of all) {
    for (let d=1; d<8; d++) {
      const pos=square(x+d*dx,y+d*dy);
      if (pos<0) break;
      const piece=board[pos];
      if (piece==='.') continue;
      if (side(piece)===by) {
        const kind=piece.toUpperCase();
        if (kind==='Q' || (kind==='K' && d===1) || kind===(dx&&dy?'B':'R')) return true;
      }
      break;
    }
  }
  return false;
}

export function royalCheck(p) {
  return attacked(p.board,p.board.indexOf(own('K',p.turn)),-p.turn);
}

// Apply a generated move. En passant removes a pawn beside the starting
// square. Castling carries the rook. A corner capture also revokes rights.
export function royalStep(p,move) {
  const {from,to,promote}=move;
  const cells=p.board.split('');
  const piece=cells[from], kind=piece.toUpperCase();
  const pawn=kind==='P', capture=cells[to]!=='.';
  let rights=p.rights, ep=-1;
  if (pawn) {
    if (to===p.ep) cells[to+p.turn*8]='.';
    if (Math.abs(to-from)===16) ep=(to+from)/2;
  }
  if (kind==='K') {
    rights=rights.replace(own('K',p.turn),'').replace(own('Q',p.turn),'');
    if (Math.abs(to-from)===2) {
      const corner=to>from ? from+3 : from-4;
      cells[(from+to)/2]=cells[corner];
      cells[corner]='.';
    }
  }
  if (homeRooks[from]) rights=rights.replace(homeRooks[from],'');
  if (homeRooks[to]) rights=rights.replace(homeRooks[to],'');
  cells[from]='.';
  cells[to]=promote ? own(promote,p.turn) : piece;
  return {board:cells.join(''),turn:-p.turn,rights,ep,half:pawn||capture?0:p.half+1};
}

export function royalMoves(p) {
  const {board,turn,rights}=p, king=board.indexOf(own('K',turn));
  const moves=[];
  for (let from=0;from<64;from++) {
    if (side(board[from])!==turn) continue;
    const kind=board[from].toUpperCase(), x=file(from), y=row(from);
    function add(to) {
      if (to<0 || side(board[to])===turn || board[to]===own('K',-turn)) return;
      const move={from,to};
      // Testing the resulting position also handles pins, discovered checks
      // and the special case where both pawns leave a rank on en passant.
      const next=royalStep(p,move);
      if (attacked(next.board,kind==='K'?to:king,-turn)) return;
      if (kind==='P' && (row(to)===0 || row(to)===7))
        for (const promote of promotions) moves.push({from,to,promote});
      else moves.push(move);
    }
    if (kind==='P') {
      const front=from-turn*8;
      if (board[front]==='.') {
        add(front);
        if (y===(turn===white?6:1) && board[front-turn*8]==='.') add(front-turn*8);
      }
      for (const dx of [-1,1]) {
        const to=square(x+dx,y-turn);
        if (to>=0 && (side(board[to])===-turn ||
            (to===p.ep && board[to+turn*8]===own('P',-turn)))) add(to);
      }
      continue;
    }
    for (const [dx,dy] of rays[kind]) {
      for (let d=1;d<8;d++) {
        const to=square(x+d*dx,y+d*dy);
        if (to<0) break;
        add(to);
        if (board[to]!=='.' || kind==='K' || kind==='N') break;
      }
    }
    if (kind==='K' && from===(turn===white?60:4) && !attacked(board,from,-turn)) {
      for (const d of [-1,1]) {
        if (!rights.includes(own(d>0?'K':'Q',turn)) ||
            board[from+(d>0?3:-4)]!==own('R',turn)) continue;
        if (board[from+d]!=='.' || board[from+d*2]!=='.' ||
            (d<0 && board[from-3]!=='.') || attacked(board,from+d,-turn)) continue;
        add(from+2*d);
      }
    }
  }
  return moves;
}

// An en passant square only distinguishes positions when a legal capture
// is available. Clocks and move numbers have no bearing on repetition.
export function royalKey(p,moves) {
  const ep=p.ep>=0 && (moves??royalMoves(p)).some(m=>m.to===p.ep && p.board[m.from].toUpperCase()==='P');
  return p.board+' '+p.turn+' '+p.rights+' '+(ep?p.ep:'-');
}

function insufficient(board) {
  let minor=0, knights=0, bishops=0;
  for (let i=0;i<64;i++) {
    const piece=board[i].toUpperCase();
    if (piece==='.' || piece==='K') continue;
    if (piece==='B') bishops|=1<<((row(i)+file(i))%2);
    else if (piece==='N') knights++;
    else return false;
    minor++;
  }
  return minor<2 || (!knights && bishops!==3);
}

// Claim draw conditions automatically in a solo game.
export function royalResult(p,earlier=[],moves=royalMoves(p)) {
  if (!moves.length) return royalCheck(p)?'mate':'stalemate';
  if (insufficient(p.board)) return 'material';
  if (p.half>=100) return 'fifty';
  const key=royalKey(p,moves);
  if (earlier.filter(k=>k===key).length>=2) return 'repeat';
  return null;
}

const worth = {P:100,N:320,B:330,R:500,Q:900,K:0,'.':0};
const value = piece => worth[piece.toUpperCase()];
function evaluation(p) {
  let balance=0, men=0, major=0;
  for (let i=0;i<64;i++) {
    const piece=p.board[i];
    if (piece==='.') continue;
    const team=side(piece), kind=piece.toUpperCase();
    if (kind!=='K') men++;
    if (kind==='Q'||kind==='R') major=team;
    const centre=7-Math.abs(file(i)-3.5)-Math.abs(row(i)-3.5);
    const step=team===white?6-row(i):row(i)-1;
    let bonus=centre;
    if (kind==='P') bonus=centre*4+Math.max(0,step)**2*3;
    if (kind==='N'||kind==='B') bonus=centre*6;
    if (kind==='K') bonus=-centre*4+([2,6].includes(file(i))?20:0);
    balance+=team*(worth[kind]+bonus);
  }
  // In a bare king ending, castling safety has stopped mattering. Restrict
  // the lone king to the edge and bring our king up to support the mate.
  if (men===1 && major) {
    const ownKing=p.board.indexOf(own('K',major)), foe=p.board.indexOf(own('K',-major));
    const dx=Math.abs(file(ownKing)-file(foe)), dy=Math.abs(row(ownKing)-row(foe));
    const edge=Math.min(file(foe),7-file(foe),row(foe),7-row(foe));
    const replies=royalMoves({...p,turn:-major});
    if (!replies.length && p.turn===-major && !royalCheck(p)) return 0;
    if (p.turn===-major && replies.some(m=>p.board[m.to]!=='.')) return 0;
    const material=p.board.includes(own('Q',major))?worth.Q:worth.R;
    return major*p.turn*(material+150-40*edge-22*replies.length-10*(dx+dy)-15*Math.max(dx,dy));
  }
  return balance*p.turn;
}
function order(p,moves) {
  const importance=m=>value(p.board[m.to])*10+(m.promote?value(m.promote):0)-value(p.board[m.from]);
  return moves.sort((a,b)=>importance(b)-importance(a));
}
const mate=100000;
// At higher challenge levels finish exchanges on the last capture square.
// Only examine forcing replies, with a fixed allowance for checking moves
// and recaptures so complex positions don't stall a phone.
function search(p,depth,alpha,beta,extend,at=-1) {
  const checked=depth===0 && royalCheck(p);
  const extra=depth===0 && extend.plies>0 && extend.left>0;
  if (!depth && !checked) {
    const stand=evaluation(p);
    if (!extra || at<0 || stand>=beta || !attacked(p.board,at,p.turn)) return stand;
    alpha=Math.max(alpha,stand);
  }
  const moves=royalMoves(p);
  if (!moves.length) return royalCheck(p)?-mate-depth:0;
  if (p.half>=100 || insufficient(p.board)) return 0;
  if (!depth && !extra) return evaluation(p)-28;
  if (extra) { extend.plies--; extend.left--; }
  for (const move of order(p,moves)) {
    if (!depth && !checked && move.to!==at) continue;
    const next=royalStep(p,move);
    const score=-search(next,Math.max(0,depth-1),-beta,-alpha,extend,
      p.board[move.to]!=='.' || move.promote ? move.to : -1);
    if (score>=beta) { alpha=score; break; }
    if (score>alpha) alpha=score;
  }
  if (extra) extend.plies++;
  return alpha;
}

// One, two or three plies. The gentle opponent favours activity but sometimes
// overlooks a capture. All settings take an immediate mate when available.
export function royalChoice(p,strength,rng,earlier=[],challenge=1) {
  const moves=order(p,royalMoves(p));
  let choice=null, best=-Infinity;
  const variability=[challenge>=3?120:230,challenge>=10?18:32,challenge>=22?3:9][strength];
  const plies=strength===2 ? Math.min(3,Math.max(0,Math.floor((challenge-14)/4))) : 0;
  for (const m of moves) {
    const next=royalStep(p,m);
    const result=royalResult(next,earlier);
    if (result==='mate') return m;
    const noise=rng()*variability;
    let score=result?0:-search(next,strength,-Infinity,noise-best,{plies,left:12});
    if (earlier.includes(royalKey(next))) score-=42;
    score+=noise;
    if (score>best) { best=score; choice=m; }
  }
  return choice;
}

const names={
  K:['شاه','King'], Q:['وزیر','Queen'], R:['رخ','Rook'],
  B:['فیل','Bishop'], N:['اسب','Knight'], P:['پیاده','Pawn'],
};
const outcomes={
  mate:['مات شدید. حرکت را برگردانید یا دوباره بازی کنید.','Checkmate. Undo or play again.'],
  stalemate:['مساوی، پات شد.','Draw by stalemate.'],
  material:['مساوی، مهرهٔ کافی برای مات نیست.','Draw. Neither side can checkmate.'],
  repeat:['مساوی، وضعیت سه بار تکرار شد.','Draw. The position repeated three times.'],
  fifty:['مساوی طبق قانون پنجاه حرکت.','Draw by the fifty-move rule.'],
};
const strengths=[['آسان','Gentle'],['متوسط','Steady'],['سخت','Strong']];

// Hand-drawn silhouettes. The same set of figures appears in the promotion
// tray and on the board, regardless of the user's available system fonts.
const woodcuts={
  K:'<path d="M28 20V14H22V8H28V3H36V8H42V14H36V20"/>'+
    '<path d="M18 50L21 37C3 23 15 10 32 22C49 10 61 23 43 37L46 50Z"/>'+
    '<path class="royal-line" d="M22 37Q32 34 42 37M32 22V31"/>',
  Q:'<path d="M17 50L20 38L9 16L23 28L32 10L41 28L55 16L44 38L47 50Z"/>'+
    '<circle cx="9" cy="15" r="4"/><circle cx="32" cy="9" r="4"/><circle cx="55" cy="15" r="4"/>'+
    '<path class="royal-line" d="M21 37Q32 33 43 37M24 43H40"/>',
  R:'<path d="M15 50L20 41V27L13 21V8H22V15H28V8H36V15H42V8H51V21L44 27V41L49 50Z"/>'+
    '<path class="royal-line" d="M20 27H44M21 41H43M29 27V34H35V41"/>',
  B:'<circle cx="32" cy="8" r="5"/><path d="M16 50Q24 43 22 36Q9 24 32 11Q55 24 42 36Q40 43 48 50Z"/>'+
    '<path class="royal-line" d="M40 17L30 28M24 36H40M25 41H39"/>',
  N:'<path d="M14 50C14 40 30 37 29 27L16 36L9 30L21 12L24 5L31 11L39 5L40 13Q53 20 49 50Z"/>'+
    '<path class="royal-line" d="M38 17Q47 23 43 41M15 29L17 28"/><circle cx="25" cy="20" r="2.8" class="royal-eye"/>',
  P:'<path d="M16 50Q24 43 26 31C12 22 20 8 32 8C44 8 52 22 38 31Q40 43 48 50Z"/>'+
    '<path class="royal-line" d="M24 33H40"/>',
};
function figure(piece) {
  const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
  el.setAttribute('viewBox','0 0 64 64');
  el.setAttribute('aria-hidden','true');
  el.setAttribute('class',side(piece)===white?'royal-white':'royal-black');
  el.innerHTML=woodcuts[piece.toUpperCase()]+'<path d="M16 49H48L53 55V59H11V55Z"/>'+
    '<path class="royal-gold" d="M16 54H48M23 46H41"/>';
  return el;
}

function coordinate(i,num) { return 'ABCDEFGH'[file(i)]+num(8-row(i)); }
function notation(p,move,num) {
  if (p.board[move.from].toUpperCase()==='K' && Math.abs(move.from-move.to)===2)
    return move.to>move.from?'O-O':'O-O-O';
  const mark=p.board[move.to]!=='.' || move.to===p.ep && p.board[move.from].toUpperCase()==='P'?' × ':' → ';
  return coordinate(move.from,num)+mark+coordinate(move.to,num)+(move.promote?' = '+move.promote:'');
}

// Rebuild the score sheet from saved turns so undo and old games agree.
function journal(positions,t,num) {
  if (positions.length<2) return null;
  const sheet = h('details',{class:'royal-history'},
    h('summary',{},t(['حرکت‌ها','Move history'])+' · '+num(positions.length-1)));
  // Keep long games cheap to redraw while the sheet is folded away.
  sheet.addEventListener('toggle',()=>{
    if (sheet.open && !sheet.querySelector('ol')) sheet.append(historyRows(positions,t,num));
  });
  return sheet;
}
function historyRows(positions,t,num) {
  const turns=[];
  for (let i=1;i<positions.length;i+=2) {
    const turn=h('li',{},h('span',{},num((i+1)/2)));
    for (const j of [i,i+1]) {
      const before=positions[j-1], move=positions[j]?.last;
      if (!move) continue;
      const piece=before.board[move.from];
      turn.append(h('span',{},figure(piece),
        h('span',{class:'sr-only'},t(names[piece.toUpperCase()])),notation(before,move,num)));
    }
    turns.push(turn);
  }
  return h('ol',{dir:'ltr'},turns.reverse());
}

// A short press still activates the native button. Only start moving after
// crossing a small threshold, and never commit an illegal or cancelled drop.
function dragPieces(stage,p,moves,select,redraw) {
  let drag=null;
  stage.onpointerdown=e=>{
    const cell=e.target.closest('[data-square]');
    if (!cell||!e.isPrimary||e.button!==0) return;
    const from=Number(cell.dataset.square), options=moves.filter(m=>m.from===from);
    if (!options.length) return;
    cell.setPointerCapture(e.pointerId);
    drag={cell,from,options,id:e.pointerId,x:e.clientX,y:e.clientY,box:stage.getBoundingClientRect()};
  };
  stage.onpointermove=e=>{
    if (drag?.id!==e.pointerId) return;
    const {box,cell,x,y,options}=drag;
    const dx=e.clientX-x, dy=e.clientY-y;
    if (!drag.active) {
      if (Math.hypot(dx,dy)<8) return;
      drag.active=true;
      stage.querySelectorAll('.royal-dot,.royal-capture').forEach(node=>node.classList.remove('royal-dot','royal-capture'));
      cell.classList.add('royal-lift');
      for (const {to} of options) stage.children[to].classList.add(p.board[to]==='.'?'royal-dot':'royal-capture');
    }
    cell.firstChild.style.transform='translate('+dx+'px,'+dy+'px) scale(1.08)';
    stage.querySelector('.royal-over')?.classList.remove('royal-over');
    drag.to=square(Math.floor((e.clientX-box.left)*8/box.width),Math.floor((e.clientY-box.top)*8/box.height));
    if (options.some(m=>m.to===drag.to)) stage.children[drag.to].classList.add('royal-over');
  };
  stage.onpointerup=stage.onpointercancel=e=>{
    if (drag?.id!==e.pointerId) return;
    const drop=drag;
    drag=null;
    if (!drop.active||!stage.isConnected) return;
    const {box}=drop;
    const to=square(Math.floor((e.clientX-box.left)*8/box.width),Math.floor((e.clientY-box.top)*8/box.height));
    if (e.type==='pointerup'&&drop.options.some(m=>m.to===to)) select(to,drop.from);
    else redraw();
  };
}

export function royal(ctx) {
  const {root,level,t,num}=ctx;
  const seed=Math.floor(ctx.rng()*4294967296);
  const fresh=strength=>({id:'royal',strength,positions:[royalStart()],selected:null});
  let s=ctx.state?.id==='royal' ? structuredClone(ctx.state) : fresh(level<5?0:level<12?1:2);
  let timer, finished=false;
  const here=()=>s.positions.at(-1);
  const save=()=>ctx.save(structuredClone(s));
  const button=(text,action,cls,disabled=false)=>h('button',{type:'button',class:'royal-'+cls,disabled,onClick:action},text);
  const short=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pick=choice=>{
    s.selected=choice;
    s.promotion=null;
    s.hint=null;
  };

  function play(move,dragged=false) {
    if (finished) return;
    const p=here();
    const capture=p.board[move.to]!=='.' || (move.to===p.ep && p.board[move.from].toUpperCase()==='P');
    s.positions.push({...royalStep(p,move),last:move});
    pick(null);
    ctx.sound?.(capture?'good':p.turn===white?'tap':'turn');
    save();
    draw(true,dragged);
    if (capture && !short() && !finished) {
      const rect=root.querySelector('[data-square="'+move.to+'"]').getBoundingClientRect();
      ctx.burst?.(rect.x+rect.width/2,rect.y+rect.height/2,'spark');
    }
  }

  function undo() {
    clearTimeout(timer);
    ctx.assist?.('undo');
    // During the opponent's pause only the player's move is on the stack.
    do { if (s.positions.length>1) s.positions.pop(); } while (here().turn===black && s.positions.length>1);
    pick(null);
    ctx.sound?.('undo');
    save();draw();
  }

  function draw(animate=false,dragged=false) {
    clearTimeout(timer);
    const keyboard=root.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    const p=here(), moves=royalMoves(p), earlier=s.positions.slice(0,-1).map(pos=>royalKey(pos));
    const result=royalResult(p,earlier,moves), checked=royalCheck(p);
    const victory=result==='mate' && p.turn===black;
    if (animate && result && !victory) ctx.assist?.(result==='mate'?'retry':'miss');
    const waiting=p.turn===black&&!result;
    const previous=s.positions.at(-2);
    const computerMove=previous && p.turn===white && p.last ? notation(previous,p.last,num) : '';
    const selected=moves.filter(m=>m.from===s.selected);
    const message=victory?t(['مات کردید!','Checkmate!']):
      result?t(outcomes[result]):
      waiting?t(['نوبت سیاه است…','Black is thinking…']):
      s.promotion?t(['مهرهٔ جدید را انتخاب کنید.','Promote your pawn.']):
      s.hint?t(['حرکت پیشنهادی','Try this move']):
      s.selected!=null?t(names[p.board[s.selected].toUpperCase()])+' · '+t(['مقصدها','Destinations'])+' '+num(new Set(selected.map(m=>m.to)).size):
      checked?t(['کیش هستید. شاه را نجات دهید.','In check. Protect your king.']):
      computerMove?t(['حرکت سیاه','Black played']):
      t(['سفید بازی می‌کنید. مهره‌ای را بزنید.','You play White. Pick a piece.']);
    const notationText=!waiting&&!result&&!s.promotion &&
      (s.hint?notation(p,s.hint,num):s.selected==null&&!checked?computerMove:'');
    const status=h('p',{class:'royal-status',role:'status'},message,
      notationText&&h('b',{dir:'ltr'},notationText));
    const stage=h('div',{class:'royal-board',dir:'ltr'});
    function select(i,from=null) {
      if (finished||waiting||result) return;
      if (side(p.board[i])===white) {
        pick(s.selected===i?null:i);
      } else {
        const options=from==null?selected.filter(m=>m.to===i):moves.filter(m=>m.from===from&&m.to===i);
        if (!options.length) return;
        if (options.length===1) return play(options[0],from!=null);
        if (from!=null) pick(from);
        s.promotion=options;
      }
      ctx.sound?.('tap');save();draw();
    }
    for (let i=0;i<64;i++) {
      const piece=p.board[i], empty=piece==='.';
      const target=selected.some(m=>m.to===i);
      const legal=moves.some(m=>m.from===i);
      const danger=checked && piece===own('K',p.turn);
      const position=coordinate(i,num);
      const classes=['royal-cell',(file(i)+row(i))%2?'royal-dark':'royal-light'];
      if (i===s.selected) classes.push('royal-selected');
      if (p.last && (i===p.last.from || i===p.last.to)) classes.push('royal-last');
      if (danger) classes.push('royal-check');
      if (target) classes.push(empty?'royal-dot':'royal-capture');
      if (s.hint?.to===i) classes.push('royal-tip');
      const landing=animate&&!dragged&&p.last?.to===i;
      if (landing) classes.push('royal-land');
      const color=side(piece)===white?['سفید','White']:['سیاه','Black'];
      const type=names[piece.toUpperCase()];
      const name=empty?t(['خانه','Square']):t([type[0]+' '+color[0],color[1]+' '+type[1]]);
      stage.append(h('button',{
        type:'button',class:classes.join(' '),'data-square':i,'data-coord':coordinate(i,String),
        style:landing?'--dx:'+(file(p.last.from)-file(i))*110+'%;--dy:'+(row(p.last.from)-row(i))*110+'%':null,
        'aria-label':name+' '+position+(target?t(['، مقصد',', destination']):''),
        'aria-pressed':String(s.selected===i),disabled:!!result||waiting||!!s.promotion||(!target&&!legal),
        onClick:()=>select(i),
      },!empty&&figure(piece)));
    }
    if (!waiting&&!result&&!s.promotion) dragPieces(stage,p,moves,select,draw);
    const actions=h('div',{class:'royal-actions'});
    if (s.promotion) {
      for (const move of s.promotion) {
        const choice=button(figure(move.promote),()=>play(move),'promote');
        choice.setAttribute('aria-label',t(names[move.promote]));
        actions.append(choice);
      }
      actions.append(button(t(['لغو','Cancel']),()=>{pick(null);save();draw();},'cancel'));
    } else {
      const difficulty=h('select',{
        class:'royal-strength','aria-label':t(['سختی حریف','Opponent strength']),
        onChange:e=>{s.strength=Number(e.target.value);save();draw();},
      },strengths.map((label,i)=>h('option',{value:i,selected:s.strength===i},t(label))));
      const hint=button(t(['راهنما','Hint']),()=>{
        const m=royalChoice(p,2,()=>.5,earlier,level);
        if (!s.hint) ctx.assist?.('hint');
        s.selected=m.from;s.hint=m;
        ctx.sound?.('hint');save();draw();
      },'hint',waiting);
      const again=button(t(['از نو','Play again']),()=>{
        if (ctx.ease?.()) return;
        s=fresh(s.strength);save();draw();
      },'again');
      if (!victory) actions.append(result?again:hint,button(t(['برگردان','Undo']),undo,'undo',s.positions.length<2),difficulty);
    }
    const axis=(name,labels)=>h('div',{class:'royal-'+name,'aria-hidden':'true'},
      labels.map(text=>h('span',{},text)));
    const frame=h('div',{class:'royal-frame',dir:'ltr'},
      axis('ranks',[8,7,6,5,4,3,2,1].map(n=>num(n))),stage,axis('files',[...'ABCDEFGH']));
    root.replaceChildren(h('div',{class:'royal-game'},status,frame,actions,journal(s.positions,t,num)));
    const first=root.querySelector('[data-coord="E2"]:enabled') || root.querySelector('button:enabled');
    first?.classList.add('royal-first');
    if (keyboard && !victory) {
      const next=root.querySelector('.royal-tip:enabled') ||
        root.querySelector('.royal-dot:enabled,.royal-capture:enabled') || first;
      next?.focus({preventScroll:true});
    }
    if (victory) { finished=true;ctx.win(); }
    else if (waiting) {
      let x=seed ^ Math.imul(s.positions.length,2654435761);
      const rng=()=>((x=Math.imul(x,1664525)+1013904223)>>>0)/4294967296;
      const reply=()=>{
        if (finished || !root.isConnected) return;
        if (document.hidden || document.querySelector('dialog[open]')) {
          timer=setTimeout(reply,250);return;
        }
        play(royalChoice(p,s.strength,rng,earlier,level));
      };
      timer=setTimeout(reply,short()?120:470);
    }
  }
  draw();
  return ()=>{finished=true;clearTimeout(timer);};
}
