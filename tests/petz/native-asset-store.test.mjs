import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {NATIVE_ASSET_DELIVERY,NATIVE_ASSET_BACKGROUND_KEY,createNativeAssetBackgroundSetting,createNativeRoomDownloads,createNativeAssetPlan,createNativeAssetStore,indexNativeAssetReferences,nativeAssetHeadRow,loadNativeApplicationAssets,withNativeApplicationAssets,takeNativeAssetHeads,deferNativeAssetRows} from '../../web/petz/native-asset-store.js';
import {openNativeApplicationBundle,takeNativeApplicationBytes} from '../../web/petz/native-application-loader.js';

const files=['Toyz','Area/Family Room.env','Area/Kitchen.env','Area/Arabia.env','Area/Editor.env','Area/Wild West.env','Petz 5 Rez.dll#core','Petz 5 Rez.dll#miniGames','Petz 5 Rez.dll#scarabCrunch','Petz 5 Rez.dll#wildWest','Catz/Tabby.cat','@files'].map(name=>({name}));
const refers={family:['Area/Family Room.env'],kitchen:['Area/Kitchen.env'],arabia:['Area/Arabia.env'],editor:['Area/Editor.env'],wildWest:['Area/Wild West.env','Petz 5 Rez.dll#wildWest'],miniGames:['Petz 5 Rez.dll#core','Petz 5 Rez.dll#miniGames'],scarabCrunch:['Petz 5 Rez.dll#scarabCrunch'],adoption:['Petz 5 Rez.dll#core'],breeds:['Catz/Tabby.cat','Petz 5 Rez.dll#core'],files:['@files','Area/Kitchen.env','Catz/Tabby.cat']};
const ref=(file,offset=0,size=300)=>({$nativeBytes:[file,offset,size,1]});
const payload=()=>({
 kitchen:{version:1,scope:'kitchen',modules:[{container:'Area/Kitchen.env',size:9,sha256:'k',resources:[{type:'BMP',name:'KITCHEN',encoded:ref('Area/Kitchen.env')},{type:'SRF',name:'KITCHEN',encoded:ref('Area/Kitchen.env',300)},{type:'BMP',name:'ICON_KITCHEN',encoded:ref('Area/Kitchen.env',600)},{type:'6',name:'63',encoded:'AAAA'}]}]},
 scarabCrunch:{version:1,modules:[{container:'Petz 5 Rez.dll',size:9,sha256:'r',resources:[{type:'SPR',name:'SCARAB',encoded:ref('Petz 5 Rez.dll#scarabCrunch')}]}]},
 miniGames:{version:1,modules:[{container:'Petz 5 Rez.dll',size:9,sha256:'r',resources:[{type:'SPR',name:'SCARBSMOKE',encoded:ref('Petz 5 Rez.dll#miniGames')},{type:'SPR',name:'HART',encoded:ref('Petz 5 Rez.dll#core')}]}]},
 breeds:[{breedId:'cat-1',breedModule:{encoded:ref('Catz/Tabby.cat')},modules:[{container:'Catz/Tabby.cat',size:9,sha256:'t',resources:[{type:'BMP',name:'FUR',encoded:ref('Catz/Tabby.cat',10)}]}]}],
 files:[{path:'C:/Petz/Resource/Area/Kitchen.env',encoded:ref('Area/Kitchen.env',0,900)},{path:'C:/Petz/Resource/Catz/Tabby.cat',encoded:ref('Catz/Tabby.cat',0,900)}]});

test('the plan defers only rooms and their Petz 5 Rez segments',()=>{
 const plan=createNativeAssetPlan({files,refers});
 assert.deepEqual([...plan.rooms.keys()],['family room','kitchen','arabia','wild west','editor']); // adoption: no room file in this bundle
 assert.deepEqual(plan.rooms.get('kitchen'),{key:'kitchen',name:'Kitchen',container:'Area/Kitchen.env',files:['Area/Kitchen.env']});
 assert.deepEqual(plan.rooms.get('arabia').files,['Area/Arabia.env','Petz 5 Rez.dll#scarabCrunch','Petz 5 Rez.dll#miniGames']);
 assert.deepEqual(plan.rooms.get('wild west').files,['Area/Wild West.env','Petz 5 Rez.dll#wildWest','Petz 5 Rez.dll#miniGames']);
 assert.deepEqual(plan.start,['Toyz','Petz 5 Rez.dll#core','Catz/Tabby.cat','@files']);
 assert.equal(plan.deferred.has('Petz 5 Rez.dll#core'),false);
});

test('head rows are the rows initialize reads of every room',()=>{
 for(const [type,name] of [['SRF','KITCHEN'],['TXT','SOUNDS_AREA_KITCHEN'],['6','63'],['10','1003'],['BMP','ICON_KITCHEN'],['SPR','CLOSETBUTTONS'],['SPR','ICONS']])assert.equal(nativeAssetHeadRow(type,name),true,type+':'+name);
 for(const [type,name] of [['BMP','KITCHEN'],['SPR','CABINET'],['WAV','ENV_DRIP'],['BMP','ICONS']])assert.equal(nativeAssetHeadRow(type,name),false,type+':'+name);
});

test('references are indexed by row and by mounted path while unresolved',()=>{
 const index=indexNativeAssetReferences(payload());
 assert.equal(index.rows.get('area/kitchen.env|BMP|KITCHEN'),'Area/Kitchen.env');
 assert.equal(index.rows.get('petz 5 rez.dll|SPR|SCARBSMOKE'),'Petz 5 Rez.dll#miniGames');
 assert.equal(index.rows.get('catz/tabby.cat|BMP|FUR'),'Catz/Tabby.cat');
 assert.equal(index.rows.has('area/kitchen.env|6|63'),false); // inline rows have no byte file
 assert.equal(index.paths.get('c:\\petz\\resource\\area\\kitchen.env'),'Area/Kitchen.env');
});

function runtime(saved){
 const observers=[],opened=[],world={getShlGlobals:()=>({field368:7}),global66a820:{name:'Family Room'},
  regOpenKeyExA(root,path,options,access,out){assert.equal(root,0x80000002);assert.equal(path,'Software\\StudioMythos\\Petz 5\\4.00.00');assert.equal(access,0x20019);if(saved===undefined)return 2;out.field0={};return 0;},
  regQueryValueExA(handle,name,reserved,type,out,count){assert.equal(name,"Oberon's Area");if(saved===null)return 2;for(let i=0;i<saved.length;i++)out[i]=saved.charCodeAt(i);return 0;},regCloseKey:()=>0};
 const filesystem={hostServices:{fopen(name,mode){opened.push([name,mode]);return'file';},constructNativePetSaveFileInput(path,mode){opened.push([path,mode]);return'input';}}};
 return{observers,opened,world,filesystem,bind:store=>store.bindRuntime({registry:'registry',observe:(registry,callback)=>{assert.equal(registry,'registry');observers.push(callback);},filesystem,world,sceneName:scene=>scene.name})};
}
const store=()=>createNativeAssetStore({mode:'shadow',plan:createNativeAssetPlan({files,refers}),index:indexNativeAssetReferences(payload())});
const row=(container,type,name)=>Object.freeze({container,type,name});

test('shadow: reads inside the ledger, of head rows and of start files are silent',()=>{
 const s=store(),r=runtime('Kitchen');r.bind(s);assert.equal(r.world.nativeAssets,s);s.beforeInitialize();
 const read=r.observers[0];
 for(const resource of [row('Area/Kitchen.env','BMP','KITCHEN'),row('Petz 5 Rez.dll','SPR','HART'),row('Catz/Tabby.cat','BMP','FUR'),row('Area/Kitchen.env','6','63'),row('Unknown.dll','SPR','X')])read(resource);
 assert.equal(r.filesystem.hostServices.fopen('C:\\Petz\\Resource\\Area\\Kitchen.env','rb'),'file');assert.deepEqual(r.opened,[['C:\\Petz\\Resource\\Area\\Kitchen.env','rb']]);
 assert.deepEqual(s.diagnostics().violations,[]);assert.equal(s.diagnostics().reads,5);
 assert.deepEqual(s.diagnostics().ledger.filter(name=>name.startsWith('Area/')),['Area/Family Room.env','Area/Kitchen.env']);
});

test('shadow: a read or an open outside the ledger is recorded, and the game goes on',()=>{
 const s=store(),r=runtime(null);r.bind(s);s.beforeInitialize(); // no saved room: the Family Room only
 const read=r.observers[0],big=row('Area/Kitchen.env','BMP','KITCHEN');
 read(row('Area/Kitchen.env','SRF','KITCHEN'));read(row('Area/Kitchen.env','BMP','ICON_KITCHEN'));assert.equal(s.diagnostics().violations.length,0); // head rows
 read(big);read(row('Petz 5 Rez.dll','SPR','SCARBSMOKE'));
 assert.equal(r.filesystem.hostServices.fopen(Uint8Array.from('C:/Petz/Resource/Area/Kitchen.env\0',c=>c.charCodeAt(0)),'rb'),'file');
 assert.equal(r.filesystem.hostServices.constructNativePetSaveFileInput('C:\\Petz\\Resource\\Catz\\Tabby.cat',0x81),'input'); // a start file: silent
 const found=s.diagnostics().violations;
 assert.deepEqual(found.map(v=>[v.file,v.container??v.path,v.type??null,v.name??null,v.tick,v.area]),[['Area/Kitchen.env','Area/Kitchen.env','BMP','KITCHEN',7,'Family Room'],['Petz 5 Rez.dll#miniGames','Petz 5 Rez.dll','SPR','SCARBSMOKE',7,'Family Room'],['Area/Kitchen.env','c:\\petz\\resource\\area\\kitchen.env',null,null,7,'Family Room']]);
 assert.equal(typeof found[0].stack,'string');
 // the gate of the update that builds the room admits its files; nothing to wait for in shadow mode
 assert.equal(s.sceneGate({name:'Kitchen'},false),null);read(big);assert.equal(s.diagnostics().violations.length,3);
 assert.equal(s.sceneGate({name:'Arabia'},false),null);read(row('Petz 5 Rez.dll','SPR','SCARBSMOKE'));read(row('Petz 5 Rez.dll','SPR','SCARAB'));assert.equal(s.diagnostics().violations.length,3);
});

test('shadow: a saved custom playscene and a custom scene gate admit the Editor; an unknown scene admits nothing',()=>{
 const s=store(),r=runtime('My Scene');r.bind(s);s.beforeInitialize();
 assert.deepEqual(s.diagnostics().ledger.filter(name=>name.startsWith('Area/')),['Area/Family Room.env','Area/Editor.env']);
 const t=store(),q=runtime(undefined);q.bind(t);t.beforeInitialize();
 assert.equal(t.sceneGate({name:'Desktop'},false),null);assert.deepEqual(t.diagnostics().ledger.filter(name=>name.startsWith('Area/')),['Area/Family Room.env']);
 assert.equal(t.sceneGate({name:'Anything'},true),null);assert.equal(t.diagnostics().ledger.includes('Area/Editor.env'),true);
});

test('delivery all is the unchanged load and gives no store; other values are refused',async()=>{
 assert.deepEqual([...NATIVE_ASSET_DELIVERY],['all','shadow','rooms']);
 await assert.rejects(loadNativeApplicationAssets({delivery:'toys'}),/Invalid asset delivery setting/);
 await assert.rejects(loadNativeApplicationAssets({delivery:'all',fetchImpl:async()=>{throw Object.assign(Error('stop'),{name:'AbortError'});}}),/stop/);
});

// ---- rooms -----------------------------------------------------------------------------------------------------
const HEADS='C:/Petz/Resource/@heads/';
// A bundle as the loader gives it: files load by name, a reference is restored through its holder once its file is in.
function fakeBundle({fail=0}={}){
 const loaded=new Set(),asked=[];let failures=fail;
 const bytesOf=reference=>Uint8Array.from({length:reference[2]},(_,i)=>(reference[1]+i+reference[0].length)&255);
 return{files:files.map(({name})=>({name,file:name.replace(/\W/g,'_')+'.bin',size:1000,sha256:'f'.repeat(64)})),asked,loaded,bytesOf,
  present:name=>loaded.has(name),
  async loadModules(names){asked.push([...names]);if(names.length&&failures-->0)throw Error('Cannot load native application resources after 3 attempts.');for(const name of names)loaded.add(name);},
  attach(value){const walk=item=>{if(!item||typeof item!=='object'||ArrayBuffer.isView(item))return;for(const key of Object.keys(item)){const child=item[key];if(Array.isArray(child?.$nativeBytes)){if(loaded.has(child.$nativeBytes[0]))item[key]=bytesOf(child.$nativeBytes);}else walk(child);}};walk(value);return value;}};
}
const roomsPayload=()=>{const p=payload();for(const key of ['kitchen','scarabCrunch','miniGames'])p[key].modules[0].resources.forEach((r,i)=>Object.assign(r,{language:'1033',offset:i*300,size:300,sha256:'a'+i}));
 p.files.push({path:HEADS+'Area>Kitchen.env|SRF|KITCHEN',encoded:ref('@files',10,300)},{path:HEADS+'Area>Kitchen.env|BMP|ICON_KITCHEN',encoded:ref('@files',400,300)},{path:HEADS+'Area>Kitchen.env|FILE|HEAD',encoded:btoa('MZ'+'h'.repeat(62))});return p;};
const clockOf=()=>({
 setTimeout(callback,delay){if(delay===60000)return setTimeout(callback,delay);queueMicrotask(callback);},
 clearTimeout(timer){clearTimeout(timer);},performance:{now:()=>0},
});

test('head copies leave payload.files and are found by row',()=>{
 const p=roomsPayload(),heads=takeNativeAssetHeads(p);
 assert.deepEqual(p.files.map(row=>row.path),['C:/Petz/Resource/Area/Kitchen.env','C:/Petz/Resource/Catz/Tabby.cat']);
 assert.deepEqual([...heads.keys()],['area/kitchen.env|SRF|KITCHEN','area/kitchen.env|BMP|ICON_KITCHEN','area/kitchen.env|FILE|HEAD']);
 assert.equal(takeNativeAssetHeads({}).size,0);
});

test('rooms: rows of a room that is not loaded are deferred with their head copies; nothing changes if anything else is unresolved',()=>{
 const plan=createNativeAssetPlan({files,refers}),bundle=fakeBundle(),p=roomsPayload(),heads=takeNativeAssetHeads(p);
 bundle.loaded.add('@files');bundle.loaded.add('Catz/Tabby.cat');bundle.loaded.add('Petz 5 Rez.dll#core');bundle.attach(p);for(const row of heads.values())bundle.attach(row);
 // a reference into a start file that did not arrive cannot be deferred: the payload is left as it was
 const broken=structuredClone(p);broken.breeds[0].modules[0].resources[0].encoded=ref('Toyz',0,10);
 assert.throws(()=>deferNativeAssetRows(broken,heads,plan),/cannot defer a reference into Toyz/);assert.deepEqual(broken.kitchen.modules[0].resources[0].encoded,ref('Area/Kitchen.env'));
 const pending=deferNativeAssetRows(p,heads,plan);
 const kitchenModules=pending.get('Area/Kitchen.env').map(item=>item.module);
 assert.equal(new Set(kitchenModules).size,1,'all deferred rows of the Kitchen share one module descriptor');
 assert.ok(Object.isFrozen(kitchenModules[0]));
 assert.notEqual(pending.get('Petz 5 Rez.dll#miniGames')[0].module,pending.get('Petz 5 Rez.dll#scarabCrunch')[0].module);
 assert.deepEqual([...pending.keys()].sort(),['Area/Kitchen.env','Petz 5 Rez.dll#miniGames','Petz 5 Rez.dll#scarabCrunch']);
 const rows=p.kitchen.modules[0].resources;
 assert.equal(rows[0].encoded,null);assert.ok(rows[1].encoded instanceof Uint8Array&&rows[1].encoded===heads.get('area/kitchen.env|SRF|KITCHEN').encoded);assert.ok(rows[2].encoded instanceof Uint8Array);assert.equal(rows[3].encoded,'AAAA');
 assert.deepEqual(p.files[0],{path:'C:/Petz/Resource/Area/Kitchen.env',size:900,encoded:null,head:Uint8Array.from('MZ'+'h'.repeat(62),c=>c.charCodeAt(0))});
 // a room file without its head copy cannot be deferred (a start reads its first bytes)
 const headless=roomsPayload(),some=takeNativeAssetHeads(headless);some.delete('area/kitchen.env|FILE|HEAD');bundle.attach(headless);
 assert.throws(()=>deferNativeAssetRows(headless,some,plan),/Kitchen\.env without its head/);assert.ok(p.files[1].encoded instanceof Uint8Array);
 assert.deepEqual(pending.get('Area/Kitchen.env').map(item=>[item.metadata.name,item.head,item.proven,item.module]),[['KITCHEN',false,true,{container:'Area/Kitchen.env',size:9,sha256:'k'}],['KITCHEN',true,true,{container:'Area/Kitchen.env',size:9,sha256:'k'}],['ICON_KITCHEN',true,true,{container:'Area/Kitchen.env',size:9,sha256:'k'}]]);
 assert.ok(p.miniGames.modules[0].resources[1].encoded instanceof Uint8Array); // the core segment is a start file
});

function roomsStore(options={}){
 const plan=createNativeAssetPlan({files,refers}),bundle=fakeBundle(options),p=roomsPayload(),heads=takeNativeAssetHeads(p),index=indexNativeAssetReferences(p);
 const start=[...plan.start,'Area/Family Room.env'];for(const name of start)bundle.loaded.add(name);bundle.attach(p);for(const row of heads.values())bundle.attach(row);
 const pending=deferNativeAssetRows(p,heads,plan),registered=[],status=[],clockEvents=[];
 const store=createNativeAssetStore({mode:'rooms',plan,index,heads,bundle,pending,present:start,clock:clockOf(),onStatus:event=>{status.push(event.state);options.onStatus?.(event);},cacheStorage:null,...(options.cryptoImpl?{cryptoImpl:options.cryptoImpl}:{}),...(options.disposeBundle?{disposeBundle:options.disposeBundle}:{})});
 const r=runtime(options.saved);
 store.bindRuntime({registry:'registry',observe(){assert.fail('rooms mode observes nothing');},register:(registry,entries)=>{assert.equal(registry,'registry');registered.push(entries);},filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name,freeze:()=>clockEvents.push('freeze'),thaw:()=>clockEvents.push('thaw')});
 return{store,bundle,registered,status,clockEvents,r,p,pending};
}

test('rooms: the saved room is loaded and registered before initialize; the Family Room is there from the start',async()=>{
 const {store,bundle,registered,clockEvents,r}=roomsStore({saved:'Kitchen'});
 assert.equal(store.resident('Area/Family Room.env'),true);assert.equal(store.resident('Area/Kitchen.env'),false);
 await store.beforeInitialize();
 assert.deepEqual(bundle.asked,[['Area/Kitchen.env']]);assert.equal(store.resident('Area/Kitchen.env'),true);
 assert.equal(registered.length,1);assert.deepEqual(registered[0].map(entry=>[entry.module.container,entry.resources.map(row=>[row.metadata.name,row.bytes.length,row.metadata.container])]),[['Area/Kitchen.env',[['KITCHEN',300,'Area/Kitchen.env']]]]); // head rows were registered at the start
 assert.deepEqual([...registered[0][0].resources[0].bytes],[...bundle.bytesOf(['Area/Kitchen.env',0,300,1])]);
 assert.deepEqual(clockEvents,[]); // the start is not a held world
 assert.equal(r.filesystem.hostServices.fopen('x','rb'),'file'); // the filesystem is not wrapped
 assert.equal(store.sceneGate({name:'Kitchen'},false),null);assert.equal(store.sceneGate({name:'Family Room'},false),null);assert.equal(store.sceneGate({name:'Desktop'},false),null);
});

test('rooms: the gate of a room that is not loaded is an intent; resolving it holds the tick clock, loads, registers, and the next gate is open',async()=>{
 const {store,bundle,registered,status,clockEvents}=roomsStore({saved:null});await store.beforeInitialize();assert.deepEqual(bundle.asked,[]);
 const intent=store.sceneGate({name:'Arabia'},false);
 assert.deepEqual(intent,{kind:'assets',room:'Arabia',files:['Area/Arabia.env','Petz 5 Rez.dll#scarabCrunch','Petz 5 Rez.dll#miniGames']});
 await assert.rejects(store.resolve({kind:'write'}),/its own intent/);
 assert.equal(await store.resolve(intent),true);
 assert.deepEqual(clockEvents,['freeze','thaw']);assert.deepEqual(status,['loading','ready']);
 assert.deepEqual(registered.flat().map(entry=>entry.resources.map(row=>row.metadata.name)).flat().sort(),['SCARAB','SCARBSMOKE']);
 assert.equal(store.sceneGate({name:'Arabia'},false),null);
 // the Wild West shares the mini-game segment: only its own files are still missing
 assert.deepEqual(store.sceneGate({name:'Wild West'},false).files,['Area/Wild West.env','Petz 5 Rez.dll#wildWest']);
 assert.deepEqual(store.sceneGate({name:'My Scene'},true).files,['Area/Editor.env']);
 const d=store.diagnostics();assert.equal(d.waits,1);assert.equal(d.mode,'rooms');assert.equal(d.violations.length,0);
});

test('rooms: a transfer that fails is tried again until it succeeds; the clock is held throughout and thawed once',async()=>{
 const {store,bundle,status,clockEvents}=roomsStore({saved:null,fail:2});await store.beforeInitialize();
 assert.equal(await store.resolve(store.sceneGate({name:'Kitchen'},false)),true);
 assert.deepEqual(bundle.asked,[['Area/Kitchen.env'],['Area/Kitchen.env'],['Area/Kitchen.env']]);
 assert.deepEqual(status,['loading','waiting','loading','waiting','loading','ready']);assert.deepEqual(clockEvents,['freeze','thaw']);
 assert.equal(store.resident('Area/Kitchen.env'),true);
});

test('rooms: closing the store ends a wait with an abort',async()=>{
 const {store}=roomsStore({saved:null,fail:1e9});await store.beforeInitialize();
 const waiting=store.resolve(store.sceneGate({name:'Kitchen'},false));store.dispose();
 await assert.rejects(waiting,error=>error?.name==='AbortError'||/closed|attempts/.test(String(error?.message)));
});

test('rooms: a loading status listener may close before any transport starts',async()=>{
 let store;const f=roomsStore({onStatus:event=>{if(event.state==='loading')store.dispose();}});store=f.store;
 await assert.rejects(store.resolve(store.sceneGate({name:'Kitchen'},false)),error=>error?.name==='AbortError');
 assert.deepEqual(f.bundle.asked,[]);assert.deepEqual(f.registered,[]);assert.deepEqual(f.status,['loading']);assert.deepEqual(f.clockEvents,['freeze','thaw']);
});

test('rooms: explicit bundle disposal runs once; injected shared bundles keep their owner',()=>{
 const reasons=[],owned=roomsStore({disposeBundle:reason=>reasons.push(reason)});owned.store.dispose();owned.store.dispose();
 assert.equal(reasons.length,1);assert.equal(reasons[0].name,'AbortError');
 const shared=roomsStore();let disposed=0;shared.bundle.dispose=()=>disposed++;shared.store.dispose();assert.equal(disposed,0);
});

test('rooms: closing during a successful room load prevents late registry installation',async()=>{
 const {store,bundle,registered,status,clockEvents}=roomsStore();let began,release;
 const started=new Promise(resolve=>{began=resolve;}),load=bundle.loadModules;
 bundle.loadModules=names=>{began();return new Promise(resolve=>{release=()=>resolve(load(names));});};
 const waiting=store.resolve(store.sceneGate({name:'Kitchen'},false)),failed=assert.rejects(waiting,error=>error?.name==='AbortError'&&/closed/.test(error.message));
 await started;store.dispose();release();await failed;
 assert.deepEqual(registered,[]);assert.equal(store.resident('Area/Kitchen.env'),false);assert.deepEqual(status,['loading']);assert.deepEqual(clockEvents,['freeze','thaw']);
});

test('rooms: closing during row verification prevents late registry installation',async()=>{
 let began,release;const started=new Promise(resolve=>{began=resolve;});
 const cryptoImpl={subtle:{digest(_algorithm,bytes){const hash=createHash('sha256').update(bytes).digest();began();return new Promise(resolve=>{release=()=>resolve(hash);});}}};
 const {store,bundle,pending,registered,status,clockEvents}=roomsStore({cryptoImpl});
 const item=pending.get('Area/Kitchen.env').find(row=>!row.head);item.proven=false;
 item.metadata=Object.freeze({...item.metadata,sha256:createHash('sha256').update(bundle.bytesOf(item.keeper.encoded.$nativeBytes)).digest('hex')});
 const waiting=store.resolve(store.sceneGate({name:'Kitchen'},false)),failed=assert.rejects(waiting,error=>error?.name==='AbortError'&&/closed/.test(error.message));
 await started;store.dispose();release();await failed;
 assert.deepEqual(registered,[]);assert.equal(store.resident('Area/Kitchen.env'),false);assert.deepEqual(status,['loading']);assert.deepEqual(clockEvents,['freeze','thaw']);
});

// ---- rooms, with the real loader over a small v2 bundle -----------------------------------------------------------
const KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes','kitchen'];
const digest=body=>createHash('sha256').update(body).digest('hex');
// forms: byte files that travel only as their JPEG XL form (browser-packet-form.js), the first 300 bytes (the BMP
// row) taken out as a package; a test's keeper "unpacks" a package by copying it.
const formOf=(body,length)=>{const u32=values=>Buffer.from(new Uint32Array(values).buffer);return Buffer.concat([Buffer.from([0x50,0x5a,0x4a,0x46,1,0,0,0]),u32([1,1]),u32([0,length,0]),u32([length]),body.subarray(length),body.subarray(0,length)]);};
function bundleFixture({withHeads=true,withFileHead=withHeads,forms=[],unproven=false,sharedReferences=false}={}){
 const bodies=new Map(),requests=[],pattern=(length,seed)=>Buffer.from(Array.from({length},(_,i)=>(i*seed+seed)%251));
 const family=pattern(600,3),kitchen=pattern(900,7),songs=pattern(100,11),surface=kitchen.subarray(300,400),heads=Buffer.from(surface);
 const byteFiles=Object.entries({'Area/Family Room.env':family,'Area/Kitchen.env':kitchen,'Songz':songs,...(withHeads?{'@heads':heads}:{})}).map(([name,body])=>{
  const sha256=digest(body);if(!forms.includes(name)){bodies.set('/bundle/'+sha256+'.bin',body);return{name,file:sha256+'.bin',sha256,size:body.length};}
  const form=formOf(body,300),jxl={file:digest(form)+'.bin',sha256:digest(form),size:form.length};bodies.set('/bundle/'+jxl.file,form);return{name,size:body.length,sha256,jxl};});
 const row=(type,name,file,body,offset,size)=>({type,name,language:'1033',offset,size,sha256:digest(body.subarray(offset,offset+size)),encoded:{$nativeBytes:[file,offset,size,...(unproven?[]:[1])]}});
 const packets={family:{version:1,scope:'family',modules:[{container:'Area/Family Room.env',size:600,sha256:digest(family),resources:[row('BMP','FAMILYROOM','Area/Family Room.env',family,0,200)]}]},
  kitchen:{version:1,scope:'kitchen',modules:[{container:'Area/Kitchen.env',size:900,sha256:digest(kitchen),resources:[row('BMP','KITCHEN','Area/Kitchen.env',kitchen,0,300),row('SRF','KITCHEN','Area/Kitchen.env',kitchen,300,100)]}]},
  files:[{path:'C:/Petz/Resource/Area/Family Room.env',encoded:{$nativeBytes:['Area/Family Room.env',0,600]}},{path:'C:/Petz/Resource/Area/Kitchen.env',encoded:{$nativeBytes:['Area/Kitchen.env',0,900]}},{path:'C:/Petz/Resource/Songz/a.wav',encoded:{$nativeBytes:['Songz',0,100]}},
   ...(withHeads?[{path:'C:/Petz/Resource/@heads/Area>Kitchen.env|SRF|KITCHEN',encoded:{$nativeBytes:['@heads',0,100]}},...(withFileHead?[{path:'C:/Petz/Resource/@heads/Area>Kitchen.env|FILE|HEAD',encoded:kitchen.subarray(0,64).toString('base64')}]:[])]:[])]};
 if(sharedReferences){
  const module=row('RAW','MODULE','Area/Kitchen.env',kitchen,0,kitchen.length);module.encoded.$nativeBytes.length=3; // shares the mounted file's unmarked range
  packets.kitchen.modules[0].resources.push(module,row('RAW','SURFACE','Area/Kitchen.env',kitchen,300,100),row('RAW','PICTURE','Area/Kitchen.env',kitchen,0,300));
  packets.ui={encoded:{$nativeBytes:['Songz',0,songs.length]}}; // already-loaded base bytes stay untouched
 }
 const refers={family:['Area/Family Room.env'],kitchen:['Area/Kitchen.env'],files:byteFiles.map(part=>part.name).sort()};
 const entries=KEYS.map(key=>{const body=Buffer.from(JSON.stringify(packets[key]??{key})),sha256=digest(body),file=sha256+'.json';bodies.set('/bundle/'+file,body);return{key,file,sha256,size:body.length,...(refers[key]?{refers:refers[key]}:{})};});
 const stringBody=Buffer.from('{}'),strings={file:digest(stringBody)+'.json',sha256:digest(stringBody),size:2};bodies.set('/bundle/'+strings.file,stringBody);
 const manifest={format:'petz-native-application-v2',strings,entries,bytes:{size:byteFiles.reduce((sum,part)=>sum+part.size,0),files:byteFiles}};
 const fetchImpl=async url=>{requests.push(url);if(url.endsWith('/manifest.json'))return{ok:true,status:200,json:async()=>manifest};const body=bodies.get(url.replace(/\?nostore$/,''));if(!body)return{ok:false,status:404};return{ok:true,status:200,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)};};
 const asked=name=>{const part=byteFiles.find(row=>row.name===name);return requests.filter(url=>url.replace(/\?nostore$/,'')==='/bundle/'+(part.jxl??part).file).length;};
 return{options:{manifestUrl:'/bundle/manifest.json',cryptoImpl:webcrypto,fetchImpl,cacheStorage:null},requests,asked,family,kitchen,songs,surface,byteFiles};
}
function cacheFixture({beforePut}={}){
 const rows=new Map(),marks=new Map();
 const cache={async keys(){return [...rows.keys()].map(url=>({url}));},async match(url){const bytes=rows.get(url);return bytes===undefined?undefined:new Response(bytes,{headers:marks.get(url)});},async put(url,response){if(beforePut)await beforePut(url);marks.set(url,[...response.headers]);rows.set(url,await response.arrayBuffer());},async delete(request){return rows.delete(typeof request==='string'?request:request.url);}};
 return{rows,storage:{async open(name){assert.equal(name,'petz-native-application-packets-v2');return cache;},async delete(){return true;}}};
}

function trackedCaller(){
 const controller=new AbortController(),listeners=new Set(),signal=controller.signal,add=signal.addEventListener.bind(signal),remove=signal.removeEventListener.bind(signal);
 signal.addEventListener=(type,listener,...rest)=>{if(type==='abort')listeners.add(listener);return add(type,listener,...rest);};
 signal.removeEventListener=(type,listener,...rest)=>{if(type==='abort')listeners.delete(listener);return remove(type,listener,...rest);};
 return{controller,signal,listeners};
}

test('factory-owned bundle transport aborts on store disposal without aborting its caller',async()=>{
 const f=bundleFixture(),cache=cacheFixture(),caller=trackedCaller(),fetch=f.options.fetchImpl,part=f.byteFiles.find(row=>row.name==='Area/Kitchen.env');let began,activeSignal,assets,background;
 const started=new Promise(resolve=>{began=resolve;});
 f.options.fetchImpl=(url,options)=>{if(url.replace(/\?nostore$/,'')==='/bundle/'+part.file){activeSignal=options.signal;began();return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));}return fetch(url,options);};
 try{
  ({assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options,cacheStorage:cache.storage,signal:caller.signal}));
  background=assets.startBackground({delay:0});await started;assets.dispose();
  assert.equal(activeSignal.aborted,true,'the factory owns the active transport');assert.equal(caller.signal.aborted,false);await background;
  assert.equal(caller.listeners.size,0);assert.equal(assets.snapshot().background,'stopped');assert.ok(![...cache.rows.keys()].some(url=>url.endsWith(part.file)));
 }finally{caller.controller.abort(Error('test cleanup'));assets?.dispose();await background;}
});

test('factory rejection aborts sibling bundle transfers and unlinks its caller',async()=>{
 const f=bundleFixture(),caller=trackedCaller(),fetch=f.options.fetchImpl,family=f.byteFiles.find(row=>row.name==='Area/Family Room.env'),song=f.byteFiles.find(row=>row.name==='Songz');let answer,beginFamily,beginSong,siblingSignal;
 const familyStarted=new Promise(resolve=>{beginFamily=resolve;}),songStarted=new Promise(resolve=>{beginSong=resolve;});
 f.options.fetchImpl=(url,options)=>{
  if(url==='/bundle/'+family.file){beginFamily();return new Promise(resolve=>{answer=resolve;});}
  if(url==='/bundle/'+song.file){siblingSignal=options.signal;beginSong();return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));}
  return fetch(url,options);
 };
 const pending=loadNativeApplicationAssets({delivery:'rooms',...f.options,signal:caller.signal}),failed=assert.rejects(pending,/resources \(422\)/);
 try{await Promise.all([familyStarted,songStarted]);answer({ok:false,status:422});await failed;assert.equal(siblingSignal.aborted,true);assert.equal(caller.signal.aborted,false);assert.equal(caller.listeners.size,0);}
 finally{caller.controller.abort(Error('test cleanup'));await failed;await new Promise(resolve=>setImmediate(resolve));}
});

test('factory caller cancellation keeps its reason and removes the forwarding listener',async()=>{
 for(const phase of ['before','request']){
  const f=bundleFixture(),caller=trackedCaller(),reason=Error('caller stopped bundle');let began,attemptSignal,calls=0;
  const started=new Promise(resolve=>{began=resolve;});f.options.fetchImpl=(_url,{signal})=>{calls++;attemptSignal=signal;began();return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));};
  if(phase==='before')caller.controller.abort(reason);
  const pending=loadNativeApplicationAssets({...f.options,signal:caller.signal}),failed=assert.rejects(pending,error=>error===reason);
  if(phase==='request'){await started;caller.controller.abort(reason);}await failed;
  assert.equal(calls,phase==='before'?0:1);assert.equal(caller.listeners.size,0);if(attemptSignal)assert.equal(attemptSignal.reason,reason);
 }
});

test('completed assetless and shadow factories remove caller listeners without aborting it',async()=>{
 for(const [delivery,withHeads]of [['all',true],['rooms',false],['shadow',true]]){
  const f=bundleFixture({withHeads}),caller=trackedCaller(),{assets}=await loadNativeApplicationAssets({delivery,...f.options,signal:caller.signal});
  assert.equal(caller.listeners.size,0);assert.equal(caller.signal.aborted,false);if(assets){assert.equal(assets.mode,'shadow');assets.dispose();assert.equal(caller.signal.aborted,false);}
 }
});

for(const version of ['v1','v2'])for(const cancel of [true,false])test(`metadata-only factory: ${version} ${cancel?'queued caller cancellation':'live control'}`,async()=>{
 const bodies=new Map(),expected={},caller=trackedCaller(),reason=Error('caller closed at metadata completion');let continued=false,serial=0;
 const timers=new Map(),clock={setTimeout(callback,ms){const id=++serial;timers.set(id,{callback,ms});return id;},clearTimeout:id=>timers.delete(id)};
 const publish=value=>{const body=Buffer.from(JSON.stringify(value)),sha256=digest(body),file=sha256+'.json';bodies.set('/bundle/'+file,body);return{file,sha256,size:body.length};};
 const entries=KEYS.map(key=>{const value=key==='files'?[{path:'C:/Petz/Resource/test.bin',encoded:'AQIDBA=='}]:{key};expected[key]=value;return{key,...publish(value)};});
 const manifest={format:'petz-native-application-'+version,strings:publish({}),entries};
 const fetchImpl=async url=>{if(url.endsWith('/manifest.json'))return{ok:true,json:async()=>manifest};const body=bodies.get(url);assert.ok(body,'only fixture metadata is requested');return{ok:true,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)};};
 const pending=loadNativeApplicationAssets({manifestUrl:'/bundle/manifest.json',fetchImpl,cryptoImpl:webcrypto,cacheStorage:null,clock,signal:caller.signal,onProgress:event=>{
  if(event.completed&&event.files.done===event.files.count)queueMicrotask(()=>{continued=true;if(cancel)caller.controller.abort(reason);});
 }});
 if(cancel)await assert.rejects(pending,error=>error===reason);
 else{const result=await pending;assert.equal(result.assets,null);assert.deepEqual(result.payload,expected);assert.equal(caller.signal.aborted,false);}
 assert.equal(continued,true);assert.equal(caller.listeners.size,0);assert.equal(timers.size,0);
});

for(const mode of ['shadow','no-head'])for(const cancel of [true,false])test(`full fallback factory: ${mode} ${cancel?'queued caller cancellation':'live control'}`,async()=>{
 const f=bundleFixture({withHeads:mode!=='no-head'}),caller=trackedCaller(),reason=Error('caller closed after byte admission'),timers=new Map();let continued=false,serial=0;
 const clock={setTimeout(callback,ms){const id=++serial;timers.set(id,{callback,ms});return id;},clearTimeout:id=>timers.delete(id)};
 const pending=loadNativeApplicationAssets({...f.options,delivery:mode==='shadow'?'shadow':'rooms',signal:caller.signal,clock,onProgress:event=>{
  // The first microtask precedes the loader pump; the second follows its successful byte admission.
  if(event.completed&&event.files.done===event.files.count)queueMicrotask(()=>queueMicrotask(()=>{continued=true;if(cancel)caller.controller.abort(reason);}));
 }});
 if(cancel)await assert.rejects(pending,error=>error===reason);
 else{
  const {payload,assets}=await pending;
  try{
   assert.equal(assets?.mode??null,mode==='shadow'?'shadow':null);assert.equal(caller.signal.aborted,false);
   assert.deepEqual(payload.files.find(row=>row.path.endsWith('/Area/Kitchen.env')).encoded,new Uint8Array(f.kitchen));
   assert.deepEqual(payload.kitchen.modules[0].resources[0].encoded,new Uint8Array(f.kitchen.subarray(0,300)));
   for(const part of f.byteFiles)assert.equal(f.asked(part.name),1,'each live fallback byte file transfers once');
  }finally{assets?.dispose();}
 }
 assert.equal(continued,true);assert.equal(caller.listeners.size,0);assert.equal(timers.size,0);
});

test('asset handoff aborts a pending load when a parallel startup owner fails',async()=>{
 const f=bundleFixture(),caller=trackedCaller(),reason=Error('storage startup failed');let began,signal,rejectSibling,release,reads=0,loading;
 const started=new Promise(resolve=>{began=resolve;}),sibling=new Promise((_resolve,reject)=>{rejectSibling=reject;});
 f.options.fetchImpl=(_url,options)=>{signal=options.signal;began();return new Promise(resolve=>{release=resolve;});};
 const pending=withNativeApplicationAssets({...f.options,signal:caller.signal},promise=>{loading=promise;return Promise.all([promise,sibling]);}),failed=assert.rejects(pending,error=>error===reason);
 try{
  await started;rejectSibling(reason);await failed;assert.equal(signal.aborted,true);assert.equal(signal.reason,reason);assert.equal(caller.signal.aborted,false);
  release({ok:true,json:async()=>{reads++;return{};}});await new Promise(resolve=>setImmediate(resolve));assert.equal(reads,0);assert.equal(caller.listeners.size,0);
 }finally{caller.controller.abort(Error('test cleanup'));release?.({ok:false,status:422});await Promise.allSettled([loading,pending]);}
});

for(const failure of ['sibling','constructor'])test(`asset handoff disposes a returned store after ${failure} failure`,async()=>{
 const f=bundleFixture(),caller=trackedCaller(),reason=Error(failure+' startup failed');let assets,constructed=0,rejectSibling;
 const sibling=new Promise((_resolve,reject)=>{rejectSibling=reject;});
 const pending=withNativeApplicationAssets({delivery:'rooms',...f.options,signal:caller.signal},async loading=>{
  const capture=loading.then(result=>{assets=result.assets;if(failure==='sibling')rejectSibling(reason);return result;});
  await Promise.all([capture,failure==='sibling'?sibling:Promise.resolve()]);constructed++;throw reason;
 });
 try{
  await assert.rejects(pending,error=>error===reason);assert.equal(constructed,failure==='constructor'?1:0);
  await assert.rejects(assets.resolve({kind:'assets',files:[]}),error=>error?.name==='AbortError');assert.equal(caller.signal.aborted,false);assert.equal(caller.listeners.size,0);
 }finally{assets?.dispose();caller.controller.abort(Error('test cleanup'));}
});

test('asset handoff observes synchronous constructor failure and cancels the loading promise',async()=>{
 const f=bundleFixture(),caller=trackedCaller(),reason=Error('synchronous constructor failure');let loading;
 const pending=withNativeApplicationAssets({...f.options,signal:caller.signal},promise=>{loading=promise;promise.catch(()=>{});throw reason;});
 try{await assert.rejects(pending,error=>error===reason);await assert.rejects(loading,error=>error===reason);assert.equal(caller.signal.aborted,false);assert.equal(caller.listeners.size,0);}
 finally{caller.controller.abort(Error('test cleanup'));await Promise.allSettled([loading,pending]);}
});

test('asset handoff waits for loading even if the constructor returns immediately',async()=>{
 const f=bundleFixture(),caller=trackedCaller(),fetch=f.options.fetchImpl,result={created:true};let began,release,loading,completed=false;
 const started=new Promise(resolve=>{began=resolve;});
 f.options.fetchImpl=(url,options)=>{if(url.endsWith('manifest.json')){began();return new Promise(resolve=>{release=()=>resolve(fetch(url,options));});}return fetch(url,options);};
 const pending=withNativeApplicationAssets({...f.options,signal:caller.signal},promise=>{loading=promise;return result;}).then(value=>{completed=true;return value;});
 try{await started;await new Promise(resolve=>setImmediate(resolve));assert.equal(completed,false);release();assert.equal(await pending,result);assert.equal(caller.listeners.size,0);}
 finally{caller.controller.abort(Error('test cleanup'));release?.();await Promise.allSettled([loading,pending]);}
});

test('successful asset handoff preserves future room loads and caller cancellation',async()=>{
 for(const cancel of [false,true]){
  const f=bundleFixture(),caller=trackedCaller(),application=await withNativeApplicationAssets({delivery:'rooms',...f.options,signal:caller.signal},async loading=>({assets:(await loading).assets})),{assets}=application;
  const r=runtime(null),registered=[];assets.bindRuntime({registry:'registry',register:(_registry,entries)=>registered.push(...entries),filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
  try{
   assert.equal(caller.listeners.size,1);const intent=assets.sceneGate({name:'Kitchen'},false);
   if(cancel){const reason=new DOMException('caller cancelled owner','AbortError');caller.controller.abort(reason);await assert.rejects(assets.resolve(intent),error=>error===reason);assert.deepEqual(registered,[]);}
   else{assert.equal(await assets.resolve(intent),true);assert.equal(registered.length,1);assert.equal(f.asked('Area/Kitchen.env'),1);}
  }finally{assets.dispose();assert.equal(caller.listeners.size,0);}
 }
});

for(const kind of ['Error','AbortError'])for(const phase of ['load','backoff','checksum','background'])test(`returned asset owner stops ${phase} on caller ${kind} without retry or late installation`,async()=>{
 const f=bundleFixture({unproven:phase==='checksum'}),caller=trackedCaller(),reason=kind==='Error'?Error('caller ended assets'):new DOMException('caller ended assets','AbortError'),fetch=f.options.fetchImpl,cache=phase==='background'?cacheFixture():null;
 let serial=0,began,release,attempts=0,outcome;const tasks=new Map(),clock={performance:{now:()=>0},setTimeout(callback,ms){const id=++serial;tasks.set(id,{callback,ms});return id;},clearTimeout:id=>tasks.delete(id)};
 const started=new Promise(resolve=>{began=resolve;}),file='/bundle/'+f.byteFiles.find(part=>part.name==='Area/Kitchen.env').file,status=[],registered=[],clockEvents=[];
 f.options.fetchImpl=(url,options)=>{
  if(url.replace(/\?nostore$/,'')===file){
   attempts++;if(phase==='backoff')return Promise.resolve({ok:false,status:400});
   if(phase==='load'||phase==='background'){began();return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));}
  }
  return fetch(url,options);
 };
 if(phase==='checksum')f.options.cryptoImpl={subtle:{digest(algorithm,bytes){if(bytes.byteLength!==300)return webcrypto.subtle.digest(algorithm,bytes);const hash=createHash('sha256').update(bytes).digest();began();return new Promise(resolve=>{release=()=>resolve(hash);});}}};
 const {assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options,clock,signal:caller.signal,cacheStorage:cache?.storage??null,onStatus:event=>status.push(event.state)}),r=runtime(null);
 assets.bindRuntime({registry:'registry',register:(_registry,entries)=>registered.push(...entries),filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name,freeze:()=>clockEvents.push('freeze'),thaw:()=>clockEvents.push('thaw')});
 const pending=phase==='background'?assets.startBackground({delay:0}):assets.resolve(assets.sceneGate({name:'Kitchen'},false)),checked=pending.then(value=>{outcome={value};},error=>{outcome={error};});
 try{
  if(phase==='backoff'){await new Promise(resolve=>setImmediate(resolve));assert.ok(status.includes('waiting'),'the non-retryable HTTP400 must reach the store backoff');}else await started;
  caller.controller.abort(reason);release?.();await new Promise(resolve=>setImmediate(resolve));
  if(phase==='background'){assert.deepEqual(outcome,{value:undefined});assert.equal(assets.snapshot().background,'stopped');}
  else{assert.equal(outcome?.error,reason,'cancellation must reject with its exact reason instead of waiting to retry');assert.deepEqual(clockEvents,['freeze','thaw']);}
  assert.equal(attempts,1);assert.equal(tasks.size,0);assert.equal(caller.listeners.size,0);assert.deepEqual(registered,[]);assert.equal(assets.resident('Area/Kitchen.env'),false);assert.ok(!status.includes('ready'));
  await assert.rejects(assets.resolve({kind:'assets',files:[]}),error=>error===reason);
 }finally{assets.dispose();caller.controller.abort(Error('test cleanup'));release?.();await checked;}
});

async function deferredReferenceFixture(){
 const f=bundleFixture({sharedReferences:true}),bundle=await openNativeApplicationBundle(f.options),payload=bundle.payload({partial:true}),heads=takeNativeAssetHeads(payload),plan=createNativeAssetPlan(bundle);
 await bundle.loadModules([...plan.start,'Area/Family Room.env']);bundle.attach(payload);for(const row of heads.values())bundle.attach(row);
 return{...f,bundle,payload,heads,plan};
}

for(const [kind,name]of [['file','MODULE'],['head','SURFACE']])test(`deferred reference retirement removes the replaced ${kind} holder from real loader counts`,async()=>{
 const f=await deferredReferenceFixture(),{bundle,payload,heads,plan}=f,ui=payload.ui.encoded,head=payload.kitchen.modules[0].resources.find(row=>row.type==='SRF'),headCopy=heads.get('area/kitchen.env|SRF|KITCHEN').encoded;
 const pending=deferNativeAssetRows(payload,heads,plan,bundle.discard);
 assert.equal(head.encoded,headCopy);assert.equal(payload.ui.encoded,ui);assert.deepEqual(ui,new Uint8Array(f.songs));
 const mounted=payload.files.find(row=>row.path.endsWith('/Kitchen.env'));assert.equal(mounted.encoded,null);assert.deepEqual(mounted.head,new Uint8Array(f.kitchen.subarray(0,64)));
 await bundle.loadModules(['Area/Kitchen.env']);const holder=pending.get('Area/Kitchen.env').find(item=>item.metadata.name===name).keeper;bundle.attach(holder);const bytes=holder.encoded;
 assert.deepEqual(bytes,new Uint8Array(kind==='file'?f.kitchen:f.surface));
 assert.equal(takeNativeApplicationBytes(holder,'encoded'),bytes,'the intentionally removed reference must not prevent its sole surviving owner from taking the array');
 assert.equal(holder.encoded,null);assert.equal(head.encoded,headCopy);assert.equal(payload.ui.encoded,ui);assert.equal(mounted.encoded,null);
});

test('deferred reference retirement preserves multiple live aliases and never retires a reference twice',async()=>{
 const {bundle,payload,heads,plan}=await deferredReferenceFixture();let discarded=0;
 const discard=holder=>{discarded++;return bundle.discard(holder);},pending=deferNativeAssetRows(payload,heads,plan,discard);assert.equal(discarded,2);
 assert.equal(deferNativeAssetRows(payload,heads,plan,discard).size,0);assert.equal(discarded,2);
 await bundle.loadModules(['Area/Kitchen.env']);const rows=pending.get('Area/Kitchen.env'),first=rows.find(item=>item.metadata.type==='BMP').keeper,second=rows.find(item=>item.metadata.name==='PICTURE').keeper;
 bundle.attach(first);bundle.attach(second);assert.equal(first.encoded,second.encoded);assert.equal(takeNativeApplicationBytes(first,'encoded'),null);assert.equal(takeNativeApplicationBytes(second,'encoded'),null);assert.equal(first.encoded.length,300);
});

test('deferred reference retirement waits for full validation and preserves full-load fallback',async()=>{
 const f=await deferredReferenceFixture(),{bundle,payload,heads,plan}=f,ordered={kitchen:payload.kitchen,...payload},incomplete=new Map(heads),file=payload.files.find(row=>row.path.endsWith('/Kitchen.env')),head=payload.kitchen.modules[0].resources.find(row=>row.type==='SRF'),fileReference=file.encoded,headReference=head.encoded;
 incomplete.delete('area/kitchen.env|FILE|HEAD');let discarded=0;
 assert.throws(()=>deferNativeAssetRows(ordered,incomplete,plan,holder=>{discarded++;return bundle.discard(holder);}),/without its head/);
 assert.equal(discarded,0,'even the earlier valid head replacement is only staged');assert.equal(file.encoded,fileReference);assert.equal(head.encoded,headReference);
 await bundle.loadModules();bundle.attach(payload);assert.deepEqual(file.encoded,new Uint8Array(f.kitchen));assert.deepEqual(head.encoded,new Uint8Array(f.surface));assert.deepEqual(payload.ui.encoded,new Uint8Array(f.songs));
});

test('deferred reference retirement reaches factory-loaded room consumers with exact bytes',async()=>{
 const f=bundleFixture({sharedReferences:true}),{payload,assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options}),head=payload.kitchen.modules[0].resources.find(row=>row.type==='SRF').encoded,ui=payload.ui.encoded,registered=[],r=runtime(null);
 assets.bindRuntime({registry:'registry',register:(_registry,entries)=>registered.push(...entries),filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 try{
  await assets.resolve(assets.sceneGate({name:'Kitchen'},false));const rows=registered.flatMap(entry=>entry.resources);
  for(const [name,expected]of [['MODULE',f.kitchen],['SURFACE',f.surface]]){const bytes=rows.find(row=>row.metadata.name===name).bytes;assert.deepEqual(bytes,new Uint8Array(expected));assert.equal(takeNativeApplicationBytes({encoded:bytes},'encoded'),bytes);}
  const picture=rows.find(row=>row.metadata.name==='PICTURE').bytes;assert.equal(picture,rows.find(row=>row.metadata.type==='BMP').bytes);assert.equal(takeNativeApplicationBytes({encoded:picture},'encoded'),null);
  assert.equal(payload.kitchen.modules[0].resources.find(row=>row.type==='SRF').encoded,head);assert.deepEqual(head,new Uint8Array(f.surface));assert.equal(payload.ui.encoded,ui);assert.deepEqual(ui,new Uint8Array(f.songs));
  assert.equal(payload.files.find(row=>row.path.endsWith('/Kitchen.env')).encoded,null);assert.equal(f.asked('Area/Kitchen.env'),1);
 }finally{assets.dispose();}
});

test('all: every file is loaded; the head copies are not handed on as files',async()=>{
 const f=bundleFixture(),{payload,assets}=await loadNativeApplicationAssets({delivery:'all',...f.options});
 assert.equal(assets,null);assert.deepEqual(payload.files.map(row=>row.path),['C:/Petz/Resource/Area/Family Room.env','C:/Petz/Resource/Area/Kitchen.env','C:/Petz/Resource/Songz/a.wav']);
 assert.deepEqual(payload.kitchen.modules[0].resources[0].encoded,new Uint8Array(f.kitchen.subarray(0,300)));assert.equal(f.asked('Area/Kitchen.env'),1);
});

test('shadow: the load of all, and a store that knows the head rows from the bundle',async()=>{
 const f=bundleFixture(),{payload,assets}=await loadNativeApplicationAssets({delivery:'shadow',...f.options});
 assert.equal(assets.mode,'shadow');assert.equal(f.asked('Area/Kitchen.env'),1);assert.deepEqual(payload.files.map(row=>row.path).length,3);assert.ok(payload.files.every(row=>row.encoded instanceof Uint8Array));
 const r=runtime(null);r.bind(assets);assets.beforeInitialize();
 r.observers[0](row('Area/Kitchen.env','SRF','KITCHEN'));assert.equal(assets.diagnostics().violations.length,0);
 r.observers[0](row('Area/Kitchen.env','BMP','KITCHEN'));assert.equal(assets.diagnostics().violations.length,1);
});

test('rooms: the start leaves the other rooms out; their rows are deferred with head copies and arrive at the gate',async()=>{
 const f=bundleFixture(),progress=[],{payload,assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options,onProgress:event=>progress.push(event)});
 assert.equal(assets.mode,'rooms');assert.equal(f.asked('Area/Kitchen.env'),0);assert.equal(f.asked('Area/Family Room.env'),1);assert.equal(f.asked('@heads'),1);assert.equal(f.asked('Songz'),1);
 assert.deepEqual(payload.files,[{path:'C:/Petz/Resource/Area/Family Room.env',encoded:new Uint8Array(f.family)},{path:'C:/Petz/Resource/Area/Kitchen.env',size:900,encoded:null,head:new Uint8Array(f.kitchen.subarray(0,64))},{path:'C:/Petz/Resource/Songz/a.wav',encoded:new Uint8Array(f.songs)}]);
 const rows=payload.kitchen.modules[0].resources;assert.equal(rows[0].encoded,null);assert.deepEqual(rows[1].encoded,new Uint8Array(f.surface));
 assert.deepEqual(payload.family.modules[0].resources[0].encoded,new Uint8Array(f.family.subarray(0,200)));
 const last=progress.filter(event=>event.bytes).at(-1);assert.equal(last.bytes.loaded,last.bytes.total,'the start\'s progress ends full without the room left out');
 const registered=[],r=runtime(null);
 assets.bindRuntime({registry:'registry',register:(registry,entries)=>registered.push(...entries),filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 await assets.beforeInitialize();assert.equal(f.asked('Area/Kitchen.env'),0);
 const intent=assets.sceneGate({name:'Kitchen'},false);assert.deepEqual(intent.files,['Area/Kitchen.env']);
 assert.equal(await assets.resolve(intent),true);assert.equal(f.asked('Area/Kitchen.env'),1);
 assert.deepEqual(registered.map(entry=>[entry.module,entry.resources.map(item=>[item.metadata.type,item.metadata.name,item.metadata.offset,[...item.bytes]])]),[[{container:'Area/Kitchen.env',size:900,sha256:digest(f.kitchen)},[['BMP','KITCHEN',0,[...f.kitchen.subarray(0,300)]]]]]);
 assert.equal(assets.sceneGate({name:'Kitchen'},false),null);
});

test('rooms: a bundle without head copies is loaded whole, as all',async()=>{
 const f=bundleFixture({withHeads:false}),{payload,assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options});
 assert.equal(assets,null);assert.equal(f.asked('Area/Kitchen.env'),1);assert.ok(payload.kitchen.modules[0].resources[0].encoded instanceof Uint8Array);assert.equal(payload.files.length,3);
});

// A room's mounted file whose head copy is missing cannot be deferred: the start loads every file, as all, and the
// failed plan is an error the game recovered from (the page's calm report window), named by where it was caught.
test('rooms: a plan that cannot defer a room loads every file instead and reports the error the game recovered from',async()=>{
 const f=bundleFixture({withFileHead:false}),reported=[],{payload,assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options,onRecoveredError:(error,where)=>reported.push([error,where])});
 assert.equal(assets,null);assert.equal(f.asked('Area/Kitchen.env'),1);assert.deepEqual(payload.kitchen.modules[0].resources[0].encoded,new Uint8Array(f.kitchen.subarray(0,300)));
 assert.equal(reported.length,1);assert.match(reported[0][0].message,/cannot defer the file .*Kitchen\.env without its head/);assert.equal(reported[0][1],'asset deferral plan');
});

test('room delivery excludes only deferred forms from startup file and byte counts',async()=>{
 const modes={};
 for(const delivery of ['all','rooms']){
  const f=bundleFixture({forms:['Area/Family Room.env','Area/Kitchen.env']});
  let progress;
  const {assets}=await loadNativeApplicationAssets({...f.options,delivery,
   pictureKeeper:{slots:1,unpack:async packed=>Uint8Array.from(packed)},
   onProgress:event=>{if(event.bytes)progress=event;}});
  try{
   assert.equal(f.asked('Area/Family Room.env'),1);
   assert.equal(f.asked('Area/Kitchen.env'),delivery==='all'?1:0);
   assert.equal(progress.files.done,progress.files.count);
   assert.equal(progress.bytes.loaded,progress.bytes.total);
   modes[delivery]=progress;
  }finally{assets.dispose();}
 }
 assert.equal(modes.all.files.count-modes.rooms.files.count,1);
 assert.equal(modes.all.bytes.total-modes.rooms.bytes.total,900);
});

test('all, with JPEG XL forms: every file travels at the start; a room\'s form is rebuilt only at its gate, from memory without a cache',async()=>{
 const f=bundleFixture({forms:['Area/Family Room.env','Area/Kitchen.env']}),unpacked=[],keeper={slots:1,unpack:async packed=>{unpacked.push(packed.length);return Uint8Array.from(packed);}};
 const progress=[],{payload,assets}=await loadNativeApplicationAssets({delivery:'all',...f.options,pictureKeeper:keeper,onProgress:event=>progress.push(event)});
 assert.equal(assets.mode,'all');assert.equal(f.asked('Area/Kitchen.env'),1);assert.equal(f.asked('Area/Family Room.env'),1);assert.deepEqual(unpacked,[300],'only the Family Room was rebuilt');
 assert.deepEqual(payload.family.modules[0].resources[0].encoded,new Uint8Array(f.family.subarray(0,200)));assert.equal(payload.kitchen.modules[0].resources[0].encoded,null);
 const last=progress.filter(event=>event.bytes).at(-1),rooms=[];assert.equal(last.bytes.loaded,last.bytes.total);
 await loadNativeApplicationAssets({delivery:'rooms',...bundleFixture({forms:['Area/Family Room.env','Area/Kitchen.env']}).options,pictureKeeper:{slots:1,unpack:async packed=>Uint8Array.from(packed)},onProgress:event=>rooms.push(event)});
 assert.equal(last.bytes.total-rooms.filter(event=>event.bytes).at(-1).bytes.total,900,'the Kitchen counts at the start of all');
 const registered=[],r=runtime(null);
 assets.bindRuntime({registry:'registry',register:(registry,entries)=>registered.push(...entries),filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 await assets.beforeInitialize();const intent=assets.sceneGate({name:'Kitchen'},false);assert.deepEqual(intent.files,['Area/Kitchen.env']);
 f.requests.length=0;assert.equal(await assets.resolve(intent),true);assert.deepEqual(f.requests,[],'nothing travels at the gate');assert.deepEqual(unpacked,[300,300]);
 assert.deepEqual(registered[0].resources.map(item=>[item.metadata.name,[...item.bytes]]),[['KITCHEN',[...f.kitchen.subarray(0,300)]]]);
 assert.equal(assets.snapshot().background,'idle');assert.equal(assets.diagnostics().waits,1);
});

test('all, with JPEG XL forms: a form that does not rebuild its file fails the gate at once; the store does not wait for a connection',async()=>{
 const f=bundleFixture({forms:['Area/Kitchen.env']}),status=[];let failing=false;
 const keeper={slots:1,unpack:async packed=>{if(failing)throw Error('The JPEG XL decoder is not loaded.');return Uint8Array.from(packed);}};
 const {assets}=await loadNativeApplicationAssets({delivery:'all',...f.options,pictureKeeper:keeper,onStatus:event=>status.push(event.state)});
 const r=runtime(null);assets.bindRuntime({registry:'registry',register(){},filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 await assets.beforeInitialize();failing=true;const error=console.error,said=[];console.error=(...a)=>said.push(a.map(String).join(' '));
 try{await assert.rejects(assets.resolve(assets.sceneGate({name:'Kitchen'},false)),failure=>failure.jxl===true&&/Area\/Kitchen\.env.*the picture decoder did not load/.test(failure.message));}
 finally{console.error=error;}
 assert.ok(status.length&&status.every(state=>state==='loading'),String(status));assert.equal(said.length,1);assert.match(said[0],/Area\/Kitchen\.env/);
});

test('rooms: the background fetch puts a room\'s file in the loader\'s cache, verified, and a later load reads it from there',async()=>{
 const f=bundleFixture(),c=cacheFixture(),{assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options,cacheStorage:c.storage});
 const r=runtime(null);assets.bindRuntime({registry:'registry',register(){},filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 assert.equal(f.asked('Area/Kitchen.env'),0);
 await assets.startBackground({delay:0});assert.equal(assets.diagnostics().background,'complete');assert.equal(f.asked('Area/Kitchen.env'),1);
 const url=[...c.rows.keys()].find(key=>key.endsWith(f.byteFiles.find(part=>part.name==='Area/Kitchen.env').file));assert.ok(url,'the room file is in the cache');
 assert.equal(await assets.resolve(assets.sceneGate({name:'Kitchen'},false)),true);assert.equal(f.asked('Area/Kitchen.env'),1,'the gate read the cached file');
});

for(const format of ['raw','JPEG XL'])for(const concurrent of [false,true])
 test(`rooms: quota during ${format} background prefetch with a ${concurrent?'concurrent':'later'} foreground gate`,async()=>{
  const name='Area/Kitchen.env',f=bundleFixture({forms:format==='JPEG XL'?[name]:[]});
  const part=f.byteFiles.find(row=>row.name===name),file=(part.jxl??part).file;
  let notifyWrite,releaseWrite;
  const writing=new Promise(resolve=>{notifyWrite=resolve;}),release=new Promise(resolve=>{releaseWrite=resolve;});
  const cache=cacheFixture({async beforePut(url){
   if(!url.endsWith(file))return;
   notifyWrite();await release;throw new DOMException('storage is full','QuotaExceededError');
  }});
  const {assets}=await loadNativeApplicationAssets({delivery:'rooms',...f.options,cacheStorage:cache.storage,
   pictureKeeper:{slots:1,unpack:async packed=>Uint8Array.from(packed)}});
  const r=runtime(null),registered=[];
  assets.bindRuntime({registry:'registry',register:(_registry,entries)=>registered.push(...entries),filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
  const visit=()=>assets.resolve(assets.sceneGate({name:'Kitchen'},false));
  try{
   const queue=assets.startBackground({delay:0});
   await writing;
   assert.deepEqual(f.requests.filter(url=>url.includes(file)),['/bundle/'+file+'?nostore']);
   const foreground=concurrent?visit():null;
   releaseWrite();await queue;
   if(!concurrent){
    const state=assets.snapshot();
    assert.deepEqual([state.background,state.complete,state.downloading],['unavailable',false,false]);
    await assets.downloadAll();
    assert.equal(f.asked(name),1,'a known-full packet cache does not trigger another background request');
   }
   assert.equal(await (foreground??visit()),true);
   assert.ok(!assets.diagnostics().onDevice.includes(name));
   assert.ok(![...cache.rows.keys()].some(url=>url.endsWith(file)));
   assert.ok(assets.diagnostics().ledger.includes(name));
   assert.deepEqual(registered[0].resources[0].bytes,new Uint8Array(f.kitchen.subarray(0,300)));
   assert.equal(f.asked(name),concurrent?1:2,'an active cut shares the transfer; a later gate must fetch again');
   await assets.downloadAll();
   assert.equal(assets.snapshot().background,'complete','all rooms are now available in the running session');
  }finally{releaseWrite();assets.dispose();}
 });

test('shadow: the runtime filesystem\'s guard reports opens and reads past a room file\'s head; a head read is silent',()=>{
 const s=store(),r=runtime(null);let installed=null;r.filesystem.guardAssetFiles=guard=>{installed=guard;};r.bind(s);s.beforeInitialize();
 assert.equal(r.filesystem.hostServices.fopen('C:\\Petz\\Resource\\Area\\Kitchen.env','rb'),'file');assert.equal(s.diagnostics().violations.length,0,'the filesystem reports; its fopen is not wrapped');
 const key='c:\\petz\\resource\\area\\kitchen.env';
 assert.equal(installed.head(key),64);assert.equal(installed.head('c:\\petz\\resource\\catz\\tabby.cat'),null);assert.equal(installed.head('c:\\petz\\adopted petz\\a.pet'),null);
 assert.equal(installed.head('c:\\petz\\resource\\area\\family room.env'),null,'an admitted room is not guarded');
 installed.beyond(key,'ifstream');installed.beyond(key,'fileBytes');
 assert.deepEqual(s.diagnostics().violations.map(v=>[v.file,v.path,v.service]),[['Area/Kitchen.env',key,'ifstream'],['Area/Kitchen.env',key,'fileBytes']]);
 s.sceneGate({name:'Kitchen'},false);assert.equal(installed.head(key),null);
});

// ---- rooms: gate status, the background queue, what is on the device ---------------------------------------------------
function queueStore({bundle=fakeBundle(),cached=[],forms=[],cacheFails=false,events,clock=clockOf()}={}){
 const plan=createNativeAssetPlan({files,refers}),p=roomsPayload(),heads=takeNativeAssetHeads(p),index=indexNativeAssetReferences(p);
 const start=[...plan.start,'Area/Family Room.env'];for(const name of start)bundle.loaded.add(name);bundle.attach(p);for(const row of heads.values())bundle.attach(row);
 const pending=deferNativeAssetRows(p,heads,plan),status=[],prefetched=[];
 bundle.prefetch??=async names=>{prefetched.push(...names);};
 const marks=new Map(cached.map(name=>['http://localhost/api/native-application/'+bundle.files.find(part=>part.name===name).file,'f'.repeat(64)]));
 for(const name of forms){const form=bundle.files.find(part=>part.name===name).jxl;marks.set('http://localhost/api/native-application/'+form.file,form.sha256);} //kept as its JPEG XL form
 const cacheStorage={async open(){if(cacheFails)throw Error('no cache');return{async match(url){return marks.has(url)?new Response('',{headers:{'X-Petz-Verified-Sha256':marks.get(url)}}):undefined;}};}};
 const store=createNativeAssetStore({mode:'rooms',plan,index,heads,bundle,pending,present:start,clock,cacheStorage,...(events?{events}:{}),onStatus:event=>status.push(event)});
 const r=runtime(null);store.bindRuntime({registry:'registry',observe(){},register(){},filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 return{store,bundle,status,prefetched,cacheStorage,plan};
}
const gone=()=>Object.assign(Error('Cannot load native application resources (404).'),{status:404,retryable:false});
const settle=()=>new Promise(resolve=>setTimeout(resolve,5));

test('rooms: a gate reports its percent while the files travel, and that the game was updated when the server no longer has one',async()=>{
 const bundle=fakeBundle();let failures=1;
 bundle.loadModules=async(names,{onProgress})=>{
  if(failures-->0)throw gone();
  for(const loaded of [0,3,250,251,252,259,1000])onProgress({stage:'download',bytes:{loaded,total:1000}});
  onProgress({stage:'verify',completed:true,bytes:{loaded:1000,total:1000}});
  for(const name of names)bundle.loaded.add(name);
 };
 const {store,status}=queueStore({bundle});
 assert.equal(await store.resolve(store.sceneGate({name:'Kitchen'},false)),true);
 assert.deepEqual(status.map(event=>[event.state,event.room,event.percent]),[['loading','Kitchen',0],['updated','Kitchen',undefined],['loading','Kitchen',0],['loading','Kitchen',25],['loading','Kitchen',100],['ready','Kitchen',undefined]]);
});

test('rooms: a room file kept as its JPEG XL form is on the device and counts by its form',async()=>{
 const bundle=fakeBundle(),arabia=bundle.files.find(part=>part.name==='Area/Arabia.env');arabia.jxl={file:'Area_Arabia_env.jxl.bin',size:400,sha256:'e'.repeat(64)};delete arabia.file;
 const {store,prefetched}=queueStore({bundle,forms:['Area/Arabia.env']});
 await store.startBackground({delay:0});
 assert.ok(store.diagnostics().onDevice.includes('Area/Arabia.env'));assert.ok(!prefetched.includes('Area/Arabia.env'),'not fetched again');
 assert.deepEqual(store.snapshot(),{loaded:11400,total:11400,complete:true,background:'complete',enabled:true,forced:false,downloading:false});
});

test('rooms: the background queue fetches the other rooms into the cache, the room asked for first, and not what an earlier visit left there',async()=>{
 const {store,prefetched,bundle}=queueStore({cached:['Area/Arabia.env']});
 assert.deepEqual(store.snapshot(),{loaded:5000,total:12000,complete:false,background:'idle',enabled:true,forced:false,downloading:false});
 store.sceneRequested({name:'Wild West'},false);
 let told=0;const stop=store.subscribe(()=>told++);
 await store.startBackground({delay:0});
 assert.deepEqual(prefetched,['Area/Wild West.env','Petz 5 Rez.dll#wildWest','Petz 5 Rez.dll#miniGames','Area/Kitchen.env','Petz 5 Rez.dll#scarabCrunch','Area/Editor.env']);
 assert.deepEqual(store.snapshot(),{loaded:12000,total:12000,complete:true,background:'complete',enabled:true,forced:false,downloading:false});
 assert.ok(told>=6);stop();assert.deepEqual(store.diagnostics().onDevice.length,7);assert.equal(bundle.present('Area/Kitchen.env'),false,'nothing was loaded into memory');
 // a gate still loads and registers; the room then counts as loaded
 assert.equal(await store.resolve(store.sceneGate({name:'Kitchen'},false)),true);assert.equal(store.resident('Area/Kitchen.env'),true);
});

test('rooms: the background queue reuses ordinary room order and honors a new request during transfer',async()=>{
 const {store,bundle,plan}=queueStore({cached:['Area/Arabia.env']});
 let traversals=0;
 plan.rooms.values=function(){traversals++;return Map.prototype.values.call(this);};
 const order=[];
 bundle.prefetch=async ([file])=>{
  order.push(file);
  if(order.length===1)store.sceneRequested({name:'Wild West'},false);
  if(file==='Petz 5 Rez.dll#wildWest')throw gone();
 };
 await store.startBackground({delay:0});
 await store.downloadAll();
 assert.deepEqual(order,['Area/Kitchen.env','Area/Wild West.env','Petz 5 Rez.dll#wildWest','Petz 5 Rez.dll#miniGames','Petz 5 Rez.dll#scarabCrunch','Area/Editor.env']);
 assert.equal(store.snapshot().background,'updated');
 assert.equal(traversals,0);
});

test('rooms: the background queue visits the ordinary download order once across retries and pauses',async()=>{
 const {store,bundle,plan}=queueStore({cached:['Area/Arabia.env']});
 const ordinary=[...plan.deferred],attempts=[],visits=[];
 const visit=function*(){
  for(const file of ordinary){visits.push(file);yield file;}
 };
 plan.deferred[Symbol.iterator]=visit;
 plan.deferred.values=visit;
 bundle.prefetch=async ([file])=>{
  attempts.push(file);
  if(attempts.length===1)throw Error('offline');
  if(attempts.length===2)store.setBackground(false);
 };
 try{
  await store.startBackground({delay:0});
  assert.deepEqual(attempts,['Area/Kitchen.env','Area/Kitchen.env']);
  store.sceneRequested({name:'Wild West'},false);
  await store.downloadAll();
  assert.deepEqual(attempts.slice(2),['Area/Wild West.env','Petz 5 Rez.dll#wildWest','Petz 5 Rez.dll#miniGames','Petz 5 Rez.dll#scarabCrunch','Area/Editor.env']);
  assert.equal(store.snapshot().complete,true);
  assert.deepEqual(visits,ordinary);
 }finally{store.dispose();}
});

test('rooms: returning to a resident room clears the previous room download priority',async()=>{
 const {store,bundle}=queueStore();
 const order=[];
 bundle.prefetch=async ([file])=>{
  order.push(file);
  if(order.length===1)store.sceneRequested({name:'Family Room'},false);
 };
 try{
  store.sceneRequested({name:'Wild West'},false);
  await store.startBackground({delay:0});
  assert.deepEqual(order,[
   'Area/Wild West.env','Area/Kitchen.env','Area/Arabia.env','Petz 5 Rez.dll#scarabCrunch',
   'Petz 5 Rez.dll#miniGames','Petz 5 Rez.dll#wildWest','Area/Editor.env',
  ]);
  assert.equal(store.snapshot().complete,true);
 }finally{store.dispose();}
});

test('rooms: the queue starts no transfer while a gate waits, tries a failed one again, and leaves out a file the server no longer has',async()=>{
 const bundle=fakeBundle();let release,attempts=0;const order=[];
 bundle.loadModules=names=>new Promise(resolve=>{order.push('gate');release=()=>{for(const name of names)bundle.loaded.add(name);resolve();};});
 bundle.prefetch=async names=>{order.push(names[0]);if(names[0]==='Area/Arabia.env')throw gone();if(names[0]==='Area/Editor.env'&&attempts++===0)throw Error('offline');};
 const {store}=queueStore({bundle});
 const gate=store.resolve(store.sceneGate({name:'Kitchen'},false)),queue=store.startBackground({delay:0});
 await settle();assert.deepEqual(order,['gate']);assert.equal(store.snapshot().background,'paused');
 release();await gate;await queue;
 assert.deepEqual(order,['gate','Area/Arabia.env','Petz 5 Rez.dll#scarabCrunch','Petz 5 Rez.dll#miniGames','Area/Wild West.env','Petz 5 Rez.dll#wildWest','Area/Editor.env','Area/Editor.env']);
 const s=store.snapshot();assert.equal(s.background,'updated');assert.equal(s.complete,false);assert.equal(s.loaded,11000);
});

test('rooms: the switch stops the queue after the file on its way; Download everything now finishes it with the switch off',async()=>{
 const bundle=fakeBundle(),fetched=[];let store;
 bundle.prefetch=async names=>{fetched.push(names[0]);if(fetched.length===1)store.setBackground(false);};
 ({store}=queueStore({bundle}));
 await store.startBackground({delay:0});
 assert.deepEqual(fetched,['Area/Kitchen.env']);assert.deepEqual([store.snapshot().background,store.snapshot().enabled],['off',false]);
 await store.downloadAll();
 assert.equal(fetched.length,7);assert.deepEqual([store.snapshot().background,store.snapshot().enabled,store.snapshot().complete],['complete',false,true]);
 store.setBackground(true);await settle();assert.equal(fetched.length,7);
 // switched off before the game starts: the start fetches nothing; switching on later does
 const quiet=queueStore();quiet.store.setBackground(false);await quiet.store.startBackground({delay:0});assert.deepEqual(quiet.prefetched,[]);
 quiet.store.setBackground(true);await settle();assert.equal(quiet.prefetched.length,7);
 const early=queueStore();early.store.setBackground(true);await settle();assert.deepEqual(early.prefetched,[],'nothing before the game has started');
});

test('rooms: disabled startup reports off, an unavailable cache or complete from actual availability',async()=>{
 for(const availability of ['missing','cache error','full cache','all present']){
  const cached=availability==='all present'?[...createNativeAssetPlan({files,refers}).deferred]:[];
  const {store,bundle,prefetched}=queueStore({cached,cacheFails:availability==='cache error'});
  if(availability==='full cache')bundle.canCache=()=>false;
  store.setBackground(false);
  await store.startBackground({delay:0});
  const initial=store.snapshot();
  if(availability==='missing')assert.equal(initial.background,'off');
  await settle();
  const state=store.snapshot();
  assert.equal(state.background,availability==='all present'?'complete':availability==='missing'?'off':'unavailable',availability);
  assert.equal(state.complete,availability==='all present');assert.equal(state.downloading,false);
  assert.deepEqual(prefetched,[]);store.dispose();
 }
});

test('rooms: disabling during the startup delay cancels discovery until a deliberate download',async()=>{
 const timers=new Map(),clock={setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn;},clearTimeout:fn=>timers.delete(fn)};
 const {store,cacheStorage,prefetched}=queueStore({clock}),open=cacheStorage.open;
 let opens=0;cacheStorage.open=(...args)=>{opens++;return open(...args);};
 try{
  const delayed=store.startBackground({delay:5000});assert.deepEqual([...timers.values()],[5000]);
  store.setBackground(false);
  assert.equal(timers.size,0);await delayed;assert.equal(opens,0);assert.deepEqual(prefetched,[]);
  const forced=store.downloadAll(),active=store.snapshot();
  assert.deepEqual([active.enabled,active.forced,active.downloading,active.background],[false,true,true,'loading']);
  await forced;assert.equal(opens,1);assert.ok(prefetched.length>0);
  assert.equal(store.snapshot().background,'complete');assert.equal(store.snapshot().enabled,false);
 }finally{store.dispose();}
});

test('rooms: without a working cache nothing is fetched ahead; a closed store fetches nothing',async()=>{
 const a=queueStore({cacheFails:true});await a.store.startBackground({delay:0});assert.deepEqual([a.prefetched,a.store.snapshot().background],[[],'unavailable']);
 const b=queueStore();b.store.dispose();await b.store.startBackground({delay:0});await b.store.downloadAll();assert.deepEqual(b.prefetched,[]);
 const c=queueStore(),late=c.store.startBackground({delay:5000});c.store.dispose();await late;assert.deepEqual(c.prefetched,[]);
});

test('rooms: a player can retry a timed-out cache check without reloading the game',async()=>{
 const timers=new Map(),clock={setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}};
 const {store,bundle,cacheStorage,prefetched}=queueStore({clock,cached:['Area/Arabia.env']});
 const open=cacheStorage.open;
 let attempts=0,sizeReads=0,lateOpen;
 bundle.sizes=async()=>{sizeReads++;return null;};
 cacheStorage.open=(...args)=>++attempts===1?new Promise(resolve=>{lateOpen=resolve;}):open(...args);
 try{
  store.setBackground(false);
  const first=store.downloadAll();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,1);
  assert.deepEqual([...timers.values()],[60000]);
  for(const expire of [...timers.keys()])expire();
  await first;
  assert.deepEqual(prefetched,[]);
  assert.equal(store.snapshot().background,'cacheTimeout');
  for(let i=0;i<3;i++)store.snapshot();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,1,'displaying status does not retry a failed probe');
  const retry=store.downloadAll();
  await Promise.all([retry,store.downloadAll()]);
  assert.equal(attempts,2,'one explicit retry shares a single cache probe');
  assert.equal(sizeReads,1,'cache discovery retries do not refetch transfer sizes');
  assert.equal(store.snapshot().complete,true);
  assert.equal(store.snapshot().enabled,false);
  assert.equal(prefetched.length,6);
  assert.ok(!prefetched.includes('Area/Arabia.env'),'files verified on a previous visit stay available');
  let lateMatches=0;
  lateOpen({match(){lateMatches++;}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,2);assert.equal(lateMatches,0);
 }finally{store.dispose();}
});

test('rooms: turning background downloads back on retries an interrupted cache match and keeps earlier matches',async()=>{
 const timers=new Map(),clock={setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}};
 const {store,cacheStorage,prefetched}=queueStore({clock});
 const matches=[];
 let matchesStarted=0,rejectLate,opens=0;
 cacheStorage.open=async()=>{
  opens++;
  return {async match(url){
   matches.push(url);
   if(++matchesStarted===2)return new Promise((_,reject)=>{rejectLate=reject;});
   return new Response('',{headers:{'X-Petz-Verified-Sha256':'f'.repeat(64)}});
  }};
 };
 try{
  const initial=store.startBackground({delay:0});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(matches.length,2);
  for(const expire of [...timers.keys()])expire();
  await initial;
  assert.equal(store.diagnostics().onDevice.length,1);
  store.setBackground(false);store.setBackground(true);
  await store.startBackground({delay:0});
  assert.equal(opens,2);
  assert.equal(matches.filter(url=>url===matches[0]).length,1);
  assert.equal(matches.filter(url=>url===matches[1]).length,2);
  assert.deepEqual(prefetched,[]);
  assert.equal(store.snapshot().complete,true);
  rejectLate(Error('old cache request ended'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(store.snapshot().background,'complete');
 }finally{store.dispose();}
});

test('rooms: closing during cache discovery prevents later background downloads',async()=>{
 const {store,cacheStorage,prefetched}=queueStore();let began,release;
 const started=new Promise(resolve=>{began=resolve;});
 cacheStorage.open=()=>{began();return new Promise(resolve=>{release=resolve;});};
 const pending=store.startBackground({delay:0});await started;store.dispose();
 release({async match(){return undefined;}});await pending;
 assert.deepEqual(prefetched,[],'late cache discovery must not start downloads after close');
 assert.equal(store.snapshot().background,'stopped');assert.equal(store.snapshot().downloading,false);
});

for(const phase of ['open','match'])for(const ending of ['close','timeout']){
 test(`rooms: pending background cache ${phase} settles on ${ending} before a late cache answer`,async()=>{
  for(const rejectLate of [false,true]){
   const timers=new Map(),clock={setTimeout(fn,delay){timers.set(fn,delay);return fn;},clearTimeout(fn){timers.delete(fn);}};
   const {store,cacheStorage,prefetched}=queueStore({clock});
   let began,release,reject,matches=0,notices=0,settled=false;
   const started=new Promise(resolve=>{began=resolve;});
   const stalled=()=>{began();return new Promise((done,fail)=>{release=done;reject=fail;});};
   const cache={match(){matches++;return stalled();}};
   cacheStorage.open=phase==='open'?stalled:async()=>cache;
   store.subscribe(()=>notices++);
   const queue=store.downloadAll().then(()=>{settled=true;});
   await started;
   try{
    if(ending==='close')store.dispose();
    else{
     assert.deepEqual([...timers.values()],[60000]);
     for(const callback of [...timers.keys()])callback();
    }
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(settled,true,'queue settles independently of browser cache completion');
    assert.equal(timers.size,0);
    const {background,downloading,forced}=store.snapshot();
    assert.deepEqual([background,downloading,forced],[ending==='close'?'stopped':'cacheTimeout',false,false]);
    if(ending==='timeout'){
     assert.equal(await store.resolve(store.sceneGate({name:'Kitchen'},false)),true);
     assert.equal(store.resident('Area/Kitchen.env'),true);
    }
    const before=notices;
    if(rejectLate)reject(Error('late cache error'));
    else release(phase==='open'?cache:new Response('',{headers:{'X-Petz-Verified-Sha256':'f'.repeat(64)}}));
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(matches,phase==='open'?0:1);
    assert.deepEqual(prefetched,[]);assert.deepEqual(store.diagnostics().onDevice,[]);
    assert.equal(notices,before);
   }finally{store.dispose();reject(Error('fixture closed'));await queue;}
  }
 });
}

test('rooms: closing during a prefetch prevents the next background file and late publication',async()=>{
 const bundle=fakeBundle(),prefetched=[];let began,release;
 const started=new Promise(resolve=>{began=resolve;});
 bundle.prefetch=names=>{prefetched.push(...names);if(prefetched.length===1){began();return new Promise(resolve=>{release=resolve;});}return Promise.resolve();};
 const {store}=queueStore({bundle}),pending=store.startBackground({delay:0});await started;store.dispose();release();await pending;
 assert.deepEqual(prefetched,['Area/Kitchen.env'],'only the already-running transfer may finish');
 assert.deepEqual(store.diagnostics().onDevice,[],'a closed queue does not publish the late result');
 assert.equal(store.snapshot().background,'stopped');assert.equal(store.snapshot().downloading,false);
});

test('rooms: a closed snapshot starts no cache or transfer-size discovery',async()=>{
 const {store,bundle,cacheStorage}=queueStore();let opens=0,sizes=0;
 bundle.sizes=async()=>{sizes++;return null;};cacheStorage.open=async()=>{opens++;return{async match(){return undefined;}};};
 store.dispose();store.snapshot();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(opens,0);assert.equal(sizes,0);
});

test('rooms: cache discovery stops before new reads or publication after close',async()=>{
 for(const phase of ['open','match']){
  const {store,cacheStorage}=queueStore();let began,release,matches=0,notices=0;
  const started=new Promise(resolve=>{began=resolve;}),cache={match(){matches++;if(phase==='match'&&matches===1){began();return new Promise(resolve=>{release=resolve;});}return Promise.resolve(undefined);}};
  cacheStorage.open=()=>phase==='open'?(began(),new Promise(resolve=>{release=resolve;})):Promise.resolve(cache);
  store.subscribe(()=>notices++);store.snapshot();await started;store.dispose();const before=notices;
  release(phase==='open'?cache:new Response('',{headers:{'X-Petz-Verified-Sha256':'f'.repeat(64)}}));await new Promise(resolve=>setImmediate(resolve));
  assert.equal(matches,phase==='open'?0:1,'closed discovery starts no further cache reads');
  assert.deepEqual(store.diagnostics().onDevice,[]);assert.equal(notices,before,'closed discovery publishes nothing');
 }
});

test('rooms: late transfer sizes do not update or notify a closed store',async()=>{
 const {store,bundle}=queueStore();let release,notices=0;
 bundle.sizes=()=>new Promise(resolve=>{release=resolve;});store.subscribe(()=>notices++);
 assert.equal(store.snapshot().total,12000);await new Promise(resolve=>setImmediate(resolve));store.dispose();const before=notices;
 release({files:{[bundle.files.find(file=>file.name==='Area/Kitchen.env').file]:100}});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(store.snapshot().total,12000);assert.equal(notices,before);
});

test('rooms: switching background off releases the queue while a foreground room gate still holds',async()=>{
 const bundle=fakeBundle();let release;
 bundle.loadModules=names=>new Promise(resolve=>{release=()=>{for(const name of names)bundle.loaded.add(name);resolve();};});
 const {store,prefetched}=queueStore({bundle});
 const gate=store.resolve(store.sceneGate({name:'Kitchen'},false)),work=store.startBackground({delay:0});
 try{
  await settle();assert.equal(store.snapshot().background,'paused');
  store.setBackground(false);await settle();
  assert.deepEqual([store.snapshot().background,store.snapshot().downloading],['off',false]);
  assert.equal(store.resident('Area/Kitchen.env'),false);assert.deepEqual(prefetched,[]);
  release();assert.equal(await gate,true);await work;
  assert.equal(store.resident('Area/Kitchen.env'),true);assert.deepEqual(prefetched,[]);
 }finally{release();await Promise.allSettled([gate,work]);store.dispose();}
});

for(const when of ['during backoff','before failure','during forced backoff'])test(`rooms: switching background off ${when} releases only optional retry waits`,async()=>{
 const bundle=fakeBundle(),events=new EventTarget(),timers=new Map(),attempts=[];
 const clock={setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn;},clearTimeout:fn=>timers.delete(fn)};
 let rejectTransfer,arrived;
 const started=new Promise(resolve=>{arrived=resolve;});
 bundle.prefetch=async([file])=>{attempts.push(file);if(attempts.length===1){arrived();await new Promise((_resolve,reject)=>{rejectTransfer=reject;});}};
 const {store}=queueStore({bundle,events,clock}),forced=when==='during forced backoff';
 const work=forced?store.downloadAll():store.startBackground({delay:0});
 try{
  await started;
  if(when==='before failure')store.setBackground(false);
  rejectTransfer(Error('connection lost'));await settle();
  if(when!=='before failure'){assert.deepEqual([...timers.values()],[5000]);store.setBackground(false);}
  await settle();assert.deepEqual([...timers.values()],forced?[5000]:[]);
  if(!forced)assert.deepEqual([store.snapshot().background,store.snapshot().downloading],['off',false]);
  events.dispatchEvent(new Event('online'));await work;
  assert.equal(attempts.filter(file=>file===attempts[0]).length,forced?2:1);
  assert.equal(store.snapshot().complete,forced);
 }finally{store.dispose();await work;}
});

test('rooms: a wait ends at once when the browser is online again',async()=>{
 const events=new EventTarget(),bundle=fakeBundle({fail:1});
 const plan=createNativeAssetPlan({files,refers}),p=roomsPayload(),heads=takeNativeAssetHeads(p),index=indexNativeAssetReferences(p),start=[...plan.start,'Area/Family Room.env'];
 for(const name of start)bundle.loaded.add(name);bundle.attach(p);for(const row of heads.values())bundle.attach(row);
 const timers=[],status=[];
 const store=createNativeAssetStore({mode:'rooms',plan,index,heads,bundle,pending:deferNativeAssetRows(p,heads,plan),present:start,cacheStorage:null,events,clock:{setTimeout:(callback,ms)=>{timers.push(ms);return timers.length;},clearTimeout(){},performance:{now:()=>0}},onStatus:event=>status.push(event.state)});
 const r=runtime(null);store.bindRuntime({registry:'registry',observe(){},register(){},filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 const waiting=store.resolve(store.sceneGate({name:'Kitchen'},false));await settle();
 assert.deepEqual([status,timers],[['loading','waiting'],[2000]]); // the retry timer never fires here
 events.dispatchEvent(new Event('online'));assert.equal(await waiting,true);assert.deepEqual(status,['loading','waiting','loading','ready']);
});

test('rooms: reading unchanged download progress reuses the file totals',async()=>{
 const bundle=fakeBundle();
 const {store}=queueStore({bundle,cached:['Area/Arabia.env']});
 let sizeReads=0;
 for(const part of bundle.files){
  const size=part.size;
  Object.defineProperty(part,'size',{get(){sizeReads++;return size;}});
 }
 const initial=store.snapshot();
 assert.deepEqual([initial.loaded,initial.total],[5000,12000]);
 await settle();
 const cached=store.snapshot();
 assert.deepEqual([cached.loaded,cached.total],[6000,12000]);
 sizeReads=0;
 store.setBackground(false);
 for(let i=0;i<4;i++)assert.deepEqual(store.snapshot(),{...cached,enabled:false,background:'off'});
 assert.equal(sizeReads,0,'queue controls and repeated reads need no additional manifest scan');
 await store.resolve(store.sceneGate({name:'Kitchen'},false));
 const arrived=store.snapshot();assert.ok(arrived.loaded>cached.loaded);
 assert.equal(arrived.total,cached.total);
 store.dispose();
});

test('rooms: sizes are the ones on the wire when the server tells them',async()=>{
 const bundle=fakeBundle();bundle.sizes=async()=>({coding:'br',files:Object.fromEntries(bundle.files.map(part=>[part.file,100]))});
 const {store}=queueStore({bundle});assert.equal(store.snapshot().total,12000);await settle();
 assert.deepEqual([store.snapshot().loaded,store.snapshot().total],[500,1200]);
});

test('room download controls preview and cancel on the live store, commit the preference and observe a one-time download',async()=>{
 for(const unavailable of [null,{mode:'shadow'},{mode:'all'}])assert.equal(createNativeRoomDownloads(unavailable),null);
 const rows=new Map(),storage={getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value)};
 const {store,prefetched}=queueStore(),controls=createNativeRoomDownloads(store,{storage,saveData:true});
 assert.equal(controls.snapshot().enabled,false);
 const seen=[],unsubscribe=controls.subscribe(()=>seen.push(controls.snapshot()));
 controls.setBackground(true,{preview:true});assert.equal(seen.at(-1).enabled,true);
 controls.setBackground(false,{preview:true});assert.equal(seen.at(-1).enabled,false);
 assert.equal(rows.has(NATIVE_ASSET_BACKGROUND_KEY),false,'Cancel preserves the inherited connection preference');
 await store.startBackground({delay:0});assert.deepEqual(prefetched,[]);
 await controls.downloadAll();assert.ok(prefetched.length>0);assert.equal(seen.at(-1).complete,true);
 assert.equal(seen.at(-1).enabled,false);assert.equal(rows.size,0);
 unsubscribe();const count=seen.length;
 controls.setBackground(true,{preview:true});controls.setBackground(true);
 assert.equal(seen.length,count);assert.equal(rows.get(NATIVE_ASSET_BACKGROUND_KEY),'true');
 const next=queueStore().store;
 assert.equal(createNativeRoomDownloads(next,{storage,saveData:true,fallback:false}).snapshot().enabled,true);
 next.dispose();store.dispose();
});

test('the background switch is on unless the deployment or a Save-Data connection says no; the player\'s choice is kept and wins',()=>{
 const storage=()=>{const rows=new Map();return{rows,getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value)};};
 assert.equal(createNativeAssetBackgroundSetting({saveData:false}).enabled,true);
 assert.equal(createNativeAssetBackgroundSetting({saveData:true}).enabled,false);
 assert.equal(createNativeAssetBackgroundSetting({fallback:false,saveData:false}).enabled,false);
 const s=storage(),setting=createNativeAssetBackgroundSetting({storage:s,saveData:true}),seen=[];setting.subscribe(value=>seen.push(value));
 setting.set(true);setting.set(true);assert.deepEqual([setting.enabled,seen,s.rows.get(NATIVE_ASSET_BACKGROUND_KEY)],[true,[true],'true']);
 assert.equal(createNativeAssetBackgroundSetting({storage:s,saveData:true}).enabled,true);
 setting.set(false);assert.equal(createNativeAssetBackgroundSetting({storage:s,saveData:false}).enabled,false);
 assert.equal(createNativeAssetBackgroundSetting({storage:{getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}},saveData:false}).enabled,true);
});
