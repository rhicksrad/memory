import { packVoices } from '../tools/site.mjs';
import clips from '../js/george-index.js';
import { voiceEdition } from '../tools/render-george.mjs';
// Offline release builder. All three paths must be outside this checkout.
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  cpSync,
  readdirSync,
  existsSync,
  realpathSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, sep } from 'node:path';
import { randomBytes, createCipheriv, createHash } from 'node:crypto';
import { validate, backdropFiles } from '../js/chapters.js';
const [source, keyPath, output] = process.argv.slice(2).map((p) => resolve(p));
const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)));
if (!output || existsSync(output))
  throw Error('Supply a private edition, key path and unused output directory');
for (const path of [source, keyPath, output]) {
  const actual = realpathSync(existsSync(path) ? path : dirname(path));
  if (actual === root || actual.startsWith(root + sep))
    throw Error('Private input, key and output must stay outside this repo');
}
process.chdir(root);
const text = (p) => read(p, 'utf8');
const data = text(source).split('<script id="edition" type="application/json">')[1]?.split('</script>')[0];
let edition;
try {
  edition = JSON.parse(data);
} catch {
  // Never include a snippet of the private source in a parsing error.
  throw Error('Invalid private edition JSON');
}
const { reminders } = validate(edition);
const upgrades = reminders?.automatic === true ? reminders.upgradeFrom ?? [] : [];
if (!Array.isArray(upgrades) || !upgrades.every((v) => typeof v === 'string' && /^[a-f0-9]{16}$/.test(v)))
  throw Error('Invalid reminder upgrade versions');
if (reminders !== undefined) {
  const { origin, capability, photo } = reminders ?? {};
  // Only an exact HTTPS hostname can be interpolated into the CSP. In
  // particular, URL parsing alone would also allow a wildcard hostname.
  if (
    typeof origin !== 'string' ||
    !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin ||
    typeof capability !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(capability) ||
    typeof photo !== 'string' ||
    !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo)
  )
    throw Error('Invalid reminder configuration');
}
if (!existsSync(keyPath))
  write(keyPath, randomBytes(32).toString('base64url'), { mode: 0o600, flag: 'wx' });
const key = Buffer.from(text(keyPath).trim(), 'base64url');
if (key.length !== 32) throw Error('Wrong key length');
if (reminders && reminders.capability === key.toString('base64url'))
  throw Error('The reminder capability must be independent of the pairing key');
const content = process.argv.includes('--george')
  ? JSON.stringify(await voiceEdition(edition, clips)) : data;
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const payload = Buffer.concat([iv, cipher.update(content, 'utf8'), cipher.final(), cipher.getAuthTag()]);
mkdirSync(output);
const out = (name, body) => write(resolve(output, name), body);
for (const path of [
  'assets/fonts',
  'assets/icons',
  ...backdropFiles,
  'css/book.css',
  'css/english-boards.css',
  'js/book.js',
  'js/flip.js',
  'js/narration.js',
  'js/voice-files.js',
  'js/puzzles.js',
  'js/word-clues.js',
  'js/classics.js',
  'js/classics-en.js',
  'js/en-cross.js',
  'js/en-groups.js',
  'js/parlour.js',
  'js/catalog.js',
  'js/everyday.js',
  'assets/art/everyday',
  'assets/art/games',
  'js/book-storage.js',
  'js/chapters.js',
  'js/ui.js',
  'js/icons.js',
  'js/i18n.js',
  'js/store.js',
  'js/scheduler.js',
  'manifest.webmanifest',
]) {
  cpSync(path, resolve(output, path), { recursive: true });
}
packVoices(output);
out('book.bin', payload);
out('lock.js', text('deploy/lock.js'));
const styles = [text('css/book.css'), text('deploy/gate.css')];
if (reminders) {
  out('reminders.js', text('deploy/reminders.js'));
  out('reminder-client.js', text('deploy/reminder-client.js'));
  styles.push(text('deploy/reminders.css'));
}
out('css/book.css', styles.join('\n'));
out(
  'index.html',
  text('index.html')
    .replace('js/entry.js', 'lock.js')
    .replace('<div id="app">', '<div id="app">' + text('deploy/form.html'))
    .replace('<a href="about.html">About Keep in Mind</a>', ''),
);
out(
  '_headers',
  `/*
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  X-Robots-Tag: noindex, nofollow, noarchive
  Permissions-Policy: microphone=(), camera=(), geolocation=()
  Content-Security-Policy: default-src 'self';${reminders ? " connect-src 'self' " + reminders.origin + ';' : ''} script-src 'self'; img-src 'self' data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; form-action 'none'; base-uri 'none'
  Cache-Control: no-cache
`,
);
const files = readdirSync(output, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== '_headers')
  .map((f) =>
    resolve(f.parentPath, f.name)
      .slice(output.length + 1)
      .split(sep)
      .join('/'),
  )
  .sort();
const worker = text('deploy/private-sw.js').replace('__REMINDER_UPGRADES__', upgrades.join(','));
const hash = createHash('sha256').update(worker);
for (const f of files) hash.update(f).update(read(resolve(output, f)));
const revision = hash.digest('hex').slice(0, 16);
out(
  'sw.js',
  worker.replace('__VERSION__', revision).replace('__FILES__', JSON.stringify(files)),
);
console.log('Built encrypted release', revision);
