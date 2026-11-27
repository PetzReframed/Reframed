import test from 'node:test';import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativePetPicture} from '../../web/petz/native-pet-picture.js';
import {nativePetPortraitCoverage} from '../../web/petz/native-pet-portrait-coverage.js';
// CreateHeadShot 4d3620 on two live original cats. theirIdealBitmap 662cb0 is a
// 40-byte header followed by the game palette 662cd8 (one memory, as on the page).
// The Snapshot background is palette index 4 (43f230 fill) and the composite
// treats exactly that colour as transparent: a black background hides the mother
// behind the partner's whole 72x53 box (the reported "head cut off" picture). The
// last step gives 662cb0 a separate zeroed colour table, the layout the browser
// had before 2026-11-01: the fill must still read 662cd8 (fails with the old fill).
const W=108,H=80,PW=72,PH=53;
const pictureOf=(world,heap,info)=>{const dib=heap.readPointer(heap.readPointer(info,0x1404),4),b=world.globalLock(dib),copy=b.slice();world.globalUnlock(dib);return copy;};
const at=(x,row)=>40+(row*W+x)*3,px=(b,x,row)=>[b[at(x,row)],b[at(x,row)+1],b[at(x,row)+2]];
function png(b){ // test diagnostic only: DIB rows are bottom-up BGR
 const rows=[];for(let y=H-1;y>=0;y--){const r=[0];for(let x=0;x<W;x++){const [bl,g,re]=px(b,x,y);for(let s=0;s<3;s++)r.push(re,g,bl);}for(let s=0;s<3;s++)rows.push(...r);}return rows;}
test('original paired portrait: palette-4 background, mother shifted to column 1 and only partner foreground drawn over her',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,companionPet:BUILT_PETS.femaleCat,afterLiveTicks:async({world,heap,actor:partner,companionActor:mother})=>{
 for(const name of ['PetPicture','SurfaceDibExport'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);world.getNativeBallzBitmapStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 const table=heap.bytes(world.global662cb0,40,1024);assert.ok(table.buffer===world.global662cd8.buffer&&table.byteOffset===world.global662cd8.byteOffset&&table.length===1024,'662cd8 is 662cb0+0x28 (one memory)');
 const navy=[...world.global662cd8.subarray(16,19)];assert.deepEqual(navy,[0x80,0,0],'palette index 4 (BGR)');
 const info=mother.execution.field4b64,saved=mother.execution.field4900,same=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
 // Whiskers draw with the shared generator: the paired capture replays the single
 // capture's draws for the mother, so her two renders are identical.
 const shared=world.nextRandom,tape=[];let replay=false;world.nextRandom=()=>{if(replay&&tape.length)return tape.shift();const v=shared();if(!replay)tape.push(v);return v;};
 try{
  mother.execution.field4900=-1;createNativePetPicture(world).capture(mother);const alone=pictureOf(world,heap,info);
  replay=true;mother.execution.field4900=partner.execution.field3694;createNativePetPicture(world).capture(mother);const pair=pictureOf(world,heap,info);
  const owner=heap.readPointer(info,0x1404),mask=nativePetPortraitCoverage(heap.readPointer(owner,4));
  assert.equal(mask?.length,1080);assert.equal(nativePetPortraitCoverage(heap.readPointer(owner,0)),mask);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!same(px(pair,x,H-1-y),navy)){
   const i=y*W+x;assert.ok(mask[i>>3]&(1<<(i&7)),`visible colour at ${x},${y} has foreground coverage`);
  }
  assert.ok(mask.some(v=>v===0),'the private surface also contains transparent background');
  if(process.env.PETZ_PET_PORTRAIT_OUT){const {deflateSync}=await import('node:zlib');const crc=b=>{let c=~0;for(const v of b){c^=v;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xedb88320:0);}return ~c>>>0;},chunk=(t,d)=>{const h=Buffer.alloc(8);h.writeUInt32BE(d.length);h.write(t,4,'latin1');const c=Buffer.alloc(4);c.writeUInt32BE(crc(Buffer.concat([Buffer.from(t,'latin1'),d])));return Buffer.concat([h,d,c]);},ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W*3);ihdr.writeUInt32BE(H*3,4);ihdr.set([8,2,0,0,0],8);
   for(const [name,b] of [['alone',alone],['pair',pair]])writeFileSync(`${process.env.PETZ_PET_PORTRAIT_OUT}/node-${name}.dib`,b);
   for(const [name,b] of [['alone',alone],['pair',pair]])writeFileSync(`${process.env.PETZ_PET_PORTRAIT_OUT}/node-${name}.png`,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(Buffer.from(png(b)))),chunk('IEND',Buffer.alloc(0))]));}
  for(const [x,y] of [[0,0],[W-1,0],[0,H-1],[W-1,H-1]])assert.deepEqual(px(alone,x,y),navy,'Snapshot background is palette index 4');
  // 4d3a8b..4d3b22 (corrected scan, petz/interface/bugs/original/paired-portraits-skip-a-column-and-leave-stale-pixels.md): first column with a non-background pixel.
  let padding=0;while(padding<W&&Array.from({length:H},(_,y)=>y).every(y=>same(px(alone,padding,y),navy)))padding++;
  assert.ok(padding>1&&padding<W/2,`mother picture has a background margin (${padding})`);
  const expected=(x,y)=>x===0?px(alone,0,y):x<=W-padding?px(alone,x-1+padding,y):x===W-padding+1?px(alone,x,y):navy;
  let partnerPixels=0,motherUnderPartnerBox=0,mismatches=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const got=px(pair,x,y),want=expected(x,y),inBox=x>=W-PW&&y>=1&&y<=PH;
   if(same(got,want)){if(inBox&&!same(want,navy))motherUnderPartnerBox++;continue;}
   if(inBox&&!same(got,navy))partnerPixels++;else mismatches++;
  }
  assert.equal(mismatches,0,'outside partner foreground the composite is the shifted mother picture');
  assert.ok(partnerPixels>200,`partner foreground drawn (${partnerPixels})`);
  assert.ok(motherUnderPartnerBox>200,`partner background is transparent over the mother (${motherUnderPartnerBox})`);
  // Regression: a separate 662cb0 whose colour table is zero (header kept).
  const ideal=world.global662cb0,separate=heap.registerStaticStorage(new Uint8Array(1064));separate.set(heap.bytes(ideal,0,40));world.global662cb0=separate;
  try{replay=false;mother.execution.field4900=-1;createNativePetPicture(world).capture(mother);const zeroed=pictureOf(world,heap,info);
   for(const [x,y] of [[0,0],[W-1,0],[0,H-1],[W-1,H-1]])assert.deepEqual(px(zeroed,x,y),navy,'the fill reads 662cd8, not a separate 662cb0 table');}
  finally{world.global662cb0=ideal;}
 }finally{mother.execution.field4900=saved;world.nextRandom=shared;}
}}));
