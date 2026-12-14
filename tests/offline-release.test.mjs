import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { buildPrivateWorker } from '../deploy/worker-build.mjs';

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
  runInNewContext(source,{self,caches,publicFiles:[],URL,fetch:async()=>{requestCount++;return 'new code';}});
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
    publicFiles: ['game.js'], clips: {}, audioFile: () => {},
  });
  let done;
  install({waitUntil: p => done = p});
  await done;
  assert.equal(requests.length, 2);
  assert.deepEqual(writes, [[scope + 'game.js', 'new code']]);
});
