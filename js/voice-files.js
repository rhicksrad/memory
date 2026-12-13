// Local development uses one MP3 per phrase. The published index points to
// byte ranges in groups of MP3s, addressed by the hash of the whole group.
export function audioFile(entry) {
  return 'assets/george/' + (Array.isArray(entry) ? entry[0] : entry + '.mp3');
}

export function extractAudio(bytes, entry) {
  const [start, end] = Array.isArray(entry) ? [entry[1], entry[2]] : [0, bytes.byteLength];
  if (start < 0 || start >= end || end > bytes.byteLength) throw Error('Incomplete voice data');
  return new Blob([new Uint8Array(bytes, start, end - start)], {type:'audio/mpeg'});
}
