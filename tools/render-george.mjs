import { execFileSync } from 'node:child_process';

// Voice Studio listens only on this machine. Keep private text out of URLs,
// filenames, command arguments and error messages.
export async function renderGeorge(text) {
  const response = await fetch('http://127.0.0.1:7865/generate', {
    method: 'POST', redirect: 'error', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({voice:'bm_george', text, speed:0.9}),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw Error('George generation failed: ' + response.status);
  return execFileSync('ffmpeg', [
    '-loglevel','error','-i','pipe:0','-codec:a','libmp3lame','-b:a','64k','-f','mp3','pipe:1',
  ], {input:Buffer.from(await response.arrayBuffer())});
}

export async function voiceEdition(book, publicClips) {
  const photos = book.photoWords?.flat() || [];
  const lines = [
    ...[...book.words, ...photos].flatMap(row => [row[1], row[3]]),
    ...photos.map(row => row[1] + '. ' + row[3]),
    ...(book.pairEndings || []).map(row => row[3][1]),
  ];
  const clips = Object.create(null);
  for (const line of lines) {
    const key = line.trim().toLowerCase();
    if (key && !Object.hasOwn(publicClips, key) && !clips[key])
      clips[key] = (await renderGeorge(line)).toString('base64');
  }
  return {...book, george: clips};
}
