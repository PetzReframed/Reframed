import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeApplicationConstruction} from '../../web/petz/native-application-construction.js';
import {createNativeCasePetPopup} from '../../web/petz/native-case-pet-popup.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {createNativeApplicationPopup} from '../../web/petz/native-application-popup.js';
import {createBrowserNativePopupPlatform} from '../../web/petz/browser-native-popup-platform.js';
const put=(b,s)=>b.set(Uint8Array.from([...s].map(x=>x.charCodeAt(0)).concat(0))),str=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(count=0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],world={...heap.hostServices,nextRandom:()=>0,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeCasePetPopupStackBytes:n=>new Uint8Array(n).fill(0xa5)},alloc=n=>world.allocateNativePetConstruction(n),actor=createNativeCaseConstruction(world).construct(alloc(0x43bc)),shell=createNativeShellStorage(alloc(0x764)),menu={name:'menu'},old={name:'old'};world.getShlGlobals=()=>shell;shell.field75c=old;shell.field540={window:1};shell.field518={module:1};shell.field378=0;world.global66a85c={field0:alloc(1),field4:0};world.global66aa00=alloc(Math.max(count*0x430,1));world.global66aa10=alloc(Math.max(count*16,1));world.global66aa04=count;world.global66a9a8=alloc(50);world.global66a968={icons:1};const infos=[];for(let i=0;i<count;i++){const info=alloc(0x5bc84),state=alloc(0x34);heap.writePointer(info,0x5bbb4,state);heap.bytes(state)[0x30]=1;heap.writePointer(world.global66aa10,i*16+12,info);infos.push(info);const b=heap.bytes(world.global66aa00,i*0x430,0x430);new DataView(b.buffer,b.byteOffset).setUint16(0,3000+i,true);put(b.subarray(2),'Pet'+i);put(b.subarray(0x330),'Breed'+i);}world.registerNativeExitHandler=()=>{};createNativeApplicationConstruction(world).initialize(heap.registerStaticStorage(new Uint8Array(0x48)));world.destroyMenu=x=>calls.push(['destroy',x]);world.createPopupMenu=()=>{calls.push(['create']);return menu;};world.loadStringA=(module,id,out,cap)=>{calls.push(['string',id,cap]);put(out,id===0x1b59?'%s the %s':id===0x1c05?'Mixed Breed':' and child');};world.clientToScreen=(window,p)=>{calls.push(['screen',window]);const d=new DataView(p.buffer,p.byteOffset);d.setInt32(0,d.getInt32(0,true)+100,true);d.setInt32(4,d.getInt32(4,true)+200,true);};world.selectNativeCasePetIcon4d70a0=()=>({icon:1});world.getNativeCasePetThreshold4db3b0=()=>0;const items=[];world.insertMenuItemA=(m,i,position,b)=>{const d=new DataView(b.buffer,b.byteOffset);items.push({menu:m,index:i,position,words:Array.from({length:11},(_,k)=>d.getUint32(k*4,true)),label:str(heap.bytes(heap.readPointer(b,36)))});return 1;};actor.execution.field3c7c=20;actor.execution.field3c78=30;actor.execution.field3c8c=40;actor.execution.field3c88=50;return{heap,world,alloc,actor,shell,menu,old,infos,items,calls,api:createNativeCasePetPopup(world)};}
test('empty roster still owns a real menu and queues its live handle with original popup coordinates',()=>{const f=fixture(),before=f.heap.diagnostics().heapAllocations;f.api.invoke(f.actor,NATIVE_CASE_TABLES.root,0x2d8,1);assert.equal(f.actor.execution.field3dc0,1);assert.equal(f.shell.field75c,f.menu);assert.deepEqual(f.calls.map(x=>x[0]),['destroy','create','string','string','screen']);assert.deepEqual([f.shell.field504,f.shell.field508,f.shell.flag50c],[140,250,1]);const row=f.world.global6587e0.field0;assert.equal(new DataView(f.heap.bytes(row).buffer,f.heap.bytes(row).byteOffset).getInt32(0,true),9);assert.equal(f.heap.readPointer(row,4),f.menu);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('roster labels and signed WORD ids produce actual 44-byte menu records, with blocked pets skipped',()=>{const f=fixture(3);f.heap.bytes(f.infos[1])[0x5bbb2]=1;const b=f.heap.bytes(f.world.global66aa00);new DataView(b.buffer,b.byteOffset).setUint16(0,0xffff,true);f.heap.bytes(f.infos[0])[0x5bbb0]=1;f.world.getNativeCasePetThreshold4db3b0=()=>1;f.api.show(f.actor,0);assert.equal(f.items.length,2);assert.deepEqual(f.items.map(x=>x.index),[0,2]);assert.equal(f.items[0].words[4],0xffffffff);assert.equal(f.items[0].words[8],7);assert.equal(f.items[0].label,'Pet0 the Breed0');assert.equal(f.items[0].words[10],f.items[0].label.length);assert.deepEqual(f.items[0].words.slice(0,4),[44,0x3b,0,0]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('created menu stays captured for inserts while final notice reloads shell menu after coordinate conversion',()=>{const f=fixture(1),replacement={menu:2};f.world.selectNativeCasePetIcon4d70a0=()=>{f.shell.field75c=replacement;return null;};f.api.show(f.actor,0);assert.equal(f.items[0].menu,f.menu);assert.equal(f.heap.readPointer(f.world.global6587e0.field0,4),replacement);});
test('live roster count and retained info sex are reloaded after callbacks',()=>{const f=fixture(2);f.world.getNativeCasePetThreshold4db3b0=info=>{f.heap.bytes(info)[0x5bbb0]=1;f.world.global66aa04=1;return 0;};f.api.show(f.actor,0);assert.equal(f.items.length,1);assert.equal(f.items[0].words[8],6);});
test('native menu error frees borrowed vector but preserves installed menu; host errors preserve reached stack',()=>{for(const native of[true,false]){const f=fixture(),before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('menu error'),native?{nativeCode:7}:{});f.world.loadStringA=()=>{throw error;};assert.throws(()=>f.api.show(f.actor,0),e=>e===error);assert.equal(f.shell.field75c,f.menu);assert.equal(f.heap.diagnostics().heapAllocations,before+(native?0:1));assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.calls.filter(x=>x[0]==='destroy').length,1);}});
test('unnamed breed label uses the real static cache and keeps load-before-translation order',()=>{const f=fixture(2);for(const info of f.infos)f.heap.bytes(f.heap.readPointer(info,0x5bbb4))[0x30]=0;f.api.show(f.actor,0);assert.deepEqual(f.items.map(x=>x.label),['Pet0 the Mixed Breed','Pet1 the Mixed Breed']);assert.equal(f.calls.filter(x=>x[0]==='string'&&x[1]===0x1c05).length,1);});

test('actual shared registry predicate excludes unavailable actors and disables only the matching live WORD id',()=>{const f=fixture(2),raw=f.alloc(0x3c60),v=createNativeHeapRecordViews(f.heap,raw),state=v.record(0,0x3c60,{words:[0x3694]});state.field0={address:0x5b7e28};state.flag1c8=0;state.field3694=3000;const pet={execution:state};f.world.global66a85c.field0=f.alloc(4);f.world.global66a85c.field4=1;f.heap.writePointer(f.world.global66a85c.field0,0,pet);const before=f.heap.diagnostics().heapAllocations;f.api.show(f.actor,0);assert.deepEqual(f.items.map(x=>x.words[3]),[3,0]);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native query failure retires the real predicate head and vector before propagating',()=>{const f=fixture(),error=Object.assign(Error('query'),{nativeCode:2}),before=f.heap.diagnostics().heapAllocations;let predicate;f.world.enumerateNativeCasePopupPets4c9720=(registry,vector,filter)=>{predicate=filter;throw error;};assert.throws(()=>f.api.show(f.actor,0),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.heap.bytes(predicate));assert.equal(f.shell.field75c,f.menu);});
test('retained initial shell receives created menu even when DestroyMenu switches the live shell',()=>{const f=fixture(),other=createNativeShellStorage(f.alloc(0x764));other.field518=f.shell.field518;other.field540={window:2};other.field75c={menu:2};other.field378=0;f.world.destroyMenu=()=>{f.world.getShlGlobals=()=>other;};f.api.show(f.actor,0);assert.equal(f.shell.field75c,f.menu);assert.notEqual(other.field75c,f.menu);assert.equal(f.heap.readPointer(f.world.global6587e0.field0,4),other.field75c);assert.equal(other.field504,120);assert.equal(f.shell.field504,0);});

test('popup screen coordinates remain signed scalar DWORDs on negative-position monitors',()=>{const f=fixture();f.world.clientToScreen=(window,p)=>{const d=new DataView(p.buffer,p.byteOffset);d.setInt32(0,-1920,true);d.setInt32(4,-100,true);};f.api.show(f.actor,0);assert.deepEqual([f.shell.field504,f.shell.field508],[-1920,-100]);});

test('original icon selector captures sex-specific fallback before cache lookup and never substitutes Filmstrips',()=>{const f=fixture(1),icons=f.alloc(8),first={icon:'first'},second={icon:'second'},row=f.heap.bytes(f.world.global66aa00,0,0x430),d=new DataView(row.buffer,row.byteOffset);f.heap.writePointer(icons,0,first);f.heap.writePointer(icons,4,second);d.setUint32(0x314,1,true);assert.equal(f.api.selectIcon(icons,row),second);d.setInt32(0x310,1,true);assert.equal(f.api.selectIcon(icons,row),first);d.setUint32(0x314,9,true);const cache=f.alloc(16);f.heap.writePointer(cache,4,null);f.world.getNativeCasePetIconCache4d6950=()=>{f.heap.writePointer(icons,0,second);return cache;};assert.equal(f.api.selectIcon(icons,row),first);f.heap.writePointer(cache,4,first);assert.equal(f.api.selectIcon(icons,row),first);});

test('raw global registry pointer and sibling count excludes unavailable actors and disables only the matching live WORD id',()=>{const f=fixture(2),raw=f.alloc(0x3c60),v=createNativeHeapRecordViews(f.heap,raw),state=v.record(0,0x3c60,{words:[0x3694]});state.field0={address:0x5b7e28};state.flag1c8=0;state.field3694=3000;const pet={execution:state};f.world.global66a85c=f.alloc(4);f.world.global66a860=1;f.heap.writePointer(f.world.global66a85c,0,pet);const before=f.heap.diagnostics().heapAllocations;f.api.show(f.actor,0);assert.deepEqual(f.items.map(x=>x.words[3]),[3,0]);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);});
// Port addition: in the Nursery Pick A Pet lists the pets that keep a litter (a child slot, PetzInfo +5bc10). The
// pets still with a parent (+5bbb2) are listed in no room.
test('Pick A Pet in the Nursery lists only the pets that keep a litter',()=>{
 for(const [room,rows] of [['Nursery',[1]],['Kitchen',[0,1]]]){
  const f=fixture(3);f.heap.bytes(f.infos[2])[0x5bbb2]=1;f.heap.writePointer(f.infos[1],0x5bc10,f.world.allocateNativePetConstruction(16));
  f.world.global66a820={field32a:room};f.world.getNativeCasePetThreshold4db3b0=()=>0;
  f.api.show(f.actor,0);assert.deepEqual(f.items.map(x=>x.index),rows,room);
 }
});

test('either Nursery picker releases input with no eligible pets and routes a new player to adoption',()=>{
 for(const slot of [0,1])for(const count of [0,2]){
  const f=fixture(count),{world,shell}=f,events=[],travel=[];
  Object.assign(world,{
   global66a820:{field32a:'Nursery',field9d4:null},global66a094:null,global66a0a4:null,
   getNativeCaseInputStackBytes:n=>new Uint8Array(n),runNativeCaseBaseInput(){},
   invokeNativeCasePhaseVirtual(actor,table,id,...args){
    if(id===0x2d8)return f.api.invoke(actor,table,id,...args);
    assert.ok(id===0x48||id===0x2a4);
   },
   setNativeCaseArea4ceb10:(_,name)=>travel.push(str(name))
  });
  world.global6587ec=world.global6587ed=1;
  let capture=shell.field540;
  world.getCapture=()=>capture;world.releaseCapture=()=>{capture=null;};
  const popup=createBrowserNativePopupPlatform(world,{
   container:{ownerDocument:{}},resources:{menuItems:menu=>{assert.equal(menu,f.menu);return f.items;}},
   sendMessage:(...args)=>events.push(args)
  });
  Object.assign(world,popup.hostServices);
  // Release the pressed button inside its Case rectangle.
  shell.field2f8=5;shell.field2fc=5;shell.flag2da=0;shell.flag2db=1;
  const bytes=f.heap.bytes(f.heap.owner(f.actor)),state=new DataView(bytes.buffer,bytes.byteOffset);
  [0,0,10,10].forEach((value,i)=>state.setInt32(0x3c74+16*slot+4*i,value,true));
  state.setInt32(0x3d14+4*slot,1,true);
  createNativeCasePhases(world).input(f.actor);
  assert.equal(f.items.length,0);
  if(!count){
   assert.deepEqual(travel,['Adoption Center']);assert.equal(shell.flag554,0);continue;
  }
  assert.deepEqual(travel,[]);assert.equal(f.actor.execution.field3dc0,slot);
  createNativeApplicationPopup(world).show({},world.global6587e0.field0);
  assert.equal(shell.flag554,0,'game input unlocked');
  assert.deepEqual([world.global6587ec,world.global6587ed,capture],[0,0,null]);
  assert.equal(popup.diagnostics().open,false);
  popup.cancel();
  assert.deepEqual(events,[[shell.field540,0x861,0x84a50000,0]]);
 }
});
