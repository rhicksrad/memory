// Generate this last, after the final encrypted book and application code
// have been assembled. Only hashes of the shipped bytes enter the worker.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';

export function buildPrivateWorker(output, upgrades = [], bellOrigin = '') {
  const files = readdirSync(output,{recursive:true,withFileTypes:true})
    .filter(f=>f.isFile())
    .map(f=>relative(output,resolve(f.parentPath,f.name)).split(sep).join('/'))
    .filter(f=>f!=='sw.js' && f!=='_headers')
    .sort();
  const digests = {};
  for (const path of files) {
    if (path.startsWith('assets/music/travels/')) continue;
    const bytes = readFileSync(resolve(output,path));
    digests[path==='index.html' ? './' : path] = createHash('sha256').update(bytes).digest('hex');
  }
  const worker = readFileSync(new URL('./private-sw.js',import.meta.url),'utf8')
    .replace('__REMINDER_UPGRADES__',upgrades.join(','))
    .replace('__BELL_ORIGIN__',bellOrigin)
    .replace('/* SHA256 */ {}',JSON.stringify(digests));
  const hash = createHash('sha256').update(worker);
  for (const path of files) hash.update(path).update(readFileSync(resolve(output,path)));
  const revision = hash.digest('hex').slice(0,16);
  writeFileSync(resolve(output,'sw.js'),
    worker.replace('__VERSION__',revision).replace('__FILES__',JSON.stringify(files)));
  return revision;
}
