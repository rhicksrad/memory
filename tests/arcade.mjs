// Exercise the actual public distribution with an empty browser profile.
import { strict as assert } from 'node:assert';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { chromium, webkit } from 'playwright';
import { lanternSolution } from '../js/logic.js';
import { songs } from '../js/songs.js';
import { games,shelves,rooms } from '../js/game-list.js';
import { serve } from '../tools/serve.mjs';
import { buildSite } from '../tools/site.mjs';

const dir = mkdtempSync(join(tmpdir(),'memory-games-'));
const site = join(dir,'public');
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
process.env.MEMORY_HOST = '127.0.0.1';
import { parlorGames } from '../js/parlor-list.js';
import { fairGames } from '../js/fair-list.js';
import { clubGames } from '../js/club-list.js';
import { studyGames } from '../js/study-list.js';
import { catsGames } from '../js/cats-list.js';
import { pathsGames } from '../js/paths-list.js';
import { royalGames } from '../js/royal-list.js';
import { pierGames } from '../js/pier-list.js';
const firstMoves = {
  ...Object.fromEntries(catsGames.map(([id])=>[id,'.cats-first'])),
  ...Object.fromEntries(pathsGames.map(([id])=>[id,'.paths-first'])),
  ...Object.fromEntries(royalGames.map(([id])=>[id,'.royal-first'])),
  ...Object.fromEntries(pierGames.map(([id])=>[id,'.pier-first'])),
  ...Object.fromEntries(parlorGames.map(([id])=>[id,'.pl-first'])),
  ...Object.fromEntries(fairGames.map(([id])=>[id,'.fair-first'])),
  ...Object.fromEntries(clubGames.map(([id])=>[id,'.club-first'])),
  ...Object.fromEntries(studyGames.map(([id])=>[id,'.study-hint'])),
  bounce:'.leisure-left', shiraz:'.shz-hint', hafez:'.hfz-first', avalon:'.fg-op-touch', khayyam:'.fg-op-touch', rumi:'.fg-op-touch', tarot:'.fg-op-touch', iching:'.fg-op-touch', tahdig:'.hrt-first', mahjong:'.hrt-first', carpet:'.hrt-first', proverbs:'.hrt-first', teatable:'.hrt-first', pour:'.leisure-hint', slide:'.leisure-hint', nonogram:'.logic-cell',
  lanterns:'.logic-cell', sudoku:'.logic-hint', four:'[data-col]', reversi:'[data-cell]',
  boxes:'[data-edge]', streams:'.garden-hint', maze:'.garden-hint', flood:'.garden-hint',
};
async function check(engine, server) {
  const base = "http://127.0.0.1:"+server.address().port+"/";
  const browser = await engine.launch({executablePath:engine === chromium ? process.env.CHROMIUM_PATH : undefined});
  const context = await browser.newContext({viewport:{width:375,height:667},reducedMotion:'reduce'});
  const page = await context.newPage(), errors = [];
  const $ = q => page.locator(q);
  const home = async () => {await $('header .home').click();await $('.hero').waitFor();};
  const enter = async id => {await $('.tile[data-game="'+id+'"]').click();await $('.game-area').waitFor();};
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
  page.on('request', r => {if (/^https?:/.test(r.url()) && !r.url().startsWith(base)) errors.push('External request');});
  page.setDefaultTimeout(6500);
  async function inspect(name, audit = false) {
    const excess = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    // Name what sticks out, so a failure on another machine's fonts is readable.
    const wide = excess <= 1 ? '' : await page.evaluate(() => [...document.querySelectorAll('body *')]
      .filter(el => el.getBoundingClientRect().right > innerWidth + 1).slice(0, 6)
      .map(el => el.tagName.toLowerCase() + '.' + el.className + ' "' + el.textContent.trim().slice(0, 24) + '"').join(' | '));
    assert(excess <= 1, name + ' overflow ' + excess + ' ' + wide);
    if (audit && engine === chromium) {
      if (!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:axe});
      const violations = await page.evaluate(async() => (await window.axe.run()).violations
        .filter(v=>['critical','serious'].includes(v.impact)).map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(violations, [], name);
    }
  }
  try {
    await page.addInitScript(() => {
      window.songs = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function(...args) {
        if (this.buffer?.duration>100) {
          const item = {duration:this.buffer.duration,paused:false,get loop(){return this.node.loop;},node:this};
          window.songs.push(item);
          this.addEventListener('ended',()=>{item.paused=true;item.node=null;},{once:true});
        }
        return start.apply(this,args);
      };
    });
    await page.goto(base + '#/session');
    await $('.hero').waitFor();
    assert.equal(games.length, 92);
    const all = games.map(game=>game.id).sort();
    assert.equal(new Set(all).size, games.length);
    assert.deepEqual(Object.keys(firstMoves).sort(), all, 'every game needs a smoke check');
    assert.deepEqual(shelves.flatMap(s=>s.items).sort(), all, 'each game has exactly one shelf');
    assert.equal(await $('.tile').count(), games.length);
    assert.equal(await $('.game-return').count(), 0);
    const covers = $('.tile .picture');
    assert.equal(await covers.count(), games.length);
    await page.waitForFunction(()=>document.querySelectorAll('.tile .picture')[9].style.backgroundImage);
    assert.equal(await covers.last().evaluate(el=>getComputedStyle(el).backgroundImage),'none',
      'do not fetch every cover before scrolling');
    for (const [width,large] of [[320,false],[701,true]]) {
      await page.setViewportSize({width,height:568});
      const cropped=await page.evaluate(async enlarged=>{
        document.documentElement.classList.toggle('large',enlarged);
        await document.fonts.ready;
        const clipped=[...document.querySelectorAll('.tile')].filter(el=>el.scrollWidth>el.clientWidth+1)
          .map(el=>el.dataset.game);
        const title=document.querySelector('[data-game=gammon] .tile-label').firstChild;
        const word=document.createRange();
        word.setStart(title,0);
        word.setEnd(title,'Backgammon'.length);
        if (word.getClientRects().length>1) clipped.push('split Backgammon');
        return clipped;
      },large);
      assert.deepEqual(cropped,[], 'clipped title at '+width);
    }
    await page.evaluate(()=>document.documentElement.classList.remove('large'));
    await page.setViewportSize({width:375,height:667});
    assert.equal(await $('.welcome .library, .welcome .pillbox-link, .daily').count(),0);
    await page.getByText('Choose a game').waitFor();
    await inspect('home', true);
    for (const shelf of shelves) {
      await $('.shelves').selectOption(shelf.id);
      const ids=await $('.tile').evaluateAll(nodes=>nodes.map(n=>n.dataset.game).sort());
      assert.deepEqual(ids,shelf.items.slice().sort());
    }
    await $('.shelves').selectOption('all');
    await page.evaluate(async() => {
      await navigator.serviceWorker.register('./sw.js',{type:'module'});
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    // An update must not fetch 42 extra recordings while someone is playing.
    const files = await page.evaluate(async()=>{
      const keys = (await Promise.all((await caches.keys()).map(async name=>(await caches.open(name)).keys()))).flat();
      return keys.filter(key=>key.url.endsWith('.mp3')).map(key=>key.url);
    });
    assert.equal(files.filter(file=>file.includes('/music/')).length,18);
    assert(!files.some(file=>file.includes('/travels/')));
    await $('.music-toggle').click();
    assert.equal(await $('.music-collection').inputValue(),'calm');
    assert.equal(await $('.tunes button').count(),48);
    await inspect('music',true);
    const online = songs.findIndex(([,file])=>file.startsWith('travels/'));
    const path = 'assets/music/'+songs[online][1]+'.mp3';
    await $('[data-track="'+online+'"]').click();
    await page.waitForFunction(seconds=>window.songs.some(p=>!p.paused && Math.abs(p.duration-seconds)<1),songs[online][3].seconds);
    await page.waitForFunction(async file=>!!await caches.match(file),path);
    await $('.music-dialog .primary').click();
    await page.waitForFunction(()=>window.songs.every(p=>p.paused));
    // WebKit can bypass workers in network emulation. Turn off the origin itself.
    server.close();
    server.closeAllConnections();
    await page.reload();
    await $('.hero').waitFor();
    // Only the first rows have been painted. Visit every row with the
    // origin closed and check that the entire library still renders.
    for (let i=0;i<games.length;i+=9) {
      const index=Math.min(i+8,games.length-1);
      await covers.nth(index).scrollIntoViewIfNeeded();
      await page.waitForFunction(n=>document.querySelectorAll('.tile .picture')[n].style.backgroundImage,index);
    }
    await page.waitForFunction(()=>[...document.querySelectorAll('.tile .picture')].every(el=>el.style.backgroundImage));
    await page.evaluate(async()=>{
      const sources=new Set();
      for(const cover of document.querySelectorAll('.tile .picture')){
        const path=getComputedStyle(cover).backgroundImage.split('"')[1];
        if(!path||cover.offsetWidth+4<cover.closest('button').offsetWidth)throw Error('Missing or narrow painting');
        sources.add(path);
      }
      const extraCovers = ['/guests-green.webp','/shiraz-garden.webp','/offer.webp','/backdrop.webp','/khayyam.webp','/rumi.webp','/tarot.webp','/iching.webp','/tahdig.webp','/mahjong.webp','/carpet.webp','/proverbs.webp','/teatable.webp'];
      if(sources.size!==8+extraCovers.length||extraCovers.some(name=>![...sources].some(src=>src.endsWith(name))))
        throw Error('Missing offline cover sheets, guest portraits or Shiraz Garden');
      for(const src of sources){
        const image = new Image();
        image.src=src;
        await image.decode();
      }
    });
    // Find an English game from a Persian keyboard even when the origin is gone.
    await $('.game-search-input').fill('شيراز');
    await enter('shiraz');
    await home();
    if (await $('.game-search-input').inputValue() !== 'شيراز') throw Error('Lost offline search');
    await $('.game-search-clear').click();
    await enter('bounce');
    await page.waitForFunction(seconds=>window.songs.some(p=>!p.paused && Math.abs(p.duration-seconds)<1),songs[online][3].seconds);
    await $('.help').click();
    await page.waitForFunction(()=>window.songs.every(p=>p.paused));
    await $('.game-dialog .primary').click();
    await $('.music-toggle').click();
    await $('[data-track="'+(online+1)+'"]').click();
    await $('.music-message').getByText(/saved song/).waitFor();
    await page.waitForFunction(()=>window.songs.some(p=>p.duration>120&&!p.paused));
    // Next should rotate through downloaded music too, even in a region
    // with just one preinstalled track and the original server offline.
    await $('.music-collection').selectOption('persia');
    await page.evaluate(()=>Object.defineProperty(navigator,'onLine',{value:false,configurable:true}));
    await $('.skip-song').click();
    await page.waitForFunction(seconds=>window.songs.some(p=>!p.paused && Math.abs(p.duration-seconds)<1),songs[online][3].seconds);
    assert.equal(await $('.track-title').innerText(),songs[online][0]);
    await page.evaluate(()=>delete navigator.onLine);
    await $('.music-collection').selectOption('original');
    for (const [n, minimum] of [[2,200],[3,240],[4,160],[5,150],[6,165],[7,200],[8,160],[9,130],[10,164],[11,120],[12,205],[1,120]]) {
      await $('.tunes button').nth(n-1).click();
      await page.waitForFunction(seconds => window.songs.some(p=>!p.paused && p.duration>seconds && p.duration<seconds+15),minimum);
    }
    assert.equal(await $('.shuffle').getAttribute('aria-pressed'),'true');
    await $('.skip-song').click();
    await page.waitForFunction(()=>window.songs.some(p=>!p.paused && !p.loop && p.duration>120));
    await $('.shuffle').click();
    await $('.music-power').click();
    await $('.music-dialog .primary').click();
    await page.waitForFunction(()=>window.songs.every(p=>p.paused));
    await home();
    await page.reload();
    await $('.music-toggle[data-enabled=false]').waitFor();
    for (const game of games) {
      const id = game.id;
      await page.setViewportSize({width:320,height:568});
      await enter(id);
      assert.equal(await $('header h1').innerText(), game.title[1]);
      await inspect(id,true);
      // Hafez and the other reading rooms open as a full-screen scene; the
      // page's controls sit in the scene's menu.
      const scene = id === 'hafez';
      const book = ['khayyam','rumi','iching','tarot','avalon'].includes(id);
      const viaBook = async label => {
        // The scene settles in with a slow drift, so the touches are sent directly.
        if (!await $('.fg-menu').count()) await $('.fg-op-menu').evaluate(el => el.click());
        await $('.fg-menu .fg-menu-row').filter({hasText:label}).first().evaluate(el => el.click());
      };
      const press = async (sel, label) => {
        if (book) return viaBook(label);
        if (!scene) return $(sel).click();
        await $('.hfz-menu-btn').click();
        await $('.hfz-menu .hfz-pass').getByText(label,{exact:true}).click();
      };
      await press('.help','How to play');
      await $('.game-dialog').getByText(game.help[1],{exact:true}).waitFor();
      await $('.game-dialog .primary').click();
      await press('.favorite','Favourite');
      if (['tarot','avalon'].includes(id)) await $('.tfx-portal').evaluate(el => el.click());
      if (book) await $(firstMoves[id]).first().evaluate(el => el.click());
      else await $(firstMoves[id]+':enabled').first().click();
      if (scene) { await $('.hfz-sp-next').click(); await $('.hfz-page').waitFor(); }
      if (['streams','flood','maze'].includes(id)) await $('.garden-tip').first().click();
      if (id === 'slide' || id === 'pour') await $('.leisure-tip').first().click();
      if (id === 'pour') await $('.leisure-tip').first().click();
      if (id === 'shiraz') {
        assert.equal(await $('.shiraz .shz-piece').count(),81);
        await $('.shz-hint').click();
        await $('.shz-undo:enabled').waitFor();
      }
      const progress = () => page.evaluate(id=>JSON.parse(localStorage.getItem('arcade-v1-garden-'+id)),id);
      const first = await progress();
      assert.ok(first?.state || first?.level>1,id+' should save after a move');
      // In Hafez the reading is a spread of the book, so the menu is used again.
      const viaMenu = async label => {
        if (book) return viaBook(label);
        await $('.hfz-menu-btn').click();
        await $('.hfz-menu .hfz-pass').getByText(label,{exact:true}).click();
      };
      if (scene || book) await viaMenu('فارسی'); else await $('header .language').click();
      assert.equal(await $('html').getAttribute('dir'),'rtl');
      assert.equal(await $('header h1').innerText(),game.title[0]);
      await inspect(id+' in Farsi');
      if (scene || book) await viaMenu('English'); else await $('header .language').click();
      if (scene || book) { await viaMenu('Home'); await $('.hero').waitFor(); } else await home();
      assert.equal(await $('.tile').first().getAttribute('data-game'),id);
      if (id === 'bounce') {
        await $('.shelves').selectOption('stars');
        assert.equal(await $('.tile').count(),1);
        await $('.shelves').selectOption('all');
      }
      await page.reload();
      if (id === 'nonogram') {
        await $('.game-return').getByText(game.title[1]).waitFor();
        await $('.shelves').selectOption('active');
        assert.equal(await $('.game-return').isVisible(), false);
        assert.equal(await $('.tile').first().getAttribute('data-game'), id);
        assert.equal(await $('.tile:not(:has(.resume))').count(), 0);
        await $('.shelves').selectOption('all');
        await $('.game-return').click();
        await $('.game-area').waitFor();
        assert.equal(await $('header h1').innerText(), game.title[1]);
        assert.deepEqual(await progress(), first);
      } else await enter(id);
      assert.equal(await $('.favorite').getAttribute('aria-pressed'),'true');
      if (scene || book) await viaMenu('Favourite'); else await $('.favorite').click();
      if (rooms.has(id)) {
        // A reading has no level to choose and nothing to restart.
        assert.equal(await $('.game-tools .level, .game-tools .restart').count(),0,id);
        assert.match(await $('.room-note').innerText(),/does not foretell/);
        if (scene || book) { await viaMenu('Home'); await $('.hero').waitFor(); } else await home();
        continue;
      }
      await $('.level').click();
      await $('.level-picker button').last().click();
      if (await $('.game-dialog[open] .primary').count()) await $('.game-dialog .primary').click();
      await $('.level').getByText('Level 25').waitFor();
      await inspect(id+' at level 25');
      await $('.restart').click();
      if (await $('.game-dialog[open] .primary').count()) await $('.game-dialog .primary').click();
      await home();
    }
    // A complete round, replay, next level, and separate navigation back home.
    await enter('lanterns');
    await $('.level').click();
    await $('.level-picker button').first().click();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await $('.logic-cell[data-index="4"]').click();
    await $('.celebration').waitFor({state:'attached'});
    await $('.miniature').evaluate(async el=>{
      const image = new Image();
      image.src = getComputedStyle(el).backgroundImage.split('"')[1];
      await image.decode();
      if (!image.naturalWidth) throw new Error('Empty painting');
    });
    await $('.game-dialog').getByText('Play again').click();
    await $('.logic-hint').click();
    await $('.game-dialog .primary').click();
    await $('.level').getByText('Level 2').waitFor();
    // Playing the solved first board again with Hint must not count twice.
    const lamps = () => page.evaluate(()=>JSON.parse(localStorage.getItem('arcade-v1-garden-lanterns')));
    assert.equal((await lamps()).adapt.challenge,3);
    await page.emulateMedia({reducedMotion:'reduce'});
    const cells = () => $('.logic-cell').evaluateAll(rows=>rows.map(cell=>Number(cell.getAttribute('aria-pressed')==='true')));
    const solve = async () => {
      const board = await cells();
      for(const i of lanternSolution(board,Math.sqrt(board.length))) await $('.logic-cell').nth(i).click();
      await $('.game-dialog .primary').click();
    };
    await solve();
    assert.equal((await lamps()).adapt.challenge,6);
    assert.equal((await cells()).length,16);
    await solve();
    assert.equal((await lamps()).adapt.challenge,10);
    await $('.logic-hint').click();
    const before = await cells();
    assert.equal((await lamps()).adapt.hint,1);
    await home();
    await page.reload();
    await enter('lanterns');
    assert.deepEqual(await cells(),before);
    await $('.help').click();
    await $('.game-dialog .primary').click();
    await $('header .language').click();
    await $('header .language').click();
    assert.deepEqual(await cells(),before);
    assert.equal((await lamps()).adapt.hint,1);
    await $('.logic-hint').click();
    await $('.logic-hint').click();
    assert.equal((await lamps()).adapt.challenge,10);
    await solve();
    assert.equal((await lamps()).adapt.challenge,7);
    assert.equal((await lamps()).level,5);
    await home();
    await page.setViewportSize({width:1024,height:768});
    await inspect('wide home');
    await $('header .icon').click();
    await inspect('preferences',true);
    await $('[data-preference="art"]').click();
    assert.equal(await $('html.illuminated').count(),0);
    await $('[data-preference="art"]').click();
    assert.equal(await $('html.illuminated').count(),1);
    for (const setting of ['dark','large','contrast','effects']) await $('[data-preference="'+setting+'"]').click();
    await home();
    await page.setViewportSize({width:320,height:568});
    await inspect('high contrast home');
    await enter('nonogram');
    await inspect('large game');
    assert.deepEqual(errors, []);
    console.log(engine.name(),games.length,'games, offline music and saves, language, help, favorite, level, replay and navigation passed');
  } catch (err) {
    console.error(engine.name(),await $('h1').first().textContent({timeout:250}).catch(()=>''),errors.slice(0,5));
    throw err;
  } finally { await browser.close(); }
}
try {
  buildSite(site);
  for (const retired of ['js/parlour.js','js/classics.js','js/screens/session.js','assets/art/games','js/puzzles.js'])
    assert(!existsSync(join(site,retired)),retired);
  const engines = process.env.WEBKIT === 'only' ? [webkit] : process.env.WEBKIT === '1' ? [chromium,webkit] : [chromium];
  for (const engine of engines) {
    const server = await serve(0,site);
    try { await check(engine,server); }
    finally { if (server.listening) server.close(); }
  }
} finally {rmSync(dir,{recursive:true,force:true});}
