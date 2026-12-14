import test from 'node:test';import assert from 'node:assert/strict';
import {setupCaseSkin as setup} from './fixtures/case-skin-raster.mjs';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {caseBadgeFrames} from '../../web/petz/native-case-control-colors.js';
import {NATIVE_CASE_SKIN_CROPS} from '../../web/petz/native-case-skin-loading.js';
test('original mounted800x600 skin becomes47 real cropped frames with names, pixels and balanced file leases',async()=>{const f=await setup();assert.equal(f.api.load(f.strip,'\\Skinz\\default.bmp'),true);assert.equal(f.progress(),1);assert.equal(f.files.diagnostics().openFiles,0);assert.equal(f.heap.diagnostics().globalAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.strip.field110,1);assert.equal(f.strip.fieldc,1);assert.equal(f.strip.field11c.fieldc,null);const rows=f.strip.field148.field84.slice(0,f.strip.field148.field88);assert.equal(rows.reduce((n,row)=>n+row.field1c,0),47);assert.equal(f.strip.field14c,47);const names=createNativeFilmstripFrames(f.world);for(const name of ['SizeAA','SizeBA','SizeCA'])assert.ok(names.find(f.strip,name)>=0,name);assert.equal(rows.length,f.strip.field148.field88);assert.ok(rows.every(row=>row.field0===32&&row.field4>4&&f.heap.bytes(row.field8).some(x=>x!==0)));assert.equal(NATIVE_CASE_SKIN_CROPS.length,47);});
test('skin reload retires old sprites and auxiliary while retaining original process-cache headers',async()=>{const f=await setup();f.api.load(f.strip,'\\Skinz\\default.bmp');const old=f.strip.field148,oldSprite=old.field84[0],oldPixels=oldSprite.field8,before=f.heap.diagnostics().heapAllocations;f.api.load(f.strip,'\\Skinz\\default.bmp');assert.notEqual(f.strip.field148,old);assert.equal(old.field0,0);assert.equal(old.field88,0);assert.throws(()=>f.heap.bytes(oldPixels),/live|freed|allocation/i);assert.equal(f.heap.diagnostics().heapAllocations,before+2);assert.equal(f.files.diagnostics().openFiles,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('all 47 cropped frames preserve source colors, black transparency and the palette key',async()=>{const f=await setup();f.api.load(f.strip,'\\Skinz\\default.bmp');const palette=f.world.getNativeBitmapDibPalette(),key=palette[1012]|palette[1013]<<8|palette[1014]<<16,rows=f.strip.field148.field84;let opaque=0,black=0,keyed=0,spriteIndex=-1,frameIndex=0;for(const[name,left,top,right,bottom,ax,ay,mode]of NATIVE_CASE_SKIN_CROPS){if(mode===0||mode===1){spriteIndex++;frameIndex=0;}const sprite=rows[spriteIndex],frames=f.heap.bytes(sprite.field18),header=new DataView(frames.buffer,frames.byteOffset+frameIndex*24,24),payload=f.heap.bytes(sprite.field8);assert.equal(header.getInt16(0,true),(left-ax)<<16>>16,name);assert.equal(header.getInt16(2,true),(top-ay)<<16>>16,name);assert.equal(header.getUint16(8,true),bottom-top);assert.equal(header.getUint16(10,true),right-left);let offset=header.getUint32(12,true),at=offset+4,pixel=0;const limit=offset+new DataView(payload.buffer,payload.byteOffset+offset,4).getUint32(0,true);while(at<limit){const op=payload[at++],count=(op&127)||128;for(let n=0;n<count;n++,pixel++){const x=left+pixel%(right-left),y=top+Math.floor(pixel/(right-left)),source=54+((599-y)*800+x)*3,color=f.bmp[source]|f.bmp[source+1]<<8|f.bmp[source+2]<<16;assert.equal(Boolean(op&128),color===0||color===key,`${name} transparency ${x},${y}`);if(op&128){if(color===0)black++;else keyed++;}else{opaque++;assert.equal(payload[at]|payload[at+1]<<8|payload[at+2]<<16,color,`${name} color ${x},${y}`);at+=3;}}}assert.equal(pixel,(right-left)*(bottom-top));frameIndex++;}assert.ok(opaque>0);if(process.env.PETZ_VERIFY_RETAIL!=='1'){assert.ok(black>0);assert.ok(keyed>0);}});

test('only original cat and dog badge frames use solid pink and blue silhouettes',async()=>{
 const f=await setup();
 assert.equal(f.api.load(f.strip,'\\Skinz\\default.bmp'),true);
 const badges=f.strip.badgeFrames;
 if(process.env.PETZ_VERIFY_RETAIL!=='1'){
  assert.equal(badges.filter(Boolean).length,0);
  return;
 }
 const frames=createNativeFilmstripFrames(f.world);
 for(const row of ['ButtIconA','ButtIconB']){
  const base=frames.find(f.strip,row);
  for(let i=0;i<8;i++){
   const {glyph,ink,pressed}=badges[base+i];
   assert.deepEqual(ink,i<4?[234,153,216]:[173,201,244]);
   assert.equal(pressed,Boolean(i&1));
   assert.equal(glyph.length,17);
   assert.ok(glyph.every(line=>/^[.#]{16}$/.test(line)));
   assert.equal(glyph,badges[base+(i&~1)].glyph);
  }
  assert.notDeepEqual(badges[base].glyph,badges[base+2].glyph);
 }
 const custom=Uint8Array.from(f.bmp),first=frames.find(f.strip,'ButtIconA');
 const [,left,top]=NATIVE_CASE_SKIN_CROPS[first];
 custom[54+((599-top-8)*800+left+9)*3]^=1;
 const changed=caseBadgeFrames(custom,true,NATIVE_CASE_SKIN_CROPS);
 assert.equal(changed[first],undefined);
 assert.equal(changed[first+8],undefined);
 assert.equal(changed.filter(Boolean).length,12);
});
