// Draw-one Klondike. Cards are 13 * suit + rank - 1, with red suits first
// and third. Locations 0..6 are columns, 7 waste, 8..11 foundations.
export const WASTE = 7, HOME = 8;
export const rank = c => c%13+1;
export const suit = c => Math.floor(c/13);
const sum = a => a.reduce((n,v)=>n+v,0);
export const banked = s => sum(s.home);
export const points = s => banked(s)*10 + (21-sum(s.hidden))*5 +
  (24-s.pack.length-s.waste.length)*5 + (banked(s)===52 ? 2*Math.max(0,180-s.moves) : 0);
export const foundation = (s,i) => s.home[i] ? i*13+s.home[i]-1 : null;
function source(s,i) {
  if (i===WASTE) return s.waste;
  if (i<HOME) return s.stacks[i];
  const c=foundation(s,i-HOME);
  return c==null ? [] : [c];
}
function fits(c,top) {
  return top==null ? rank(c)===13 : rank(c)+1===rank(top) && (suit(c)+suit(top))%2===1;
}
// All face-up portions of the tableau are descending, alternating runs.
export function destinations(s,i,j) {
  if(!Number.isInteger(i)||i<0||i>=HOME+4||!Number.isInteger(j)||j<0)return [];
  const pile=source(s,i), c=pile[j], targets=[];
  if (c==null || j<(s.hidden[i]??pile.length-1)) return targets;
  if (i<HOME && j===pile.length-1 && s.home[suit(c)]+1===rank(c)) targets.push(HOME+suit(c));
  for(let k=0;k<7;k++) if (i!==k && fits(c,s.stacks[k].at(-1))) targets.push(k);
  return targets;
}
export function playCard(s,move) {
  if (move==='draw') {
    if(s.pack.length) s.waste.push(s.pack.pop());
    else if(s.waste.length) { s.pack=s.waste.reverse();s.waste=[]; }
    else return false;
  } else {
    const [from,j,to]=move;
    if(!destinations(s,from,j).includes(to)) return false;
    const cards=source(s,from).splice(j);
    if(from>=HOME) s.home[from-HOME]--;
    else if(from<WASTE && s.hidden[from] && s.hidden[from]===j) s.hidden[from]--;
    if(to>=HOME) s.home[to-HOME]++;
    else s.stacks[to].push(...cards);
  }
  s.moves++;
  return true;
}

// A deterministic forward player also checks each shuffle before offering
// it. Prefer exposing hidden cards and avoid shuffling the same run around.
function suggest(s) {
  const clear=!s.pack.length&&!s.waste.length&&!s.hidden.some(Boolean);
  let best=0, move=null;
  function consider(score,i,j,k) {
    if(score>best) {best=score;move=[i,j,k];}
  }
  for(let i=0;i<=WASTE;i++){
    const a=source(s,i);
    if(!a.length)continue;
    const j=a.length-1,c=a[j],r=rank(c),color=suit(c)%2;
    const lo=s.hidden[i]??j;
    if(s.home[suit(c)]===r-1){
      const safe=clear || r<3 || Math.min(s.home[1-color],s.home[3-color])>=r-1;
      consider(safe?100:16,i,j,HOME+suit(c));
    }
    for(let k=0;k<7;k++){
      if(k===i)continue;
      const top=s.stacks[k].at(-1);
      if(fits(a[lo],top) && (top!=null||lo>0||i===WASTE)){
        consider(i===WASTE ? 11 : lo ? 65+lo : 26,i,lo,k);
      } else if(i<WASTE && top!=null){
        // Split a run when the card exposed by doing so can go home.
        const start=j-(rank(top)-1-rank(c));
        const below=a[start-1];
        if(start>lo && start<=j && fits(a[start],top) && s.home[suit(below)]===rank(below)-1)
          consider(37,i,start,k);
      }
    }
  }
  return move || ((s.pack.length||s.waste.length) ? 'draw' : null);
}
function copy(s) {
  return {...s,stacks:s.stacks.map(a=>a.slice()),hidden:s.hidden.slice(),
    home:s.home.slice(),pack:s.pack.slice(),waste:s.waste.slice()};
}
export function solveDeal(start,limit=150) {
  const s=copy(start), path=[];
  let draws=0;
  while(banked(s)<52 && path.length<limit) {
    const move=suggest(s);
    if(!move || !playCard(s,move))return null;
    draws=move==='draw'?draws+1:0;
    if(draws>s.pack.length+s.waste.length+1)return null;
    path.push(move);
  }
  return banked(s)===52 ? path : null;
}
function alternative(s,scanStock) {
  // A player may leave the original route. Try a different exposed run,
  // a card from a foundation or one complete stock pass before giving up.
  const trial=copy(s);
  const count=scanStock?trial.pack.length+trial.waste.length+1:0;
  for(let turn=0;turn<=count;turn++){
    for(let i=turn?WASTE:0;i<=(turn?WASTE:11);i++){
      const pile=source(trial,i);
      for(let j=trial.hidden[i]??pile.length-1;j<pile.length;j++){
        for(const to of destinations(trial,i,j)){
          const next=copy(trial);
          playCard(next,[i,j,to]);
          if(solveDeal(next))return turn?'draw':[i,j,to];
        }
      }
    }
    if(!playCard(trial,'draw'))break;
  }
  return null;
}
export function cardHint(s) {
  const path=solveDeal(s);
  if(path)return path[0];
  const move=alternative(s,true);
  if(move)return move;
  // A different choice may only be relevant after an intervening play.
  // Check a short stretch ahead before suggesting a rewind.
  const trial=copy(s),first=suggest(s);
  for(let k=0;k<8;k++){
    const step=suggest(trial);
    if(!step||!playCard(trial,step))break;
    if(alternative(trial,false))return first;
  }
  // A legal draw without a verified continuation can send the player
  // around the stock forever. Let the table offer a reversible step back.
  return null;
}

function deal(cards) {
  const stacks=Array.from({length:7},(_,i)=>cards.splice(0,i+1));
  return {hidden:[0,1,2,3,4,5,6],stacks,home:[0,0,0,0],pack:cards,waste:[],moves:0};
}
export function klondikeDeal(level,rng) {
  // Pick increasingly involved winning lines. Random shuffles with no
  // verified finish are discarded. The fallback also works with a fixed RNG.
  const target=94+Math.min(26,level)*2;
  let choice,best=Infinity;
  for(let n=0;n<42;n++) {
    const cards=Array.from({length:52},(_,i)=>i);
    for(let i=51;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    const s=deal(cards);
    const solution=solveDeal(s);
    if(!solution)continue;
    const penalty=Math.abs(solution.length-target)+(solution[0]==='draw'?12:0);
    if(penalty<best){choice=s;best=penalty;}
    if(penalty<=6)break;
  }
  if(choice)return choice;
  const order=Array.from({length:52},(_,i)=>i%4*13+Math.floor(i/4));
  const s=deal(order);
  s.stacks.forEach(a=>a.reverse());
  s.pack.reverse();
  return s;
}
