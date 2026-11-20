import {markNativePersistentRetirement} from '../../web/petz/native-persistent-retirement.js';
import {withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';
import {createNativeActorRemoval} from '../../web/petz/native-actor-removal.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomPictureFrame,NATIVE_PICTURE_FRAME_MODULES,nativePictureFrameTables,isNativePictureFrameTable,isNativePictureFrameHostTable,isNativePictureFrameBannerTable} from '../../web/petz/native-family-room-picture-frame.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeTextureBitmap,NATIVE_TEXTURE_BITMAP_VTABLE} from '../../web/petz/native-texture-bitmap.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[1],text=b=>Buffer.from(b.subarray(0,b.indexOf(0))).toString('latin1');
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},api=createNativeFamilyRoomPictureFrame(world),raw=world.allocateNativePetConstruction(0x402c);return{heap,world,api,raw};}
test('SetPicture parent RTTI is Host to AlpoSprite: a canonical Area never receives sprite geometry slots',()=>{const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,events=[];s.field3b64={field0:NATIVE_AREA_TABLES.root};f.world.loadNativePictureFrameBitmap=bitmap=>{bitmap.fieldc=2;return 1;};f.world.invokeNativePictureFrameVirtual=(_a,_t,slot,...args)=>events.push([slot,...args]);f.world.invokeNativePictureFrameSceneVirtual=()=>assert.fail('Area is not AlpoSprite');f.api.setPicture(actor,Buffer.from('Photo.bmp\0'),1);assert.equal(text(f.heap.bytes(actor,0x3c78,260)),'Photo.bmp');assert.deepEqual(events,[[0x4c,1],[0x1ac,1],[0x2f8]]);});
test('SetPicture refreshes and dirties a constructed sprite parent through the default geometry dispatcher',()=>{const f=fixture(),child=f.api.construct(f.raw,module),parent=f.api.construct(f.world.allocateNativePetConstruction(0x402c),module),p=parent.execution,s=child.execution,rectangles=[];p.field3b64=null;s.field3b64=p.field3430;p.field140=100;p.field144=200;p.flag137=0;p.flag13c=0;p.field3c24={field112:0};s.field3c24={field112:0};f.world.castNativeHost=(_caller,host,type)=>{assert.equal(host,p.field3430);assert.equal(type,'AlpoSprite');return parent;};f.world.loadNativePictureFrameBitmap=bitmap=>{bitmap.fieldc=2;return 1;};f.world.getNativePictureFrameRectangle=(film,out,index)=>{rectangles.push([film,index]);Object.assign(out,{field0:0,field4:0,field8:20,fieldc:30});return out;};f.world.buildNativePictureFrameBitmap=actor=>assert.equal(actor,child);f.api.setPicture(child,Buffer.from('Photo.bmp\0'),1);assert.ok(rectangles.some(([film,index])=>film===p.field3c24&&index===9));assert.deepEqual([p.field3c68,p.field3c6c,p.field3c70,p.field3c74],[100,200,120,230]);assert.equal(p.flag137,1);assert.equal(p.flag13c,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Picture Frame construction retains real embedded bitmaps, displaced head and untouched tail bytes',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,t=nativePictureFrameTables(module);
 assert.equal(s.field0,t.root);assert.equal(s.field3430.field0,t.host);assert.equal(s.field364c.field0,t.member);assert.equal(s.field4020.field0,t.head);assert.equal(s.field4020.field4,s.field4020);assert.equal(s.field4020.field8,s.field4020);
 assert.ok(isNativePictureFrameTable(t.root));assert.ok(isNativePictureFrameHostTable(t.host));assert.ok(isNativePictureFrameBannerTable(t.member));assert.equal(isNativePictureFrameTable({...t.root}),false);
 for(const [offset,bitmap]of [[0x3d7c,s.field3d7c],[0x3ecc,s.field3ecc]]){assert.equal(f.heap.owner(bitmap),f.raw);assert.equal(bitmap.byteOffset-f.raw.byteOffset,offset);assert.equal(bitmap.length,0x150);assert.equal(bitmap.field0,NATIVE_TEXTURE_BITMAP_VTABLE);assert.equal(bitmap.fieldc,0);assert.equal(bitmap.field4,null);assert.equal(bitmap.field11c.fieldc,null);}
 assert.equal(s.field3c60,null);assert.equal(s.field3c64,0xa5a5a5a5|0);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74,s.flag3c78],[0,0,0,0,0]);assert.equal(f.raw[0x3c79],0xa5);assert.equal(f.raw[0x401c],0xa5);assert.equal(s.flag365d,1);assert.equal(s.field366c,5);assert.equal(s.flag3669,0);
});
test('second embedded bitmap native failure retires first bitmap and complete ToySprite base, with virtual-head ownership respected',()=>{
 for(const ownHead of [true,false]){
  const f=fixture(),live=new Set([f.raw]),allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction;f.world.allocateNativePetConstruction=n=>{const p=allocate(n);live.add(p);return p;};f.world.freeNativePetConstruction=p=>{assert.ok(live.delete(f.heap.owner(p)));free(p);};
  let count=0,first;const error=Object.assign(Error('native bitmap construction'),{nativeCode:7});f.world.constructNativePictureFrameBitmap=(raw,library)=>{assert.equal(library,null);if(++count===2)throw error;first=createNativeTextureBitmap(f.world).construct(raw,library);return first;};
  assert.throws(()=>ownHead?f.api.constructNative(f.raw):f.api.construct(f.raw,module),e=>e===error);assert.equal(count,2);assert.equal(live.size,1);assert.ok(live.has(f.raw));assert.equal(first.field0.address,0x5aa31c);
  const head=f.heap.readPointer(f.raw,0x4020);if(ownHead)assert.equal(head,NATIVE_REFERENCE_LINK_BASE_VTABLE);else assert.notEqual(head,NATIVE_REFERENCE_LINK_BASE_VTABLE);
 }
});
test('host contract failure retains constructor prefix and already constructed embedded bitmap',()=>{
 const f=fixture();let first,count=0;f.world.constructNativePictureFrameBitmap=(raw,lib)=>{if(++count===2)throw Error('missing bitmap platform');first=createNativeTextureBitmap(f.world).construct(raw,lib);return first;};assert.throws(()=>f.api.construct(f.raw,module),/missing bitmap platform/);assert.equal(first.field0,NATIVE_TEXTURE_BITMAP_VTABLE);assert.equal(f.heap.readPointer(f.raw,0).address,0x5ab954);
});
test('module properties capture CRT import and each pre-rand table; option formatter and live name/ID retain native order',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,table=s.field0,replacement={},sets=[],keys=[],formats=[];s.field3694=-2;s.field3696.set(Buffer.from('Frame\0'));let rng=0;
 f.world.nextRandom=()=>{rng++;s.field0=replacement;f.world.nextRandom=()=>assert.fail('rand import reloaded');return rng*44;};
 f.world.invokeNativePictureFrameVirtual=(a,t,slot,...args)=>{assert.equal(a,actor);if(slot===0x190){sets.push([t,...args]);return;}assert.equal(slot,0x2ec);assert.equal(t,replacement);assert.equal(text(args[0]),'Saved.bmp');assert.equal(args[1],0);};
 f.world.formatNativePictureFrameOption=(out,pattern,name,id)=>{formats.push([pattern,name,id]);out.set(Buffer.from(pattern.replace('%s',text(name)).replace('%d',String(id))+'\0'));f.world.formatNativePictureFrameOption=()=>assert.fail('sprintf import reloaded');};
 f.world.readNativePictureFrameOption=(_owner,key,out,size,type,readOnly)=>{keys.push([text(key),size,type,readOnly]);if(size===1){out[0]=0;s.field3694=-7;s.field3696.set(Buffer.from('Changed\0'));}else out.set(Buffer.from('Saved.bmp\0'));};
 f.world.selectNativePictureFrameSequence=(strip,name)=>{assert.equal(name,'HangingA');assert.equal(s.field3b6c,0);};
 f.api.properties(actor,0x101,{});assert.equal(rng,3);assert.deepEqual(sets.map(x=>x.slice(1)),[[2,21],[6,4],[7,12],[8,100],[9,80],[10,30],[26,15]]);assert.equal(sets[4][0],table);assert.equal(sets[5][0],replacement);assert.deepEqual(keys,[["Frame -2's Physical",1,3,0],["Changed -7's PictFile",260,1,0]]);assert.equal(formats[0][1],formats[1][1]);assert.equal(s.field3b6c,-50000);assert.equal(s.flag3b78,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('properties low-byte false still reads both saved options and preserves physical depth',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution;s.field3696.set(Buffer.from('Frame\0'));s.field3694=3;s.field3b6c=222;f.world.nextRandom=()=>assert.fail('false first flag draws no RNG');let reads=0;
 f.world.readNativePictureFrameOption=(_owner,_key,out,size)=>{reads++;if(size===1)out[0]=1;};f.world.selectNativePictureFrameSequence=()=>assert.fail('physical frame retains sequence');f.world.invokeNativePictureFrameVirtual=(_a,_t,slot)=>assert.equal(slot,0x2ec);
 f.api.properties(actor,0x100,null);assert.equal(reads,2);assert.equal(s.field3b6c,222);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('picture geometry captures selected index and origin, reloads strip, then translates frame index plus nine',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,first={field112:2},second={field112:8},calls=[];s.field3c24=first;s.flag3bcc=1;s.field140=100;s.field144=200;
 f.world.getNativePictureFrameRectangle=(strip,out,index)=>{calls.push([strip,index]);if(calls.length===1){assert.equal(s.flag3bcc,0);s.field3c24=second;Object.assign(out,{field0:10,field4:20,field8:30,fieldc:40});}else Object.assign(out,{field0:3,field4:4,field8:13,fieldc:14});return out;};
 f.api.updateGeometry(actor,0);assert.deepEqual(calls,[[first,2],[second,11]]);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[93,184,103,194]);assert.equal(s.flag3bcc,0);assert.equal(f.heap.stackDiagnostics().frames,0);f.api.updateGeometry(actor,256);assert.equal(calls.length,2);
});
test('SetPicture catches native load error, selects original fallback and clears filename before forced geometry/material rebuild',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,events=[],state={code:19,previousCode:2};f.world.getRawMemoryErrorState=()=>state;
 f.world.loadNativePictureFrameBitmap=(bitmap,path,...flags)=>{assert.equal(bitmap,s.field3d7c);assert.deepEqual(flags,[0,1,1]);events.push(path);if(path==='Missing.bmp')throw Object.assign(Error('native missing file'),{nativeCode:19});assert.equal(s.flag3c78,0);bitmap.fieldc=2;bitmap.field112=8;return 1;};
 f.world.invokeNativePictureFrameVirtual=(_a,_t,slot,...args)=>events.push([slot,...args]);f.api.setPicture(actor,'Missing.bmp',1);
 assert.deepEqual(events,['Missing.bmp','\\Art\\AutoBuild\\Picture.bmp',[0x1ac,1],[0x2f8]]);assert.deepEqual(state,{code:0,previousCode:19});assert.equal(s.field3d7c.field112,0);
});
test('SetPicture preserves valid existing bitmap on empty filename and rejects host failures without catch recovery',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,events=[];s.field3d7c.fieldc=2;f.world.loadNativePictureFrameBitmap=()=>assert.fail('existing bitmap remains');f.world.invokeNativePictureFrameVirtual=(_a,_t,slot,...args)=>events.push([slot,...args]);f.api.setPicture(actor,null,0);assert.deepEqual(events,[[0x1ac,1],[0x2f8]]);
 f.world.loadNativePictureFrameBitmap=()=>{throw Error('missing file platform');};assert.throws(()=>f.api.setPicture(actor,'Existing.bmp',0),/missing file platform/);assert.equal(events.length,2);
});

test('SetPicture copies the live filename after loading and reloads scene/table after dirty callbacks',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,path=Buffer.from('Original.bmp\0\0\0\0'),originalScene={},area={execution:{field0:{}}},firstTable=area.execution.field0,nextTable={},events=[];s.field3b64=originalScene;
 f.world.loadNativePictureFrameBitmap=(bitmap,filename)=>{assert.equal(filename,path);path.set(Buffer.from('Changed.bmp\0'));bitmap.fieldc=2;return 1;};
 f.world.castNativeDrawPointAlpo=scene=>{assert.equal(scene,area);return area;};
 f.world.invokeNativePictureFrameVirtual=(_a,_t,slot,...args)=>{events.push([slot,...args]);if(slot===0x4c){assert.equal(text(f.raw.subarray(0x3c78)),'Changed.bmp');s.field3b64=area;}};
 f.world.invokeNativePictureFrameSceneVirtual=(scene,table,slot,flag)=>{events.push([scene,table,slot,flag]);if(slot===0x1ac)area.execution.field0=nextTable;};
 f.api.setPicture(actor,path,0);assert.deepEqual(events,[[0x4c,1],[area,firstTable,0x1ac,1],[area,nextTable,0x4c,1],[0x1ac,1],[0x2f8]]);
});

test('scalar Picture Frame deletion releases embedded films, away film and borrowed head without freeing embedded storage',()=>{for(const flags of [0,1]){const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,table=s.field0,ref=constructNativeSpriteReference({});f.world.getNativePictureFrameDestructionStackBytes=(_a,n)=>new Uint8Array(n).fill(165);ref.fieldc=actor;createNativeReferenceLink(f.world).link(ref,s.field4020);s.field3c60=createNativeTextureBitmap(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);s.field0={address:123};createNativeActorDeletion(f.world).invoke(actor,table,0,flags);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,flags?0:1);assert.equal(f.heap.stackDiagnostics().frames,0);if(!flags)f.world.freeNativePetConstruction(actor);}});
test('Picture options preserve impossible signed-byte sentinel and write empty filename with NUL',()=>{for(const [save,marked] of [[false,false],[true,false],[false,true]]){const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,seen=[];f.world.getNativePictureFrameDestructionStackBytes=(_a,n)=>new Uint8Array(n);f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});const shell={flag2c:1,flag2d:Number(save),field30:1};f.world.getShlGlobals=()=>shell;if(marked)markNativePersistentRetirement(actor);s.flag366a=1;s.flag3669=3;s.field39a8=0;s.field3694=-7;f.heap.bytes(actor).set(Buffer.from('Frame\0'),0x3696);f.heap.bytes(actor)[0x3c78]=0;f.world.writeNativePictureFrameOption=(_o,k,v,n,t)=>{seen.push([text(k),[...v.subarray(0,n)],n,t]);shell.flag2d=1;};f.world.removeNativePictureFrameOption=(_o,k)=>{seen.push([text(k),'remove']);shell.flag2d=1;};f.api.deleteActor(actor,1);assert.deepEqual(seen,(save||marked)?[["Frame -7's Physical",[3],1,3],["Frame -7's PictFile",[0],1,1]]:[["Frame -7's Physical",'remove'],["Frame -7's PictFile",'remove']]);assert.equal(f.heap.diagnostics().heapAllocations,0);}});
test('native embedded-film failure retires only later members and base, while host faults retain them',()=>{for(const nativeCode of [undefined,7]){const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,error=Object.assign(Error('embedded'),{nativeCode}),calls=[];f.world.getNativePictureFrameDestructionStackBytes=(_a,n)=>new Uint8Array(n);f.world.destroyNativePictureFrameEmbeddedBitmap=bitmap=>{calls.push(bitmap);if(bitmap===s.field3ecc)throw error;createNativeTextureBitmap(f.world).destroy(bitmap,0);};assert.throws(()=>f.api.deleteActor(actor,1),e=>e===error);assert.deepEqual(calls,nativeCode?[s.field3ecc,s.field3d7c]:[s.field3ecc]);assert.equal(f.heap.stackDiagnostics().frames,nativeCode?0:1);assert.ok(f.heap.bytes(actor).length>0);}});

test('deletion captures formatter and name pointer but reloads signed ID and live name bytes for second key',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,shell={flag2c:1,flag2d:1,field30:1},keys=[],formats=[];
 f.world.getNativePictureFrameDestructionStackBytes=(_a,n)=>new Uint8Array(n);f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.getShlGlobals=()=>shell;s.flag366a=1;s.field39a8=0;s.field3694=-2;s.field3696.set(Buffer.from('Frame\0'));
 f.world.formatNativePictureFrameOption=(out,pattern,name,id)=>{formats.push([name,id]);out.set(Buffer.from(pattern.replace('%s',text(name)).replace('%d',String(id))+'\0'));s.field3694=-9;s.field3696.set(Buffer.from('Changed\0'));f.world.formatNativePictureFrameOption=()=>assert.fail('captured formatter must remain');};
 f.world.writeNativePictureFrameOption=(_o,key)=>keys.push(text(key));f.api.deleteActor(actor,1);
 assert.deepEqual(keys,["Frame -2's Physical","Changed -9's PictFile"]);assert.equal(formats[0][0],formats[1][0]);assert.deepEqual(formats.map(x=>x[1]),[-2,-9]);assert.equal(f.heap.diagnostics().heapAllocations,0);
});


test('all five verified frame colors retain original properties and captured module identity across live root replacement',()=>{
 for(const [container,row]of Object.entries(NATIVE_PICTURE_FRAME_MODULES)){
  const f=fixture(),module={container,sha256:row.sha256},actor=f.api.construct(f.raw,module),s=actor.execution,table=s.field0,properties=[],other={container:'Toyz/Yellow Picture Frame.toy',sha256:NATIVE_PICTURE_FRAME_MODULES['Toyz/Yellow Picture Frame.toy'].sha256};
  f.world.getNativePictureFrameDestructionStackBytes=(_a,n)=>new Uint8Array(n);
  s.field0=nativePictureFrameTables(other).root;s.field3694=7;s.field3696.fill(0);s.field3696.set(Buffer.from('Frame\0'));s.flag3669=1;
  f.world.nextRandom=()=>0;f.world.readNativePictureFrameOption=()=>0;f.world.invokeNativePictureFrameVirtual=(_a,_t,slot,...args)=>{if(slot===0x190)properties.push(args);else assert.equal(slot,0x2ec);};
  // Use the native dispatcher for the captured module method, while nested
  // virtual calls observe the receiver's replacement root.
  const dispatch=f.world.invokeNativePictureFrameVirtual;delete f.world.invokeNativePictureFrameVirtual;
  f.world.readNativePictureFrameOption=()=>{f.world.invokeNativePictureFrameVirtual=dispatch;return 0;};
  f.api.invoke(actor,table,0x2e4,1,null);
  assert.equal(s.field3adc,row.color,container);assert.equal(s.field3acc,21);assert.equal(s.field3ae0,12);assert.equal(s.field3ae4,100);assert.equal(s.field3ae8,80);assert.equal(s.field3aec,28);assert.equal(s.field3b2c,15);assert.equal(f.heap.stackDiagnostics().frames,0);
  s.field0=table;f.api.deleteActor(actor,1);assert.equal(f.heap.diagnostics().heapAllocations,0);
  assert.throws(()=>nativePictureFrameTables({container,sha256:'0'.repeat(64)}),/verified original module/);
 }
});


test('all frame colors move through the actual grabbed update hold-point route and reject copied tables',()=>{
 for(const [container,row]of Object.entries(NATIVE_PICTURE_FRAME_MODULES)){
  const f=fixture(),actor=f.api.construct(f.raw,{container,sha256:row.sha256}),s=actor.execution,table=s.field0,update=createNativeToyUpdateVirtuals(f.world),out={};
  s.field3c24=null;s.field3310=-1;s.field3b64=null;s.field140=10;s.field148=50;s.field144=20;s.field14c=80;
  s.field3bb0=1;s.field3bb4=2;s.field3bb8=3;s.field3bbc=4;
  assert.equal(update(actor,table,0x40,out,130,250),out);
  assert.deepEqual(out,{x:130,y:250});
  assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[110,220,150,280]);
  assert.deepEqual([s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],[0,0,0,0]);
  assert.equal(s.flag3bcc,1);assert.equal(s.flag137,1);assert.equal(s.flag13c,1);
  assert.deepEqual(update(actor,table,0x3c,{}),out);
  assert.throws(()=>update(actor,{...table},0x40,{},0,0),/invokeUnknownNativeToyUpdateVirtual/);
  f.world.getNativePictureFrameDestructionStackBytes=(_a,n)=>new Uint8Array(n);
  assert.equal(createNativeActorRemoval(f.world).invoke(actor,table,0x6c,257),1);assert.equal(s.flag1c8,1);assert.throws(()=>createNativeActorRemoval(f.world).invoke(actor,{...table},0x6c,0),/invokeUnknown/);
  f.api.deleteActor(actor,1);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('picture collision uses saved name and ID for both reads and clears scope on native failure',()=>{const f=fixture(),actor=f.api.construct(f.raw,module),s=actor.execution,keys=[],error={nativeCode:71};s.field3694=133;f.heap.bytes(actor,0x3696).set(Buffer.from('Live Frame\0'));f.world.readNativePictureFrameOption=(_o,key,d)=>{keys.push(text(key));if(keys.length%2===1){d[0]=1;return 1;}throw error;};assert.throws(()=>withNativeSavedToyReadIdentity(actor,{name:'Saved Frame',id:131},()=>f.api.initializeProperties(actor,0,null)),e=>e===error);assert.deepEqual(keys,["Saved Frame 131's Physical","Saved Frame 131's PictFile"]);assert.equal(s.field3694,133);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.api.initializeProperties(actor,0,null),e=>e===error);assert.deepEqual(keys.slice(2),["Live Frame 133's Physical","Live Frame 133's PictFile"]);});
