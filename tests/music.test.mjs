import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {songs} from '../js/songs.js';
import {licenses,travels} from '../js/travels.js';
import {publicFiles,sharedFiles} from '../js/site-files.js';

test('The 60 songs preserve saved selections and supply one offline piece for each region',()=>{
  assert.equal(songs.length,60);
  assert.equal(new Set(songs.map(([name])=>name)).size,60);
  assert.equal(songs[0][1],'easy-lemon');
  assert.equal(songs[11][1],'windswept');
  assert.deepEqual(songs.slice(12),travels);
  const regions = new Set(travels.map(row=>row[3].region));
  const installed = travels.filter(([,file])=>file.startsWith('calm/'));
  assert.equal(regions.size,6);
  assert.equal(installed.length,6);
  assert.deepEqual(new Set(installed.map(row=>row[3].region)),regions);
});

test('Every regional recording is credited, available in both editions and matches its content ID',()=>{
  const credits=readFileSync(new URL('../assets/music/TRAVELS.md',import.meta.url),'utf8');
  for(const [title,file,,info] of travels){
    const path='assets/music/'+file+'.mp3';
    assert.ok(sharedFiles.includes(path) && publicFiles.includes(path),title);
    const bytes=readFileSync(new URL('../'+path,import.meta.url));
    assert.equal(file.split('/')[1],createHash('sha256').update(bytes).digest('hex').slice(0,16));
    assert.ok(Math.abs(bytes.length/12000-info.seconds)<1 && info.credit && credits.includes(info.page) && credits.includes(licenses[info.license]),title);
  }
});
