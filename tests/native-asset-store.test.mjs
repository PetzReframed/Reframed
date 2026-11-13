import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {NATIVE_ASSET_DELIVERY,createNativeAssetPlan,createNativeAssetStore,indexNativeAssetReferences,nativeAssetHeadRow,loadNativeApplicationAssets,takeNativeAssetHeads,deferNativeAssetRows} from '../web/native-asset-store.js';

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
 assert.deepEqual([...NATIVE_ASSET_DELIVERY],['all','shadow']); // rooms is not released yet
 await assert.rejects(loadNativeApplicationAssets({delivery:'toys'}),/Invalid asset delivery setting/);await assert.rejects(loadNativeApplicationAssets({delivery:'rooms'}),/Invalid asset delivery setting/);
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
const clockOf=()=>({setTimeout:(callback)=>{queueMicrotask(callback);return 1;},clearTimeout(){},performance:{now:()=>0}});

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
 const store=createNativeAssetStore({mode:'rooms',plan,index,heads,bundle,pending,present:start,clock:clockOf(),onStatus:event=>status.push(event.state),cacheStorage:null});
 const r=runtime(options.saved);
 store.bindRuntime({registry:'registry',observe(){assert.fail('rooms mode observes nothing');},register:(registry,entries)=>{assert.equal(registry,'registry');registered.push(entries);},filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name,freeze:()=>clockEvents.push('freeze'),thaw:()=>clockEvents.push('thaw')});
 return{store,bundle,registered,status,clockEvents,r,p};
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

// ---- rooms, with the real loader over a small v2 bundle -----------------------------------------------------------
const KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes','kitchen'];
const digest=body=>createHash('sha256').update(body).digest('hex');
function bundleFixture({withHeads=true}={}){
 const bodies=new Map(),requests=[],pattern=(length,seed)=>Buffer.from(Array.from({length},(_,i)=>(i*seed+seed)%251));
 const family=pattern(600,3),kitchen=pattern(900,7),songs=pattern(100,11),surface=kitchen.subarray(300,400),heads=Buffer.from(surface);
 const byteFiles=Object.entries({'Area/Family Room.env':family,'Area/Kitchen.env':kitchen,'Songz':songs,...(withHeads?{'@heads':heads}:{})}).map(([name,body])=>{const sha256=digest(body);bodies.set('/bundle/'+sha256+'.bin',body);return{name,file:sha256+'.bin',sha256,size:body.length};});
 const row=(type,name,file,body,offset,size)=>({type,name,language:'1033',offset,size,sha256:digest(body.subarray(offset,offset+size)),encoded:{$nativeBytes:[file,offset,size,1]}});
 const packets={family:{version:1,scope:'family',modules:[{container:'Area/Family Room.env',size:600,sha256:digest(family),resources:[row('BMP','FAMILYROOM','Area/Family Room.env',family,0,200)]}]},
  kitchen:{version:1,scope:'kitchen',modules:[{container:'Area/Kitchen.env',size:900,sha256:digest(kitchen),resources:[row('BMP','KITCHEN','Area/Kitchen.env',kitchen,0,300),row('SRF','KITCHEN','Area/Kitchen.env',kitchen,300,100)]}]},
  files:[{path:'C:/Petz/Resource/Area/Family Room.env',encoded:{$nativeBytes:['Area/Family Room.env',0,600]}},{path:'C:/Petz/Resource/Area/Kitchen.env',encoded:{$nativeBytes:['Area/Kitchen.env',0,900]}},{path:'C:/Petz/Resource/Songz/a.wav',encoded:{$nativeBytes:['Songz',0,100]}},
   ...(withHeads?[{path:'C:/Petz/Resource/@heads/Area>Kitchen.env|SRF|KITCHEN',encoded:{$nativeBytes:['@heads',0,100]}},{path:'C:/Petz/Resource/@heads/Area>Kitchen.env|FILE|HEAD',encoded:kitchen.subarray(0,64).toString('base64')}]:[])]};
 const refers={family:['Area/Family Room.env'],kitchen:['Area/Kitchen.env'],files:byteFiles.map(part=>part.name).sort()};
 const entries=KEYS.map(key=>{const body=Buffer.from(JSON.stringify(packets[key]??{key})),sha256=digest(body),file=sha256+'.json';bodies.set('/bundle/'+file,body);return{key,file,sha256,size:body.length,...(refers[key]?{refers:refers[key]}:{})};});
 const stringBody=Buffer.from('{}'),strings={file:digest(stringBody)+'.json',sha256:digest(stringBody),size:2};bodies.set('/bundle/'+strings.file,stringBody);
 const manifest={format:'petz-native-application-v2',strings,entries,bytes:{size:byteFiles.reduce((sum,part)=>sum+part.size,0),files:byteFiles}};
 const fetchImpl=async url=>{requests.push(url);if(url.endsWith('/manifest.json'))return{ok:true,status:200,json:async()=>manifest};const body=bodies.get(url.replace(/\?nostore$/,''));if(!body)return{ok:false,status:404};return{ok:true,status:200,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)};};
 const asked=name=>requests.filter(url=>url.replace(/\?nostore$/,'')==='/bundle/'+byteFiles.find(part=>part.name===name).file).length;
 return{options:{manifestUrl:'/bundle/manifest.json',cryptoImpl:webcrypto,fetchImpl,cacheStorage:null},requests,asked,family,kitchen,songs,surface,byteFiles};
}
function cacheFixture(){
 const rows=new Map(),marks=new Map();
 const cache={async keys(){return [...rows.keys()].map(url=>({url}));},async match(url){const bytes=rows.get(url);return bytes===undefined?undefined:new Response(bytes,{headers:marks.get(url)});},async put(url,response){marks.set(url,[...response.headers]);rows.set(url,await response.arrayBuffer());},async delete(request){return rows.delete(typeof request==='string'?request:request.url);}};
 return{rows,storage:{async open(name){assert.equal(name,'petz-native-application-packets-v2');return cache;},async delete(){return true;}}};
}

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
 const f=bundleFixture(),progress=[],{payload,assets}=await loadNativeApplicationAssets({delivery:'rooms',unreleased:true,...f.options,onProgress:event=>progress.push(event)});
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
 const f=bundleFixture({withHeads:false}),{payload,assets}=await loadNativeApplicationAssets({delivery:'rooms',unreleased:true,...f.options});
 assert.equal(assets,null);assert.equal(f.asked('Area/Kitchen.env'),1);assert.ok(payload.kitchen.modules[0].resources[0].encoded instanceof Uint8Array);assert.equal(payload.files.length,3);
});

test('rooms: the background fetch puts a room\'s file in the loader\'s cache, verified, and a later load reads it from there',async()=>{
 const f=bundleFixture(),c=cacheFixture(),{assets}=await loadNativeApplicationAssets({delivery:'rooms',unreleased:true,...f.options,cacheStorage:c.storage});
 const r=runtime(null);assets.bindRuntime({registry:'registry',register(){},filesystem:r.filesystem,world:r.world,sceneName:scene=>scene.name});
 assert.equal(f.asked('Area/Kitchen.env'),0);
 await assets.startBackground({delay:0});assert.equal(assets.diagnostics().background,'complete');assert.equal(f.asked('Area/Kitchen.env'),1);
 const url=[...c.rows.keys()].find(key=>key.endsWith(f.byteFiles.find(part=>part.name==='Area/Kitchen.env').file));assert.ok(url,'the room file is in the cache');
 assert.equal(await assets.resolve(assets.sceneGate({name:'Kitchen'},false)),true);assert.equal(f.asked('Area/Kitchen.env'),1,'the gate read the cached file');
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
