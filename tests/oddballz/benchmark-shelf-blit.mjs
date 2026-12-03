// node tests/oddballz/benchmark-shelf-blit.mjs <baseline revision>
// Compare the previous and current public frame blits on the stock open Shelf.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {createOddballzSurface,drawOddballzFrame,ODDBALLZ_SHELF_TOYS} from '../../web/oddballz/playpen.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {readOddballzPalette,oddballzColourLookup} from '../../web/oddballz/art.js';
import {readFileSync} from 'node:fs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trimEnd();
const ref=git('rev-parse','--verify','--end-of-options',(process.argv[2]??'HEAD')+'^{commit}');
const source=git('show',ref+':web/oddballz/playpen.js').match(/^export function drawOddballzFrame\([^\n]*\)\{[\s\S]*?^\}/m);
assert.ok(source,'could not locate the historical standalone frame blit');
const previous=await import('data:text/javascript;base64,'+Buffer.from(source[0]).toString('base64'));
const pictures=await openStockOddballzPictures(),shelf=pictures.filmstrip('common/base','SHLF');
const egg=pictures.filmstrip('eggs/WALRET/odd','WA').named('PutAwayA');
const palette=new URL('../../resources/oddballz/common/base/text/PAL.out',import.meta.url);
const clear=oddballzColourLookup(readOddballzPalette(readFileSync(palette))).index(253);
const base=shelf.named('ShlfA'),slot=shelf.named('EggA'),shadow=shelf.named('EggA_Shadow');
const layers=[shelf.named('Shlf_FnlA'),base,shadow,...ODDBALLZ_SHELF_TOYS.map(name=>shelf.named(name)),egg];
const lanes=[previous.drawOddballzFrame,drawOddballzFrame];
for(const [name,x,y] of [['visible',24,19],['clipped',-91,70]]){
 const surfaces=lanes.map(()=>createOddballzSurface(375,300));
 function draw(i){
  for(const frame of layers){
   const origin=frame===egg?slot:frame;
   lanes[i](surfaces[i],frame,x+origin.left-base.left,y+origin.top-base.top,clear);
  }
 }
 for(const surface of surfaces)for(let i=0;i<surface.pixels.length;i++)surface.pixels[i]=(i*31)&255;
 draw(0);draw(1);assert.deepEqual(surfaces[1].pixels,surfaces[0].pixels);
 const samples=[];
 for(let round=0;round<10;round++){
  const pair=[];
  for(const i of round%2?[1,0]:[0,1]){
   const start=performance.now();for(let n=0;n<16;n++)draw(i);
   pair[i]=(performance.now()-start)/16;
  }
  if(round>=2)samples.push(pair);
 }
 const median=xs=>{xs.sort((a,b)=>a-b);return (xs[3]+xs[4])/2;};
 console.log(JSON.stringify({ref,name,frames:layers.length,sourcePixels:layers.reduce((n,f)=>n+f.width*f.height,0),
  medianMs:lanes.map((_,i)=>median(samples.map(pair=>pair[i]))),medianPairedRatio:median(samples.map(([a,b])=>b/a))}));
}
