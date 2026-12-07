import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeAssetPlan,createNativeAssetStore} from '../../web/petz/native-asset-store.js';

test('entering South Seas loads and registers its native Beach wave dependency before opening the room gate',async()=>{
 const south='Area/South Seas.env',beach='Area/Beach.env',family='Area/Family Room.env',core='Petz 5 Rez.dll#core';
 const files=[family,south,beach,core].map(name=>({name}));
 const plan=createNativeAssetPlan({files,refers:{family:[family],southSeas:[south],beach:[beach,core]}});
 assert.deepEqual(plan.rooms.get('south seas').files,[south,beach]);
 assert.deepEqual(plan.rooms.get('beach').files,[beach]);
 assert.ok(plan.start.includes(core));
 const bytes=Uint8Array.of(1,2,3,4),keeper={encoded:{$nativeBytes:[beach,0,bytes.length,1]}};
 const pending=new Map([[beach,[{module:{container:beach,size:bytes.length,sha256:'module'},
  metadata:{container:beach,type:'SPR',name:'BEACHWAVES',size:bytes.length,sha256:'wave'},keeper,proven:true,head:false}]]]);
 const loaded=new Set([family,core]),requests=[],registered=[],clock=[];
 const bundle={files,present:name=>loaded.has(name),
  async loadModules(names){requests.push([...names]);for(const name of names)loaded.add(name);},
  attach(value){assert.equal(value,keeper);assert.ok(loaded.has(beach));value.encoded=bytes;}};
 const store=createNativeAssetStore({mode:'rooms',plan,index:{rows:new Map(),paths:new Map()},pending,bundle,present:[family,core],cacheStorage:null});
 store.bindRuntime({registry:{},observe(){},register:(_registry,entries)=>registered.push(...entries),
  filesystem:{hostServices:{}},world:{getShlGlobals:()=>({field368:0})},sceneName:scene=>scene.name,
  freeze:()=>clock.push('freeze'),thaw:()=>clock.push('thaw')});
 try{
  const intent=store.sceneGate({name:'South Seas'},false);
  assert.deepEqual(intent,{kind:'assets',room:'South Seas',files:[south,beach]});
  assert.equal(store.resident(beach),false);assert.deepEqual(registered,[]);
  await store.resolve(intent);
  assert.deepEqual(requests,[[south,beach]]);assert.deepEqual(clock,['freeze','thaw']);
  assert.equal(registered.length,1);assert.equal(registered[0].module.container,beach);
  assert.deepEqual(registered[0].resources.map(row=>[row.metadata.type,row.metadata.name,row.bytes]),[['SPR','BEACHWAVES',bytes]]);
  assert.equal(store.sceneGate({name:'South Seas'},false),null);
  assert.equal(store.sceneGate({name:'Beach'},false),null,'the dependency is reused when Beach is entered later');
  assert.equal(store.diagnostics().violations.length,0);
 }finally{store.dispose();}
});
