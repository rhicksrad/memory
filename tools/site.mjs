import { publicFiles } from '../js/site-files.js';
// Deploy a small set of audio files while keeping individual MP3s editable.
// Each index entry records [file, start, end] in bytes. No audio is re-encoded.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import clips from '../js/george-index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
export function packVoices(output) {
  const index = {};
  let parts = [], size = 0;
  mkdirSync(join(output, 'assets/george'), {recursive:true});
  mkdirSync(join(output, 'js'), {recursive:true});
  function flush() {
    if (!parts.length) return;
    const bytes = Buffer.concat(parts.map(part => part.data));
    const file = createHash('sha256').update(bytes).digest('hex').slice(0, 20) + '.bin';
    writeFileSync(join(output, 'assets/george', file), bytes);
    for (const {text, start, data} of parts) index[text] = [file, start, start + data.length];
    parts = [];
    size = 0;
  }
  // Keep adjacent words and examples together, with a modest first play download.
  for (const [text, id] of Object.entries(clips)) {
    const data = readFileSync(join(root, 'assets/george', id + '.mp3'));
    if (size + data.length > 384 * 1024) flush();
    parts.push({text, start: size, data});
    size += data.length;
  }
  flush();
  writeFileSync(join(output, 'js/george-index.js'), 'export default ' + JSON.stringify(index) + ';\n');
  return index;
}

export function buildSite(output) {
  mkdirSync(output);
  for (const path of publicFiles) cpSync(join(root, path), join(output, path));
  packVoices(output);
  // An atomic cache needs a distinct name even for a CSS-only change.
  const worker = readFileSync(join(root,'sw.js'),'utf8');
  const digest = createHash('sha256').update(worker);
  const checks = {};
  for (const path of [...publicFiles,'js/george-index.js']) {
    const data = readFileSync(join(output,path));
    digest.update(path).update(data);
    if (!path.startsWith('assets/')) checks[path] = createHash('sha256').update(data).digest('hex');
  }
  const revision = digest.digest('hex').slice(0,16);
  writeFileSync(join(output,'sw.js'),worker.replace(/kim-v[0-9]+/, 'kim-'+revision)
    .replace('/* SHA256 */ {}', JSON.stringify(checks)));
  writeFileSync(join(output, '.nojekyll'), '');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildSite(resolve(process.argv[2] || '_site'));
