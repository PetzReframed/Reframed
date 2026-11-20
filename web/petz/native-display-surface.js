import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePaletteState} from './native-palette-state.js';
//4643a0..4643c4 and43df30..43e21f. The caller publishes the constructed
//4641c0 surface at663500 before renderer construction (4f1e90..4f1f88).
export function createNativeDisplaySurface(world){
 const fail=n=>{throw new Error(`Native display surface requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];},nil=x=>x===null||x===0;
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??(p instanceof Uint8Array?p:fail('byte storage'));
 const data=p=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 function error(parameter,line){const s=call('getRawMemoryErrorState');s.parameter=parameter;s.code=2;call('reportRawMemoryDiagnostic',0x63ac58,0x63e49c,line,2);throw Object.assign(new Error('Native display acquisition failed'),{nativeCode:s.code,code:s.code,parameter:s.parameter});}
 function acquire(surface){
  const palette=createNativePaletteState(world,world);
  if(nil(global('global6626a8')))world.global6626a8=palette.createPalette();
  const create=world.createCompatibleDC;if(typeof create!=='function')fail('createCompatibleDC');
  world.global662250=0;world.global6626b4=create.call(world,global('global6626b0'));if(world.global6626b4?.then)fail('synchronous createCompatibleDC');if(nil(world.global6626b4))error('CreateCompatibleDC',0x163);
  world.global6626b8=create.call(world,global('global6626b0'));if(world.global6626b8?.then)fail('synchronous createCompatibleDC');if(nil(world.global6626b8))error('CreateCompatibleDC',0x166);
  const dc=call('getDC',call('getShell').field540);if(nil(dc))error('GetDC',0x16a);
  const caps=world.getDeviceCaps;if(typeof caps!=='function')fail('getDeviceCaps');surface.field8=caps.call(world,dc,12);caps.call(world,dc,14);caps.call(world,dc,12);
  const shell=call('getShell'),sd=data(shell),width=(sd.getInt32(0x2b4,true)-sd.getInt32(0x2ac,true))|0,height=(sd.getInt32(0x2b8,true)-sd.getInt32(0x2b0,true))|0;
  surface.field14=width;surface.field18=height;surface.field1c=((Math.imul(Math.trunc(surface.field8/8),width)+3)|0)&-4;surface.field20=Math.imul(height,surface.field1c);
  const info=data(global('global662cb0'));info.setInt32(0,40,true);info.setInt32(16,0,true);info.setInt32(32,0,true);info.setUint16(12,1,true);info.setUint16(14,24,true);
  palette.initializeTables();const depth=surface.field8;
  if(depth===16||depth===24||depth===32){
   const size=depth===16?512:1024,owner=call('allocateNativePetConstruction',size);if(nil(owner)){const s=call('getRawMemoryErrorState');s.parameter=String(size);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native palette allocation failed'),{nativeCode:s.code});}
   bytes(owner).fill(0);world.global662698=owner;const output=data(owner),colors=bytes(global('global662cd8'));
   for(let index=0;index<256;index++){const at=index*4,b=colors[at],g=colors[at+1],r=colors[at+2];if(depth===16)output.setUint16(index*2,((r&248)<<7)|((g&248)<<2)|(b>>>3),true);else output.setUint32(at,b|(g<<8)|(r<<16),true);}
  }
  call('releaseDC',call('getShell').field540,dc);
 }
 function initialize(surface){surface.flag4=1;const old=surface.field28;if(!nil(old)){const heap=nativeRuntimeMemoryFor(old),table=heap?.readPointer(old,0);call('destroyNativeDisplayCompanion',old,table,1);surface.field28=null;}acquire(surface);}
 return {initialize,acquire,hostServices:{initializeNativeDisplaySurface4643a0:initialize}};
}
