import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { buildPrivateWorker } from '../deploy/worker-build.mjs';
import { optionalFile, publicFiles, sharedFiles } from '../js/site-files.js';

function simulate(t,{stale=false}={}) {
  const output=mkdtempSync(join(tmpdir(),'offline-version-'));
  t.after(()=>rmSync(output,{recursive:true,force:true}));
  const files={'index.html':'new page','same.mp3':'unchanged','game.js':'new code','book.bin':'sealed'};
  for (const [name,value] of Object.entries(files)) writeFileSync(join(output,name),value);
  const version=buildPrivateWorker(output);
  assert.equal(buildPrivateWorker(output),version,'rebuilding must exclude the prior worker');
  const source=readFileSync(join(output,'sw.js'),'utf8');
  const received={}, requests=[], scope='https://example.test/';
  let install;
  const self={
    registration:{scope,active:{}},
    addEventListener(type,handler){if(type==='install')install=handler;},
    skipWaiting(){assert.fail('interrupted existing game');},
  };
  const name=url=>url.pathname.slice(1) || 'index.html';
  const caches={
    match: async url=>new Response(name(url)==='game.js'?'old code':files[name(url)]),
    open: async()=>({put:async(url,response)=>{received[name(url)]=await response.text();}}),
  };
  const fetch=async url=>{
    const path=name(url);
    requests.push(path);
    const wrong=path==='game.js' && (stale || !url.search);
    return new Response(wrong?'old code':files[path],{
      headers:{'Content-Type':path==='index.html'?'text/html':'text/javascript'},
    });
  };
  runInNewContext(source,{self,caches,fetch,crypto,URL,setTimeout:fn=>fn()});
  let done;
  install({waitUntil:p=>done=p});
  return {done,received,requests,files};
}

test('an update reuses matching bytes, fetches fresh HTML and rejects stale JavaScript even with a 200',async t=>{
  const run=simulate(t);
  await run.done;
  assert.deepEqual(run.received,run.files);
  assert.deepEqual(run.requests.sort(),['game.js','game.js','index.html']);
});

test('a persistently stale edge cannot replace a working family release',async t=>{
  const run=simulate(t,{stale:true});
  await assert.rejects(run.done,/Incomplete release file game.js/);
  assert.equal(run.requests.filter(path=>path==='game.js').length,4);
  assert.equal(run.received['game.js'],undefined);
});

test('the public worker keeps an open release intact without fetching cached scripts again',async()=>{
  const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8').replace(/^import .*;$/gm,'');
  const scope='https://example.test/memory/';
  let handle,requestCount=0;
  const self={registration:{scope},addEventListener(type,handler){if(type==='fetch')handle=handler;}};
  const caches={open:async()=>({match:req=>req.url.endsWith('game.js')?'active code':undefined})};
  runInNewContext(source,{self,caches,publicFiles:[],optionalFile,URL,fetch:async()=>{requestCount++;return 'new code';}});
  function read(path) {
    let result;
    handle({request:new Request(scope+path),respondWith(p){result=p;}});
    return result;
  }
  assert.equal(await read('game.js'),'active code');
  assert.equal(requestCount,0);
  assert.equal(await read('uncached.js'),'new code');
  assert.equal(requestCount,1);
});

test('the public install also rejects a stale script and caches the retry under the original path', async () => {
  const scope = 'https://example.test/memory/';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('new code'));
  const checks = { 'game.js': Buffer.from(digest).toString('hex') };
  const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8')
    .replace(/^import .*;$/gm, '').replace('/* SHA256 */ {}', JSON.stringify(checks));
  let install;
  const self = { registration: { scope }, addEventListener(type, fn) { if (type === 'install') install = fn; } };
  const requests = [], writes = [];
  const caches = { open: async () => ({
    add: async () => {},
    put: async (request, response) => writes.push([request.url, await response.text()]),
  }) };
  const fetch = async url => {
    requests.push(url);
    return new Response(url.search ? 'new code' : 'old code');
  };
  runInNewContext(source, {
    self, caches, crypto, fetch, URL, Request, setTimeout: fn => fn(),
    publicFiles: ['game.js'], optionalFile, clips: {}, audioFile: () => {},
  });
  let done;
  install({waitUntil: p => done = p});
  await done;
  assert.equal(requests.length, 2);
  assert.deepEqual(writes, [[scope + 'game.js', 'new code']]);
});

// Reading-room art and music must never decide whether the app installs.
const room = 'assets/art/tarot/cards/1.webp';

test('both workers agree on which files may follow the install, and the release note ships', () => {
  const template = readFileSync(new URL('../deploy/private-sw.js', import.meta.url), 'utf8');
  const optional = runInNewContext('(' + /const optional = ([^;]+);/.exec(template)[1] + ')');
  const later = publicFiles.filter(optionalFile);
  assert.ok(later.length > 150 && later.includes(room) && later.includes('assets/audio/setar.mp3'));
  for (const path of publicFiles) assert.equal(optional(path), optionalFile(path), path);
  for (const path of ['js/oracle-book/tarot-view.js', 'css/oracle-book.css', 'assets/art/tarot.webp', 'js/hafez-deck.js', 'index.html'])
    assert.equal(optionalFile(path), false, path);
  assert.ok(sharedFiles.includes('new-games.json'));
});

test('the public worker installs without the reading rooms, then fetches them and keeps one opened early', async () => {
  const scope = 'https://example.test/memory/';
  const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8').replace(/^import .*;$/gm, '');
  const handlers = {}, stored = new Map(), requests = [];
  let roomsUp = false;
  const self = {
    registration: { scope }, clients: { claim: async () => {} },
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  const cache = {
    add: async request => { requests.push(request.url); stored.set(request.url, new Response('shell')); },
    put: async (request, response) => { stored.set(String(request.url || request), response); },
    match: async request => stored.get(String(request.url || request))?.clone(),
  };
  const caches = { open: async () => cache, keys: async () => [] };
  const fetch = async request => {
    const url = String(request.url || request);
    requests.push(url);
    if (!roomsUp) throw Error('offline');
    return new Response('painting', { headers: { 'Content-Type': 'image/webp' } });
  };
  runInNewContext(source, {
    self, caches, crypto, fetch, URL, Request, setTimeout: fn => fn(),
    publicFiles: ['game.js', room, 'assets/audio/harp.mp3'], optionalFile, clips: {}, audioFile: () => {},
  });
  const run = async type => { let done; handlers[type]({ waitUntil: p => done = p }); await done; };
  await run('install');
  assert.deepEqual(requests.sort(), [scope, scope + 'game.js', scope + 'js/george-index.js']);
  // Activation survives every room being unreachable.
  await run('activate');
  assert.equal(stored.has(scope + room), false);
  roomsUp = true;
  let reply;
  handlers.fetch({ request: new Request(scope + room), respondWith(p) { reply = p; } });
  assert.equal(await (await reply).text(), 'painting');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(await stored.get(scope + room).text(), 'painting');
  await run('activate');
  assert.ok(stored.has(scope + 'assets/audio/harp.mp3'));
});

test('the private worker installs without the reading rooms and only ever keeps verified art', async t => {
  const output = mkdtempSync(join(tmpdir(), 'offline-rooms-'));
  t.after(() => rmSync(output, { recursive: true, force: true }));
  mkdirSync(join(output, 'assets/art/tarot/cards'), { recursive: true });
  const files = { 'index.html': 'page', 'game.js': 'code', [room]: 'painting' };
  for (const [name, value] of Object.entries(files)) writeFileSync(join(output, name), value);
  buildPrivateWorker(output);
  const scope = 'https://example.test/';
  const handlers = {}, stored = new Map(), requests = [];
  let served = 'old home';
  const self = {
    registration: { scope }, clients: { claim: async () => {}, matchAll: async () => [] },
    addEventListener(type, fn) { handlers[type] = fn; }, skipWaiting() {},
  };
  const cache = {
    put: async (url, response) => { stored.set(String(url.href || url), response); },
    match: async url => stored.get(String(url.href || url))?.clone(),
  };
  const caches = { open: async () => cache, keys: async () => [], match: async () => undefined, delete: async () => true };
  const fetch = async request => {
    const url = new URL(request.url || request);
    requests.push(url.pathname.slice(1) || 'index.html');
    const path = url.pathname.slice(1) || 'index.html';
    const body = path === room ? served : files[path];
    return new Response(body, { headers: { 'Content-Type': path === 'index.html' || body === 'old home' ? 'text/html' : 'image/webp' } });
  };
  runInNewContext(readFileSync(join(output, 'sw.js'), 'utf8'), { self, caches, fetch, crypto, URL, setTimeout: fn => fn() });
  const run = async type => { let done; handlers[type]({ waitUntil: p => done = p }); await done; };
  await run('install');
  assert.deepEqual(requests.sort(), ['game.js', 'index.html']);
  // A stale edge answers with the home page: the release activates and stores nothing false.
  await run('activate');
  assert.equal(stored.has(scope + room), false);
  let reply;
  handlers.fetch({ request: new Request(scope + room), respondWith(p) { reply = p; } });
  await reply;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(stored.has(scope + room), false);
  served = 'painting';
  await run('activate');
  assert.equal(await stored.get(scope + room).text(), 'painting');
});
