// A stage is a visible level and a reproducible seed. Challenge is the
// input to the game's generator. Keep both fixed for an entire board.
const ceiling = 26;
const bound = value => Math.max(1, Math.min(ceiling,value));

export function currentRound(progress) {
  if (progress.adapt) return progress.adapt;
  // Old games may reconstruct an answer, deal or move log from their exact
  // level. Preserve that generator until the board is finished or replaced.
  if (progress.state) return {challenge:progress.level, streak:0, legacy:true};
  return {challenge:bound(progress.level), streak:0};
}

export function recordAssist(round,kind) {
  if (round.replay || !['retry','hint','undo','miss'].includes(kind)) return round;
  const count = round[kind] || 0;
  if (count >= 8) return round;
  return {...round,[kind]:count+1};
}

// One accidental tap, undo or draw is ordinary play. A couple of losses,
// several hints or a sustained run of corrections should offer some relief.
function struggle({retry=0,hint=0,undo=0,miss=0}) {
  return 3*retry + 2*hint + undo + miss;
}

export function easierRound(round) {
  if (round.replay || round.challenge<=1 || struggle(round)<6) return null;
  const step = Math.max(2,Math.ceil(round.challenge/4));
  return {challenge:bound(round.challenge-step),streak:0};
}

export function advanceRound(round) {
  if (round.replay) return round.replay;
  const relief = easierRound(round);
  if (relief) return relief;
  if (struggle(round)>=2) {
    // Move past the single-move introduction even if it required help.
    return {challenge:bound(Math.max(2,round.challenge)),streak:0};
  }
  const streak = Math.min(3,round.streak+1);
  return {challenge:bound(round.challenge+1+streak),streak};
}

// Practice repeats the same layout without counting a second result or
// erasing the challenge already earned for the next new board.
export function replayRound(round) {
  return {...round,replay:advanceRound(round)};
}
