import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {stageNativeApplicationByteRows,loadNativeApplicationPayload,loadNativeApplicationScene,takeNativeApplicationBytes,nativeApplicationBytesProof,openNativeApplicationBundle,spendNativeApplicationPacket,nativeApplicationPacketSpent} from '../../web/petz/native-application-loader.js';
import {createFixedNativeResourceProvider} from '../../web/petz/native-fixed-resources.js';
import {readFileSync} from 'node:fs';
const keys=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
test('prepared UI retires unique byte rows at payload release and isolates cross-packet aliases',async()=>{
 const inputs=[Uint8Array.of(0,0,0,0,128,0,1,0,65,0,0,0),Uint8Array.of(128,0,65,0,7,0,0,0),Uint8Array.of(66,77,1)];
 const manifest=inputs.map((bytes,i)=>({kind:['4','9','2'][i],name:['120','125','507'][i],offset:0,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}));
 const file=new URL('../../web/petz/native-application-ui-resources.js',import.meta.url);
 const source=readFileSync(file,'utf8')
  .replace(/Object\.freeze\(\[[\s\S]*?\]\.map\(Object\.freeze\)\)/,JSON.stringify(manifest))
  .replace(/from '(\.\.?\/[^']+)'/g,(_,name)=>`from '${new URL(name,file).href}'`);
 const {createNativeApplicationUiResources:create}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 for(const owned of [false,true]){
  const f=setupV2(Object.fromEntries(inputs.map((b,i)=>['row'+i+'.bin',Buffer.from(b)])));
  const rows=manifest.map((r,i)=>({...r,language:'1033',path:r.name,encoded:{$nativeBytes:['row'+i+'.bin',0,r.size,1]}}));
  f.replace(f.entries.find(e=>e.key==='ui'),{format:'petz-native-application-ui-v1',source:'Petz 5.exe',sourceSha256:'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab',resources:rows});
  f.replace(f.entries[0],{sha256:rows[2].sha256,encoded:rows[2].encoded});
  const payload=await loadNativeApplicationPayload(f.options),ui=payload.ui,original=ui.resources.map(r=>r.encoded),module={};
  assert.equal(original[2],payload.breeds.encoded);
  let retire;const options={payload:ui,module,payloadOwned:owned,onOwnedPacketReady:owned?fn=>{retire=fn;}:null};
  const supplied=ui.resources;
  if(!owned){
   const preparing=create(options);
   supplied[2]={...supplied[1]};
   await assert.rejects(preparing,/unique resource graph/);
   supplied[2]={...manifest[2],language:'1033',path:manifest[2].name,encoded:original[2]};
  }
  const shuffled=[supplied[2],supplied[0],supplied[1]];
  ui.resources=shuffled;
  const reordered=await create(options);
  for(let i=0;i<3;i++)assert.deepEqual(reordered.resourceBytes(module,manifest[i].kind,manifest[i].name),inputs[i]);
  retire=undefined;
  ui.resources=[{...supplied[0],size:999},supplied[1],supplied[1]];
  await assert.rejects(create(options),/metadata/,'the earlier bad row is reported before the later duplicate');
  ui.resources[0]=supplied[0];
  await assert.rejects(create(options),/unique resource graph/);
  assert.equal(retire,undefined);
  ui.resources=supplied;
  ui.resources[2].size++;
  await assert.rejects(create(options),/metadata/);assert.equal(retire,undefined);
  ui.resources[2].size--;await create(options); // A later subsystem can still fail before retirement.
  for(const [i,row] of ui.resources.entries())assert.equal(row.encoded,original[i]);
  const slice=Uint8Array.prototype.slice;let copies=0,provider;
  if(!owned)Object.defineProperty(original[0],'buffer',{configurable:true,get(){throw Error('borrowed UI bytes inspected for handoff');}});
  Uint8Array.prototype.slice=function(...args){if(original.includes(this))copies++;return slice.apply(this,args);};
  let visits=0;
  ui.resources=new Proxy(supplied,{get(rows,key,receiver){
   if(typeof key==='string'&&/^[0-9]+$/.test(key))visits++;
   return Reflect.get(rows,key,receiver);
  }});
  try{provider=await create(options);}finally{ui.resources=supplied;Uint8Array.prototype.slice=slice;if(!owned)delete original[0].buffer;}
  assert.equal(visits,owned?6:9,'owned authored rows use one identity pass and one verification pass');
  assert.equal(copies,owned?1:3);retire?.();
  for(let i=0;i<3;i++)assert.equal(ui.resources[i].encoded,owned&&i<2?null:original[i]);
  payload.breeds.encoded.fill(0);if(!owned)original[0].fill(0);
  assert.deepEqual(provider.resourceBytes(module,2,507),inputs[2]);
  provider.resourceBytes(module,4,120).fill(0);
  assert.deepEqual(provider.resourceBytes(module,4,120),inputs[0]);
 }
});
test('byte-row retirement preserves a replacement made after validation',async()=>{
 const f=setupV2({source:Buffer.from([31,32,33])});
 f.replace(f.entries[0],{rows:[0,1,2].map(i=>({encoded:{$nativeBytes:['source',i,1]}}))});
 const {breeds:{rows}}=await loadNativeApplicationPayload(f.options);
 let retire;
 const stage=stageNativeApplicationByteRows(fn=>{retire=fn;});
 const bytes=rows.map(row=>stage.snapshot(row,row.encoded));
 stage.validated();
 const replacement=Uint8Array.of(92);rows[1].encoded=replacement;
 retire();retire();
 assert.deepEqual(rows.map(row=>row.encoded),[null,replacement,null]);
 assert.deepEqual(bytes.map(raw=>raw[0]),[31,32,33]);
});
test('prepared splash hands off private art at retirement and keeps native lock writes separate',async()=>{
 const names=['501','502','503','174','petzsplash.txt','catzsplash.txt','dogzsplash.txt'];
 const art=names.map((_,i)=>Uint8Array.of(66,77,i)),digest=b=>createHash('sha256').update(b).digest('hex');
 const manifest=names.map((name,i)=>({kind:i<3?'2':i===3?'5':'file',name,offset:0,size:3,sha256:digest(art[i]),path:i<4?name:'Resource/'+name}));
 const file=new URL('../../web/petz/native-application-splash-resources.js',import.meta.url);
 const source=readFileSync(file,'utf8').replace(/Object\.freeze\(\[[^\n]+?\]\.map\(Object\.freeze\)\)/,JSON.stringify(manifest))
  .replace(/from '(\.\.?\/[^']+)'/g,(_,name)=>`from '${new URL(name,file).href}'`);
 const {createNativeApplicationSplashResources:create}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 for(const owned of [false,true]){
  const f=setupV2(Object.fromEntries(art.map((b,i)=>['splash'+i+'.bin',Buffer.from(b)])));
  const rows=manifest.map((r,i)=>({...r,language:r.kind==='file'?'':'1033',encoded:{$nativeBytes:['splash'+i+'.bin',0,3,1]}}));
  f.replace(f.entries.find(e=>e.key==='splash'),{format:'petz-native-application-splash-v1',source:'Petz 5.exe',sourceSha256:'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab',resources:rows});
  f.replace(f.entries[0],{sha256:rows[1].sha256,encoded:rows[1].encoded});
  const payload=await loadNativeApplicationPayload(f.options),packet=payload.splash,original=packet.resources.map(r=>r.encoded),module={};
  let retire;const options={payload:packet,module,memory:{registerStaticStorage:bytes=>bytes},onOwnedPacketReady:owned?fn=>{retire=fn;}:null};
  original[6][0]^=1;await assert.rejects(create(options),/digest/);assert.equal(retire,undefined);original[6][0]^=1;
  const slice=Uint8Array.prototype.slice;let copies=0,provider;
  Uint8Array.prototype.slice=function(...args){if(original.includes(this))copies++;return slice.apply(this,args);};
  try{provider=await create(options);}finally{Uint8Array.prototype.slice=slice;}
  assert.equal(copies,owned?1:7);
  for(const [i,row] of packet.resources.entries())assert.equal(row.encoded,original[i]);
  retire?.();
  for(const [i,row] of packet.resources.entries())assert.equal(row.encoded,owned&&i!==1?null:original[i]);
  payload.breeds.encoded.fill(0);assert.deepEqual(provider.resourceBytes(module,'2','502'),art[1]);
  const h=provider.hostServices,lease=h.loadResource(module,h.findResource(module,501,2));
  h.lockResource(lease).fill(0);h.freeResource(lease);
  assert.deepEqual(provider.resourceBytes(module,'2','501'),art[0]);
  provider.resourceBytes(module,'file',names[4]).fill(0);
  assert.deepEqual(provider.resourceBytes(module,'file',names[4]),art[4]);
 }
});
function setup(){
 const bodies=new Map(),entries=keys.map(key=>{const body=Buffer.from(JSON.stringify({key})),sha256=createHash('sha256').update(body).digest('hex'),file=sha256+'.json';bodies.set('/bundle/'+file,body);return{key,file,sha256,size:body.length};}),manifest={format:'petz-native-application-v1',entries},requests=[];
 const stringBody=Buffer.from('{}'),stringHash=createHash('sha256').update(stringBody).digest('hex');manifest.strings={file:stringHash+'.json',sha256:stringHash,size:stringBody.length};bodies.set('/bundle/'+manifest.strings.file,stringBody);
 const options={manifestUrl:'/bundle/manifest.json',cryptoImpl:webcrypto,fetchImpl:async(url,{signal})=>{requests.push(url);if(url.endsWith('/manifest.json'))return{ok:true,json:async()=>manifest};const body=bodies.get(url.replace(/\?nostore$/,''));return{ok:true,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)};}};
 return{bodies,entries,manifest,requests,options};
}
test('a damaged startup packet cancels the other in-flight packet reads',async()=>{
 const f=setup(),started=Promise.withResolvers(),release=Promise.withResolvers(),owner=new AbortController();
 const pending=new Map(),progress=[],fetch=f.options.fetchImpl;
 f.options.signal=owner.signal;f.options.cacheStorage=null;f.options.onProgress=event=>progress.push(event);
 const paths=f.entries.map(entry=>'/bundle/'+entry.file);
 f.options.fetchImpl=async(url,options)=>{
  if(!paths.includes(url))return fetch(url,options);
  pending.set(url,options.signal);
  if(pending.size===4)started.resolve();
  await started.promise;
  if(url===paths[0])return {ok:true,arrayBuffer:async()=>new ArrayBuffer(0)};
  // Even a backend that finishes late must not cause another read or decode.
  await release.promise;
  return fetch(url,options);
 };
 try{
  await assert.rejects(openNativeApplicationBundle(f.options),error=>{
   assert.match(error.message,/size mismatch: breeds/);
   for(const [url,signal] of pending)if(url!==paths[0])assert.equal(signal.reason,error);
   return true;
  });
  assert.equal(owner.signal.aborted,false);
  const atFailure=progress.length;
  release.resolve();await turn();
  assert.equal(pending.size,4);assert.equal(progress.length,atFailure);
  f.options.fetchImpl=fetch;
  const retry=await loadNativeApplicationPayload(f.options);
  assert.deepEqual(retry.breeds,{key:'breeds'});
 }finally{owner.abort();release.resolve();}
});
test('all checked packets are available locally when loading completes',async()=>{
 const f=setup(),controller=new AbortController();f.options.signal=controller.signal;const fetch=f.options.fetchImpl;
 f.options.fetchImpl=(url,options)=>{assert.ok(options.signal instanceof AbortSignal);assert.equal(options.signal.aborted,false);return fetch(url,options);};
 const payload=await loadNativeApplicationPayload(f.options);assert.deepEqual(Object.keys(payload).sort(),keys.slice().sort());for(const key of keys)assert.deepEqual(payload[key],{key});assert.equal(f.requests.length,27);
});
test('manifest rejects duplicate/missing keys and path substitution before packet requests',async()=>{
 for(const change of[f=>f.entries[1].key=f.entries[0].key,f=>f.entries.pop(),f=>f.entries[0].file='../other.json',f=>f.entries[0].size=-1]){
  const f=setup();change(f);await assert.rejects(loadNativeApplicationPayload(f.options),/Invalid native application/);assert.deepEqual(f.requests,['/bundle/manifest.json']);
 }
});
test('damaged packets fail before runtime payload publication',async()=>{
 for(const kind of['length','hash']){const f=setup(),url='/bundle/'+f.entries[0].file,body=f.bodies.get(url);f.bodies.set(url,kind==='length'?Buffer.concat([body,Buffer.from(' ')]):Buffer.alloc(body.length,32));await assert.rejects(loadNativeApplicationPayload(f.options),kind==='length'?/size mismatch/:/checksum mismatch/);}
});
test('network failure is surfaced and no partial payload is returned',async()=>{
 const f=setup();f.options.fetchImpl=async()=>({ok:false,status:422});await assert.rejects(loadNativeApplicationPayload(f.options),/resources \(422\)/);
});
test('validating the startup string table avoids allocating a tuple for every string',async t=>{
 const f=setupV2({}),table={};
 for(let i=0;i<64;i++){const value='fixture string '+i;table[createHash('sha256').update(value).digest('hex')]=value;}
 const first=Object.keys(table)[0];f.replace(f.manifest.strings,table);
 f.replace(f.entries[0],{name:{$nativeString:first}});
 const entries=Object.entries;let tuples=0;
 const monitor=t.mock.method(Object,'entries',value=>{
  const result=entries(value);if(Object.hasOwn(value,first))tuples+=result.length;return result;
 });
 let payload;
 try{payload=await loadNativeApplicationPayload(f.options);}finally{monitor.mock.restore();}
 assert.equal(payload.breeds.name,table[first]);assert.equal(tuples,0);
 for(const extra of [{['__proto__']:'unexpected'},{[first]:false}]){
  f.replace(f.manifest.strings,{...table,...extra});
  await assert.rejects(openNativeApplicationBundle(f.options),/Invalid native application string table/);
 }
});
test('resource strings are restored across packets without changing payload owners',async()=>{
 const f=setup(),value='binary-resource'.repeat(100),identity=createHash('sha256').update(value).digest('hex');
 function replace(entry,value){const body=Buffer.from(JSON.stringify(value)),sha256=createHash('sha256').update(body).digest('hex');Object.assign(entry,{sha256,file:sha256+'.json',size:body.length});f.bodies.set('/bundle/'+entry.file,body);}
 replace(f.manifest.strings,{[identity]:value});replace(f.entries[0],[{encoded:{$nativeString:identity}},{encoded:{$nativeString:identity}}]);replace(f.entries[1],{encoded:{$nativeString:identity}});
 const payload=await loadNativeApplicationPayload(f.options);assert.equal(payload.breeds[0].encoded,value);assert.equal(payload.case.encoded,value);assert.notEqual(payload.breeds[0],payload.breeds[1]);
 replace(f.manifest.strings,{});await assert.rejects(loadNativeApplicationPayload(f.options),/Missing native application resource string/);
});
test('Nursery and Enchanted Box are mandatory checked packets, not optional late runtime fetches',async()=>{for(const missing of ['nursery','enchantedBox']){const f=setup();f.entries.splice(f.entries.findIndex(e=>e.key===missing),1);await assert.rejects(loadNativeApplicationPayload(f.options),/Invalid native application manifest/);assert.deepEqual(f.requests,['/bundle/manifest.json']);}});
test('transported resource bytes are checked once and restored as separately owned arrays',async()=>{
 const f=setup(),table=Buffer.from([9,8,7,6,5,4,3]),hash=createHash('sha256').update(table).digest('hex');
 f.manifest.bytes={file:hash+'.bin',sha256:hash,size:table.length};f.bodies.set('/bundle/'+hash+'.bin',table);
 function replace(entry,value){const body=Buffer.from(JSON.stringify(value)),sha256=createHash('sha256').update(body).digest('hex');Object.assign(entry,{sha256,file:sha256+'.json',size:body.length});f.bodies.set('/bundle/'+entry.file,body);}
 replace(f.entries[0],[{encoded:{$nativeBytes:[1,3]}},{encoded:{$nativeBytes:[1,3]}}]);replace(f.entries[1],{encoded:{$nativeBytes:[4,3]}});
 const payload=await loadNativeApplicationPayload(f.options);
 assert.deepEqual(payload.breeds[0].encoded,Uint8Array.of(8,7,6));assert.equal(payload.breeds[0].encoded,payload.breeds[1].encoded);
 assert.deepEqual(payload.case.encoded,Uint8Array.of(5,4,3));assert.equal(payload.breeds[0].encoded.buffer.byteLength,3);assert.equal(f.requests.length,28);
 for(const marker of[[5,3],[-1,2],[0,0],[0],'0:1',[0.5,1]]){replace(f.entries[1],{encoded:{$nativeBytes:marker}});await assert.rejects(loadNativeApplicationPayload(f.options),/Missing native application resource bytes/);}
 replace(f.entries[1],{encoded:{$nativeBytes:[0,1],other:1}});await assert.rejects(loadNativeApplicationPayload(f.options),/Missing native application resource bytes/);
 replace(f.entries[1],{encoded:{$nativeBytes:[4,3]}});f.bodies.set('/bundle/'+hash+'.bin',Buffer.alloc(table.length));await assert.rejects(loadNativeApplicationPayload(f.options),/checksum mismatch: bytes/);
 f.manifest.bytes.file=hash+'.json';await assert.rejects(loadNativeApplicationPayload(f.options),/Invalid native application byte table/);
 delete f.manifest.bytes;await assert.rejects(loadNativeApplicationPayload(f.options),/Missing native application resource bytes/);
});
test('a byte table published in parts is checked per part and joined in order',async()=>{
 const f=setup(),table=Buffer.from([9,8,7,6,5,4,3]),parts=[table.subarray(0,3),table.subarray(3,6),table.subarray(6)].map(body=>{const sha256=createHash('sha256').update(body).digest('hex');f.bodies.set('/bundle/'+sha256+'.bin',body);return{file:sha256+'.bin',sha256,size:body.length};});
 f.manifest.bytes={size:table.length,parts};
 function replace(entry,value){const body=Buffer.from(JSON.stringify(value)),sha256=createHash('sha256').update(body).digest('hex');Object.assign(entry,{sha256,file:sha256+'.json',size:body.length});f.bodies.set('/bundle/'+entry.file,body);}
 replace(f.entries[0],{encoded:{$nativeBytes:[1,6]}});replace(f.entries[1],{encoded:{$nativeBytes:[6,1]}});
 const events=[];f.options.onProgress=event=>events.push(event);
 const payload=await loadNativeApplicationPayload(f.options);
 assert.deepEqual(payload.breeds.encoded,Uint8Array.of(8,7,6,5,4,3));assert.deepEqual(payload.case.encoded,Uint8Array.of(3));assert.equal(f.requests.length,30);
 assert.ok(parts.every(part=>f.requests.includes('/bundle/'+part.file)));
 const last=events.at(-1),total=f.manifest.strings.size+table.length+f.entries.reduce((sum,entry)=>sum+entry.size,0);
 assert.equal(last.bytes.loaded,total);assert.equal(last.bytes.total,total);assert.equal(last.files.count,29);
 f.bodies.set('/bundle/'+parts[1].file,Buffer.alloc(3));await assert.rejects(loadNativeApplicationPayload(f.options),/checksum mismatch: bytes/);
 for(const change of[b=>b.size++,b=>b.parts=[],b=>b.parts[2].file='x.bin',b=>delete b.parts]){const f2=setup();f2.manifest.bytes=structuredClone({size:table.length,parts});change(f2.manifest.bytes);await assert.rejects(loadNativeApplicationPayload(f2.options),/Invalid native application byte table/);assert.deepEqual(f2.requests,['/bundle/manifest.json']);}
});
function checkProgress(f,events){
 const total=f.manifest.strings.size+f.entries.reduce((sum,entry)=>sum+entry.size,0),last=events.at(-1);
 assert.ok(events.every(event=>event.bytes.total===total&&event.files.count===26));
 assert.equal(last.bytes.loaded,total);assert.equal(last.stage,'verify');
 assert.deepEqual(new Set(events.filter(event=>event.stage==='verify').map(event=>event.file)),new Set(['strings',...keys]));
 for(let i=1;i<events.length;i++)assert.ok(events[i].bytes.loaded>=events[i-1].bytes.loaded&&events[i].files.done>=events[i-1].files.done);
 return total;
}
test('an injected fetch reports each file download and verification against the manifest totals',async()=>{
 const f=setup(),events=[];f.options.onProgress=event=>events.push(event);await loadNativeApplicationPayload(f.options);checkProgress(f,events);
 assert.equal(events.at(-1).files.done,events.at(-1).files.count,'completion reports the final checked file');
});
test('without an injected fetch, packet bodies report XMLHttpRequest byte progress',async()=>{
 const f=setup(),events=[],manifest=f.options.fetchImpl,opened=[];delete f.options.fetchImpl;f.options.onProgress=event=>events.push(event);
 // The manifest still uses fetch; each packet arrives in two progress steps.
 const saved=[globalThis.fetch,globalThis.XMLHttpRequest];globalThis.fetch=manifest;
 globalThis.XMLHttpRequest=class{open(method,url){opened.push([method,url]);this.url=url;}send(){const body=f.bodies.get(this.url);queueMicrotask(()=>{this.onprogress({loaded:body.length>>1});this.status=200;this.response=body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength);this.onload();});}};
 try{
  const payload=await loadNativeApplicationPayload(f.options),total=checkProgress(f,events);assert.deepEqual(payload.case,{key:'case'});assert.equal(opened.length,26);assert.ok(opened.every(([method])=>method==='GET'));
  assert.ok(events.some(event=>event.stage==='download'&&event.bytes.loaded>0&&event.bytes.loaded<total));
  globalThis.XMLHttpRequest=class{open(){}send(){queueMicrotask(()=>{this.status=404;this.onload();});}};
  await assert.rejects(loadNativeApplicationPayload(f.options),/resources \(404\)/);
 }finally{[globalThis.fetch,globalThis.XMLHttpRequest]=saved;}
});

test('Snow Scene packet is verified when present while older bundles remain valid',async()=>{
 const f=setup(),body=Buffer.from(JSON.stringify({scope:'snow-scene-startup-resources',modules:[{container:'Area/Snow Scene.env'}]})),sha256=createHash('sha256').update(body).digest('hex'),entry={key:'snowScene',file:sha256+'.json',sha256,size:body.length};
 f.entries.push(entry);f.bodies.set('/bundle/'+entry.file,body);const payload=await loadNativeApplicationPayload(f.options);assert.deepEqual(payload.snowScene,JSON.parse(body));
 f.bodies.set('/bundle/'+entry.file,Buffer.alloc(body.length));await assert.rejects(loadNativeApplicationPayload(f.options),/checksum mismatch: snowScene/);
});

for(const [key,scope,container] of [['circus','circus-startup-resources','Area/Circus.env'],['wildWest','wild-west-startup-resources','Area/Wild West.env'],['miniGames','mini-game-common-resources','Petz 5 Rez.dll'],['scarabCrunch','scarab-crunch-resources','Petz 5 Rez.dll'],['mrBonez','mr-bonez-resources','Petz 5 Rez.dll'],['mrKnight','mr-knight-resources','Petz 5 Rez.dll'],['obstacleCourse','obstacle-course-resources','Petz 5 Rez.dll']])test(`optional ${key} packet retains checksum and unique-key enforcement without admitting arbitrary new packets`,async()=>{
 const f=setup(),body=Buffer.from(JSON.stringify({scope,modules:[{container}]})),sha256=createHash('sha256').update(body).digest('hex'),entry={key,file:sha256+'.json',sha256,size:body.length};
 f.entries.push(entry);f.bodies.set('/bundle/'+entry.file,body);assert.deepEqual((await loadNativeApplicationPayload(f.options))[key],JSON.parse(body));
 f.entries.push({...entry});f.requests.length=0;await assert.rejects(loadNativeApplicationPayload(f.options),/Invalid native application resource entry/);assert.deepEqual(f.requests,['/bundle/manifest.json']);f.entries.pop();
 entry.key=key+'Unknown';f.requests.length=0;await assert.rejects(loadNativeApplicationPayload(f.options),/Invalid native application manifest/);assert.deepEqual(f.requests,['/bundle/manifest.json']);entry.key=key;
 f.bodies.set('/bundle/'+entry.file,Buffer.alloc(body.length));await assert.rejects(loadNativeApplicationPayload(f.options),new RegExp(`checksum mismatch: ${key}`));
});

// Advance backoffs immediately; deadlines fire only when a test asks for one.
function transportClock(){
 let next=0;const pending=new Map(),delays=[];
 return{pending,delays,setTimeout(callback,ms){const id=++next;pending.set(id,{callback,ms});if(ms<60000){delays.push(ms);queueMicrotask(()=>{if(pending.has(id))callback();});}return id;},clearTimeout(id){pending.delete(id);},expire(){const timer=[...pending.values()].find(value=>value.ms>=60000);assert.ok(timer);timer.callback();}};
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));
test('transient fetch/status failures retry boundedly and integrity failures do not retry',async()=>{
 for(const failure of [new TypeError('offline'),408,429,500,503,599]){
  const f=setup(),fetch=f.options.fetchImpl,clock=transportClock();let attempts=0;f.options.clock=clock;
  f.options.fetchImpl=(url,options)=>{if(url.endsWith('manifest.json')&&++attempts<3){if(typeof failure==='number')return Promise.resolve({ok:false,status:failure});return Promise.reject(failure);}return fetch(url,options);};
  await loadNativeApplicationPayload(f.options);assert.equal(attempts,3);assert.deepEqual(clock.delays,[250,750]);assert.equal(clock.pending.size,0);
 }
 for(const failure of [404,422,new SyntaxError('broken JSON')]){
  const f=setup(),clock=transportClock();let calls=0;f.options.clock=clock;f.options.fetchImpl=async()=>{calls++;if(typeof failure==='number')return{ok:false,status:failure};return{ok:true,json:async()=>{throw failure;}};};
  await assert.rejects(loadNativeApplicationPayload(f.options));assert.equal(calls,1);assert.deepEqual(clock.delays,[]);assert.equal(clock.pending.size,0);
 }
 for(const kind of ['length','hash']){
  const f=setup(),url='/bundle/'+f.entries[0].file,body=f.bodies.get(url),clock=transportClock();f.options.clock=clock;
  // This tests retry/deadline cleanup, independently of WebCrypto's worker-thread scheduling.
  f.options.cryptoImpl={subtle:{digest:async(_kind,bytes)=>createHash('sha256').update(new Uint8Array(bytes)).digest()}};
  f.bodies.set(url,kind==='length'?Buffer.concat([body,Buffer.from(' ')]):Buffer.alloc(body.length,32));
  await assert.rejects(loadNativeApplicationPayload(f.options),/mismatch/);await turn();assert.equal(f.requests.filter(request=>request===url).length,1);assert.deepEqual(clock.delays,[]);assert.equal(clock.pending.size,0);
 }
});
test('fetch headers and stalled body reads have bounded deadlines and actionable exhaustion',async()=>{
 for(const stalledBody of [false,true]){
  const f=setup(),clock=transportClock(),signals=[];f.options.clock=clock;
  f.options.fetchImpl=async(url,{signal})=>{signals.push(signal);return stalledBody?{ok:true,json:()=>new Promise(()=>{})}:new Promise(()=>{});};
  const pending=loadNativeApplicationPayload(f.options),failure=assert.rejects(pending,/after 3 attempts.*Check your connection and reload.*timed out/);
  for(let index=0;index<3;index++){await turn();clock.expire();}
  await failure;assert.equal(signals.length,3);assert.ok(signals.every(signal=>signal.aborted));assert.deepEqual(clock.delays,[250,750]);assert.equal(clock.pending.size,0);
 }
});
for(const resource of ['manifest','packet'])for(const stop of ['timeout','abort'])test(`late fetch ${resource} headers after ${stop} cannot read a body or restart a deadline`,async()=>{
 const f=setup(),fetch=f.options.fetchImpl,clock=transportClock(),controller=new AbortController(),events=[];let release,attempts=0,reads=0;
 const url=resource==='manifest'?'/bundle/manifest.json':'/bundle/'+f.manifest.strings.file;
 Object.assign(f.options,{clock,signal:controller.signal,onProgress:event=>events.push(event)});
 f.options.fetchImpl=(address,options)=>{
  if(address===url&&++attempts===1)return new Promise(resolve=>{release=resolve;});
  return fetch(address,options);
 };
 const pending=loadNativeApplicationPayload(f.options),checked=stop==='abort'?assert.rejects(pending,/stop late headers/):pending;
 await turn();assert.equal(attempts,1);
 if(stop==='abort')controller.abort(Error('stop late headers'));else clock.expire();
 await checked;assert.equal(attempts,stop==='abort'?1:2);assert.equal(clock.pending.size,0);
 const before=events.length;
 release({ok:true,json:async()=>{reads++;return f.manifest;},arrayBuffer:async()=>{reads++;return new ArrayBuffer(0);}});
 await turn();assert.equal(reads,0,'an abandoned attempt cannot consume late response bytes');assert.equal(clock.pending.size,0,'an abandoned attempt cannot leave a new body deadline');assert.equal(events.length,before);
});
test('abort before loading, during a request or during backoff stops without retries and cleans listeners',async()=>{
 for(const phase of ['before','request','backoff']){
  const f=setup(),controller=new AbortController(),clock=transportClock(),reason=Error('cancel loading');let calls=0,adds=0,removes=0;
  const add=controller.signal.addEventListener.bind(controller.signal),remove=controller.signal.removeEventListener.bind(controller.signal);
  controller.signal.addEventListener=(...args)=>{adds++;return add(...args);};controller.signal.removeEventListener=(...args)=>{removes++;return remove(...args);};
  f.options.signal=controller.signal;f.options.clock=clock;
  f.options.fetchImpl=async()=>{calls++;if(phase==='backoff')throw new TypeError('offline');return new Promise(()=>{});};
  if(phase==='before')controller.abort(reason);
  if(phase==='backoff'){const timer=clock.setTimeout.bind(clock);clock.setTimeout=(callback,ms)=>{const id=timer(callback,ms);if(ms<60000)queueMicrotask(()=>controller.abort(reason));return id;};}
  const pending=loadNativeApplicationPayload(f.options),failure=assert.rejects(pending,error=>error===reason);
  if(phase==='request'){await turn();controller.abort(reason);}await failure;
  assert.equal(calls,phase==='before'?0:1);assert.equal(adds,removes);assert.equal(clock.pending.size,0);
 }
});
test('XHR retries preserve monotonic unique-byte progress and clean transfer handlers',async()=>{
 const f=setup(),clock=transportClock(),events=[],instances=[],attempts=new Map(),saved=[globalThis.fetch,globalThis.XMLHttpRequest];
 globalThis.fetch=f.options.fetchImpl;delete f.options.fetchImpl;f.options.clock=clock;f.options.onProgress=event=>events.push(event);
 globalThis.XMLHttpRequest=class{open(method,url){this.url=url;instances.push(this);}abort(){this.onabort?.();}send(){queueMicrotask(()=>{const body=f.bodies.get(this.url),count=(attempts.get(this.url)??0)+1;attempts.set(this.url,count);this.onprogress({loaded:body.length-1});if(this.url.endsWith(f.entries[0].file)&&count===1){this.onerror();return;}this.onprogress({loaded:1});this.status=200;this.response=body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength);this.onload();});}};
 try{await loadNativeApplicationPayload(f.options);checkProgress(f,events);assert.equal(attempts.get('/bundle/'+f.entries[0].file),2);assert.deepEqual(clock.delays,[250]);assert.equal(clock.pending.size,0);assert.ok(instances.every(xhr=>xhr.onload===null&&xhr.onabort===null&&xhr.onerror===null&&xhr.onprogress===null));}
 finally{[globalThis.fetch,globalThis.XMLHttpRequest]=saved;}
});

test('XHR deadlines and caller abort release every transfer without late progress',async()=>{
 for(const cancel of [false,true]){
  const f=setup(),clock=transportClock(),controller=new AbortController(),instances=[],saved=[globalThis.fetch,globalThis.XMLHttpRequest];
  globalThis.fetch=f.options.fetchImpl;delete f.options.fetchImpl;f.options.clock=clock;f.options.signal=controller.signal;
  globalThis.XMLHttpRequest=class{open(){}send(){instances.push(this);}abort(){this.aborted=true;this.onabort?.();}};
  try{
   const pending=loadNativeApplicationPayload(f.options),failure=assert.rejects(pending,cancel?/stop now/:/after 3 attempts.*timed out/);
   if(cancel){await turn();controller.abort(Error('stop now'));}
   else for(let index=0;index<3;index++){await turn();clock.expire();}
   await failure;assert.equal(instances.length,cancel?1:3);assert.ok(instances.every(xhr=>xhr.aborted&&xhr.onload===null&&xhr.onerror===null&&xhr.onabort===null&&xhr.onprogress===null));assert.equal(clock.pending.size,0);
  }finally{[globalThis.fetch,globalThis.XMLHttpRequest]=saved;}
 }
});
test('fetch body network failures retry but fetch AbortError is terminal',async()=>{
 const f=setup(),clock=transportClock(),fetch=f.options.fetchImpl;let count=0;f.options.clock=clock;
 f.options.fetchImpl=async(url,options)=>{const response=await fetch(url,options);if(url.endsWith(f.entries[0].file)&&++count===1)return{ok:true,arrayBuffer:async()=>{throw new TypeError('body interrupted');}};return response;};
 await loadNativeApplicationPayload(f.options);assert.equal(count,2);assert.deepEqual(clock.delays,[250]);assert.equal(clock.pending.size,0);
 let calls=0;f.options.fetchImpl=async()=>{calls++;throw new DOMException('cancelled','AbortError');};clock.delays.length=0;
 await assert.rejects(loadNativeApplicationPayload(f.options),{name:'AbortError'});assert.equal(calls,1);assert.deepEqual(clock.delays,[]);assert.equal(clock.pending.size,0);
});
test('a network error is retried patiently: seven attempts with growing waits, announced from the third failure',async()=>{
 const waits=[250,750,2000,5000,10000,15000];
 {const f=setup(),clock=transportClock(),events=[];let calls=0;Object.assign(f.options,{clock,onProgress:event=>events.push(event)});
  f.options.fetchImpl=async()=>{calls++;throw new TypeError('offline');};
  await assert.rejects(loadNativeApplicationPayload(f.options),/after 7 attempts\. Check your connection and reload\. offline/);
  assert.equal(calls,7);assert.deepEqual(clock.delays,waits);assert.equal(clock.pending.size,0);
  assert.deepEqual(events.map(event=>[event.stage,event.attempt,event.attempts]),[4,5,6,7].map(attempt=>['retry',attempt,7]));
  assert.ok(events.every(event=>event.file===null&&event.files.done===0&&event.bytes.loaded===0));}
 {const f=setup(),fetch=f.options.fetchImpl,clock=transportClock(),events=[];let calls=0;Object.assign(f.options,{clock,onProgress:event=>events.push(event)});
  f.options.fetchImpl=(url,options)=>url.endsWith('manifest.json')&&++calls<6?Promise.reject(new TypeError('offline')):fetch(url,options);
  await loadNativeApplicationPayload(f.options);assert.equal(calls,6);assert.deepEqual(clock.delays,waits.slice(0,5));assert.equal(clock.pending.size,0);
  assert.deepEqual(events.filter(event=>event.stage==='retry').map(event=>event.attempt),[4,5,6]);checkProgress(f,events.filter(event=>event.stage!=='retry'));}
});
test('a server that is away gets the longer schedule (502, 503, 504); other statuses still stop after three attempts',async()=>{
 for(const status of [502,503,504]){
  const f=setup(),clock=transportClock(),events=[];let calls=0;Object.assign(f.options,{clock,onProgress:event=>events.push(event)});
  f.options.fetchImpl=async()=>{calls++;return{ok:false,status};};
  await assert.rejects(loadNativeApplicationPayload(f.options),new RegExp(`after 7 attempts\\. Check your connection and reload\\. .*\\(${status}\\)`));
  assert.equal(calls,7);assert.deepEqual(clock.delays,[250,750,2000,5000,10000,15000]);assert.equal(clock.pending.size,0);
  assert.deepEqual(events.map(event=>[event.stage,event.attempt,event.attempts]),[4,5,6,7].map(attempt=>['retry',attempt,7]));
 }
 for(const status of [408,429,500,501,505,599]){
  const f=setup(),clock=transportClock(),events=[];let calls=0;Object.assign(f.options,{clock,onProgress:event=>events.push(event)});
  f.options.fetchImpl=async()=>{calls++;return{ok:false,status};};
  await assert.rejects(loadNativeApplicationPayload(f.options),new RegExp(`after 3 attempts.*\\(${status}\\)`));
  assert.equal(calls,3);assert.deepEqual(clock.delays,[250,750]);assert.deepEqual(events,[]);assert.equal(clock.pending.size,0);
 }
 // Two network errors, then a status of the short kind: the third failure ends it there.
 const mixed=setup(),mixedClock=transportClock();let count=0;mixed.options.clock=mixedClock;
 mixed.options.fetchImpl=async()=>{if(++count<3)throw new TypeError('offline');return{ok:false,status:500};};
 await assert.rejects(loadNativeApplicationPayload(mixed.options),/after 3 attempts.*\(500\)/);assert.equal(count,3);assert.deepEqual(mixedClock.delays,[250,750]);
 // A network error, 502 and 503 in turn count as one run of the long kind; the server is back for the sixth attempt.
 const back=setup(),backFetch=back.options.fetchImpl,backClock=transportClock();let asked=0;back.options.clock=backClock;
 back.options.fetchImpl=(url,options)=>{if(!url.endsWith('manifest.json')||++asked>5)return backFetch(url,options);if(asked%3===1)return Promise.reject(new TypeError('offline'));return Promise.resolve({ok:false,status:asked%3===2?502:503});};
 await loadNativeApplicationPayload(back.options);assert.equal(asked,6);assert.deepEqual(backClock.delays,[250,750,2000,5000,10000]);
});
test('the patient schedule ends with the start: a byte file asked for later keeps three attempts',async()=>{
 for(const failure of [null,503])for(const started of [false,true]){
  const f=setupV2({'start.bin':Buffer.from([1,2,3]),'room.bin':Buffer.from([4,5,6,7])}),fetch=f.options.fetchImpl,clock=transportClock(),room='/bundle/'+f.manifest.bytes.files[1].file;let calls=0;f.options.clock=clock;
  f.options.fetchImpl=(url,options)=>{if(url.startsWith(room)){calls++;return failure===null?Promise.reject(new TypeError('offline')):Promise.resolve({ok:false,status:failure});}return fetch(url,options);};
  const bundle=await openNativeApplicationBundle(f.options);if(started)await bundle.loadModules(['start.bin']);await turn();clock.delays.length=0;
  await assert.rejects(bundle.loadModules(['room.bin']),started?/after 3 attempts/:/after 7 attempts/);
  assert.equal(calls,started?3:7);assert.deepEqual(clock.delays,started?[250,750]:[250,750,2000,5000,10000,15000]);
 }
});
test('an XHR network error gets the same seven attempts',async()=>{
 const f=setup(),clock=transportClock(),events=[],attempts=new Map(),saved=[globalThis.fetch,globalThis.XMLHttpRequest];
 globalThis.fetch=f.options.fetchImpl;delete f.options.fetchImpl;f.options.clock=clock;f.options.onProgress=event=>events.push(event);
 globalThis.XMLHttpRequest=class{open(method,url){this.url=url;}abort(){this.onabort?.();}send(){queueMicrotask(()=>{attempts.set(this.url,(attempts.get(this.url)??0)+1);this.onerror?.();});}};
 try{
  await assert.rejects(loadNativeApplicationPayload(f.options),/after 7 attempts\. Check your connection and reload\. Cannot load native application resources \(network error\)\./);
  assert.equal(Math.max(...attempts.values()),7);assert.ok(events.some(event=>event.stage==='retry'&&event.attempt===7&&event.attempts===7));
 }finally{[globalThis.fetch,globalThis.XMLHttpRequest]=saved;}
});


test('XHR body progress survives sixty seconds, stalls retry, and ten-minute cap cannot extend',async()=>{
 for(const mode of ['healthy','stalled','cap']){
  const saved=globalThis.XMLHttpRequest,controller=new AbortController(),instances=[],pending=new Map();let now=0,next=0;
  const clock={setTimeout(callback,ms){const id=++next;pending.set(id,{callback,at:now+ms});return id;},clearTimeout(id){pending.delete(id);},advance(ms){const target=now+ms;while(true){const row=[...pending].filter(([,timer])=>timer.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!row)break;pending.delete(row[0]);now=row[1].at;row[1].callback();}now=target;}};
  const packet=Buffer.from('{"packets":{},"files":[]}'),bytes=Buffer.from([1]),entry=(body,extension)=>{const sha256=createHash('sha256').update(body).digest('hex');return{file:sha256+extension,size:body.length,sha256};};
  const scene={base:'/bundle/',key:'wildWest',packet:entry(packet,'.json'),bytes:entry(bytes,'.bin')};
  globalThis.XMLHttpRequest=class{open(method,url){this.url=url;}send(){instances.push(this);this.readyState=2;this.onreadystatechange();}abort(){this.aborted=true;this.onabort?.();}progress(){this.onprogress?.({loaded:1});}complete(){const body=this.url.endsWith('.bin')?bytes:packet;this.status=200;this.response=body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength);this.onload();}};
  try{
   const result=loadNativeApplicationScene(scene,{clock,signal:controller.signal,cryptoImpl:webcrypto});
   const checked=mode==='healthy'?result:assert.rejects(result,/stop test/);await turn();assert.equal(instances.length,2);
   if(mode==='healthy'){clock.advance(50000);instances.forEach(xhr=>xhr.progress());clock.advance(50000);assert.ok(instances.every(xhr=>!xhr.aborted));instances.forEach(xhr=>xhr.complete());await checked;}
   else if(mode==='stalled'){clock.advance(60000);assert.ok(instances.every(xhr=>xhr.aborted));await turn();controller.abort(Error('stop test'));await checked;}
   else{for(let index=0;index<11;index++){clock.advance(50000);instances.forEach(xhr=>xhr.progress());assert.ok(instances.every(xhr=>!xhr.aborted));}clock.advance(50000);assert.ok(instances.every(xhr=>xhr.aborted));await turn();controller.abort(Error('stop test'));await checked;}
   assert.equal(pending.size,0);
  }finally{globalThis.XMLHttpRequest=saved;}
 }
});

function packetCacheFixture(){
 const rows=new Map(),marks=new Map(),deleted=[],writes=[],removed=[];
 const cache={async keys(){return [...rows.keys()].map(url=>({url}));},async match(url){const bytes=rows.get(url);return bytes===undefined?undefined:new Response(bytes,{headers:marks.get(url)});},async put(url,response){writes.push(url);marks.set(url,[...response.headers]);rows.set(url,await response.arrayBuffer());},async delete(request){const url=typeof request==='string'?request:request.url;deleted.push(url);return rows.delete(url);}};
 return{rows,marks,deleted,writes,removed,cache,storage:{async open(name){assert.equal(name,'petz-native-application-packets-v2');return cache;},async delete(name){removed.push(name);return true;}}};
}
test('cancelling on a warm packet progress update ends status immediately',async()=>{
 const f=setup(),cache=packetCacheFixture(),owner=new AbortController(),late=[];
 f.options.cacheStorage=cache.storage;
 await loadNativeApplicationPayload(f.options);
 f.options.signal=owner.signal;
 f.options.onProgress=event=>{
  if(owner.signal.aborted){late.push(event.stage);return;}
  if(event.file==='strings'&&event.stage==='download'&&event.bytes.loaded>0)owner.abort(Error('closed during warm load'));
 };
 await assert.rejects(openNativeApplicationBundle(f.options),error=>error===owner.signal.reason);
 assert.deepEqual(late,[]);
});
function largeCacheWriteFixture(kind){
 const packet=Buffer.alloc(321*1024+3);
 for(let i=0;i<packet.length;i++)packet[i]=(i*37+(i>>>12))&255;
 const data=kind==='form'?Buffer.from([7]):packet;
 const f=setupV2({'Area/Room.env':data}),part=f.manifest.bytes.files[0];
 if(kind==='form'){
  packet.fill(0,0,32);packet.set([0x50,0x5a,0x4a,0x46,1]);
  for(const [offset,value] of [[8,1],[12,1],[20,1],[28,packet.length-32]])packet.writeUInt32LE(value,offset);
  packet[32]=7;
  const sha256=createHash('sha256').update(packet).digest('hex');delete part.file;
  part.jxl={file:sha256+'.bin',sha256,size:packet.length};f.bodies.set('/bundle/'+part.jxl.file,packet);
  f.options.pictureKeeper={slots:1,unpack:async bytes=>Uint8Array.of(bytes[0])};
 }
 f.replace(f.entries[0],{encoded:{$nativeBytes:[part.name,0,data.length]}});
 return {f,part,data,packet,file:(part.jxl??part).file};
}
for(const kind of ['plain','form'])test(`large cold cache writes stream verified ${kind} bytes and reload exactly`,async t=>{
 const {f,part,data,packet,file}=largeCacheWriteFixture(kind),c=packetCacheFixture(),put=c.cache.put;
 t.mock.method(globalThis,'fetch',f.options.fetchImpl);
 delete f.options.fetchImpl;delete f.options.cryptoImpl;f.options.cacheStorage=c.storage;
 const chunks=[];
 c.cache.put=async(url,response)=>{
  if(!url.endsWith(file))return put(url,response);
  const reader=response.body.getReader(),stored=new Uint8Array(packet.length);let at=0;
  for(;;){await turn();const {done,value}=await reader.read();if(done)break;chunks.push(value.byteLength);stored.set(value,at);at+=value.length;}
  assert.deepEqual(stored,new Uint8Array(packet));
  c.rows.set(url,stored.buffer);c.marks.set(url,[...response.headers]);
 };
 let bundle=await openNativeApplicationBundle(f.options);await bundle.loadModules([part.name]);
 assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(data));
 assert.ok(chunks.length>1&&chunks.every(size=>size>0&&size<=64*1024),`chunk sizes ${chunks}`);
 f.requests.length=0;bundle=await openNativeApplicationBundle(f.options);await bundle.loadModules([part.name]);
 assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(data));
 assert.deepEqual(f.requests,['/bundle/manifest.json']);
});
for(const outcome of ['quota','unsupported','incomplete'])test(`an abandoned cache reader closes cleanly during image rebuild after ${outcome}`,async t=>{
 const {f,part,packet,data,file}=largeCacheWriteFixture('form'),c=packetCacheFixture(),put=c.cache.put;
 t.mock.method(globalThis,'fetch',f.options.fetchImpl);delete f.options.fetchImpl;delete f.options.cryptoImpl;
 f.options.cacheStorage=c.storage;
 let reader,closed,attempts=0;
 c.cache.put=async(url,response)=>{
  if(!url.endsWith(file)||++attempts>1)return put(url,response);
  reader=response.body.getReader();
  closed=reader.closed.then(()=>true,reason=>String(reason));
  await reader.read();
  if(outcome==='quota')throw new DOMException('full','QuotaExceededError');
  if(outcome==='unsupported')throw new TypeError('streaming unavailable');
  // A cache that returns early did not consume the full verified packet.
 };
 const bundle=await openNativeApplicationBundle(f.options);
 await bundle.loadModules([part.name]);
 await turn();
 assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(data));
 assert.equal(await closed,true);
 assert.equal((await reader.read()).done,true);
 assert.equal(attempts,outcome==='quota'?1:2);
 const stored=[...c.rows].find(([url])=>url.endsWith(file));
 if(outcome==='quota')assert.equal(stored,undefined);
 else assert.deepEqual(new Uint8Array(stored[1]),new Uint8Array(packet));
});
test('large cold cache writes retry an incompatible stream backend with a verified snapshot',async t=>{
 const {f,part,packet,file}=largeCacheWriteFixture('plain'),c=packetCacheFixture(),put=c.cache.put;
 t.mock.method(globalThis,'fetch',f.options.fetchImpl);delete f.options.fetchImpl;delete f.options.cryptoImpl;
 f.options.cacheStorage=c.storage;let attempts=0;
 c.cache.put=(url,response)=>{
  if(url.endsWith(file)&&++attempts===1)throw new TypeError('stream body unavailable');
  return put(url,response);
 };
 const bundle=await openNativeApplicationBundle(f.options);await bundle.loadModules([part.name]);
 assert.equal(attempts,2);
 assert.deepEqual(new Uint8Array([...c.rows].find(([url])=>url.endsWith(file))[1]),new Uint8Array(packet));
});
for(const mode of ['throws','coerces'])test(`large cold cache writes probe stream Response construction only once when it ${mode}`,async t=>{
 const first=Buffer.alloc(256*1024,41),second=Buffer.alloc(256*1024,99);
 const f=setupV2({'Area/First.env':first,'Area/Second.env':second}),parts=f.manifest.bytes.files,c=packetCacheFixture();
 f.replace(f.entries[0],{encoded:parts.map(part=>({$nativeBytes:[part.name,0,part.size]}))});
 t.mock.method(globalThis,'fetch',f.options.fetchImpl);delete f.options.fetchImpl;delete f.options.cryptoImpl;
 f.options.cacheStorage=c.storage;
 const OriginalResponse=globalThis.Response;let attempts=0;
 t.mock.method(globalThis,'Response',function(body,options){
  if(body instanceof ReadableStream){
   attempts++;if(mode==='throws')throw new TypeError('Stream bodies unsupported');
   return new OriginalResponse(String(body),options);
  }
  return new OriginalResponse(body,options);
 });
 const bundle=await openNativeApplicationBundle(f.options);
 for(const part of parts)await bundle.loadModules([part.name]);
 assert.equal(attempts,1);
 for(const [i,part] of parts.entries()){
  const stored=[...c.rows].find(([url])=>url.endsWith(part.file));
  assert.deepEqual(new Uint8Array(stored[1]),new Uint8Array(i===0?first:second));
 }
});
for(const interruption of ['timeout','abort'])test(`a late large cache write cannot read beyond its delivered chunk after ${interruption}`,async t=>{
 const {f,part,packet,file}=largeCacheWriteFixture('plain'),c=packetCacheFixture(),put=c.cache.put,clock=transportClock();
 t.mock.method(globalThis,'fetch',f.options.fetchImpl);delete f.options.fetchImpl;delete f.options.cryptoImpl;
 const controller=new AbortController();
 Object.assign(f.options,{cacheStorage:c.storage,clock,signal:controller.signal});
 let notify,release,reader,first;const started=new Promise(resolve=>notify=resolve),delay=new Promise(resolve=>release=resolve);
 c.cache.put=async(url,response)=>{
  if(!url.endsWith(file))return put(url,response);
  reader=response.body.getReader();first=(await reader.read()).value;notify();await delay;
 };
 const bundle=await openNativeApplicationBundle(f.options),pending=bundle.loadModules([part.name]);
 try{
  await Promise.race([started,pending.then(()=>assert.fail('packet cache was not reached'))]);
  if(interruption==='timeout'){
   clock.expire();await pending;
   const live=bundle.payload().breeds.encoded;
   assert.deepEqual(live,new Uint8Array(packet));live.fill(0);structuredClone(live.buffer,{transfer:[live.buffer]});
  }else{
   const reason=new Error('closed during streamed cache write'),failure=assert.rejects(pending,error=>error===reason);
   controller.abort(reason);await failure;assert.equal(bundle.present(part.name),false);
  }
  assert.deepEqual(first,new Uint8Array(packet.subarray(0,64*1024)));
  await assert.rejects(reader.read(),{name:'AbortError'});
  assert.equal([...c.rows.keys()].some(url=>url.endsWith(file)),false);
 }finally{release();}
});
test('verified packet cache survives reload without packet network requests and never stores manifest',async()=>{
 const f=setup(),c=packetCacheFixture();f.options.cacheStorage=c.storage;
 await loadNativeApplicationPayload(f.options);assert.equal(c.rows.size,26);assert.ok([...c.rows.keys()].every(url=>!url.endsWith('manifest.json')));
 f.requests.length=0;const events=[];f.options.onProgress=event=>events.push(event);await loadNativeApplicationPayload(f.options);
 assert.deepEqual(f.requests,['/bundle/manifest.json']);checkProgress(f,events);assert.equal(c.writes.length,26);
});
test('corrupt cached bytes are evicted and repaired once, while corrupt network bytes remain fatal',async()=>{
 // A stored file is trusted by its size and its mark (the SHA-256 it was verified against when it was written);
 // verifyStored hashes it again.
 for(const kind of ['size','mark','hash']){
  const f=setup(),c=packetCacheFixture(),entry=f.entries[0],url='http://localhost/bundle/'+entry.file;f.options.cacheStorage=c.storage;
  await loadNativeApplicationPayload(f.options);c.rows.set(url,new Uint8Array(kind==='size'?1:entry.size));if(kind==='mark')c.marks.delete(url);f.requests.length=0;
  if(kind==='hash'){const payload=await loadNativeApplicationPayload(f.options).catch(error=>error);assert.deepEqual(f.requests,['/bundle/manifest.json']);assert.ok(payload instanceof Error||payload.breeds!==undefined);f.options.verifyStored=true;f.requests.length=0;}
  await loadNativeApplicationPayload(f.options);assert.deepEqual(f.requests,['/bundle/manifest.json','/bundle/'+entry.file+'?nostore']);assert.ok(c.deleted.includes(url));assert.equal(createHash('sha256').update(new Uint8Array(c.rows.get(url))).digest('hex'),entry.sha256);
  c.rows.set(url,new Uint8Array(1));f.bodies.set('/bundle/'+entry.file,Buffer.alloc(entry.size));f.requests.length=0;
  await assert.rejects(loadNativeApplicationPayload(f.options),/checksum mismatch/);await turn();assert.equal(f.requests.filter(value=>value.includes(entry.file)).length,1);assert.ok(!c.rows.has(url));
 }
});
test('cache open, read, cleanup and quota failures fall back to successful network loading',async()=>{
 for(const method of ['open','keys','match','put']){
  const f=setup(),c=packetCacheFixture();f.options.cacheStorage=c.storage;
  (method==='open'?c.storage:c.cache)[method]=async()=>{throw new DOMException('storage blocked',method==='put'?'QuotaExceededError':'SecurityError');};
  await loadNativeApplicationPayload(f.options);assert.equal(f.requests.length,27);
 }
});
test('changed content misses cache and superseded bundle keys alone are pruned',async()=>{
 const f=setup(),c=packetCacheFixture();f.options.cacheStorage=c.storage;await loadNativeApplicationPayload(f.options);
 const entry=f.entries[0],old='http://localhost/bundle/'+entry.file,body=Buffer.from('{"key":"updated"}'),sha256=createHash('sha256').update(body).digest('hex');Object.assign(entry,{file:sha256+'.json',sha256,size:body.length});f.bodies.set('/bundle/'+entry.file,body);
 const other='http://localhost/another/'+('a'.repeat(64))+'.bin',unrelated='http://localhost/bundle/player-data';c.rows.set(other,new Uint8Array(1));c.rows.set(unrelated,new Uint8Array(1));f.requests.length=0;
 const payload=await loadNativeApplicationPayload(f.options);assert.deepEqual(payload.breeds,{key:'updated'});assert.deepEqual(f.requests,['/bundle/manifest.json','/bundle/'+entry.file+'?nostore']);assert.ok(c.deleted.includes(old));assert.ok(c.rows.has(other));assert.ok(c.rows.has(unrelated));
});
test('cache reads are cancellable and no verified write starts after cancellation',async()=>{
 const f=setup(),c=packetCacheFixture(),controller=new AbortController(),clock=transportClock();f.options.cacheStorage=c.storage;f.options.signal=controller.signal;f.options.clock=clock;
 let release;c.cache.match=()=>new Promise(resolve=>{release=resolve;});
 const pending=loadNativeApplicationPayload(f.options),failure=assert.rejects(pending,/stop cache/);await turn();controller.abort(Error('stop cache'));await failure;release(undefined);await turn();assert.equal(c.writes.length,0);assert.deepEqual(f.requests,['/bundle/manifest.json']);assert.equal(clock.pending.size,0);
 const g=setup(),d=packetCacheFixture(),cancel=new AbortController();g.options.cacheStorage=d.storage;g.options.signal=cancel.signal;g.options.cryptoImpl={subtle:{async digest(...args){const hash=await webcrypto.subtle.digest(...args);cancel.abort(Error('stop verification'));return hash;}}};
 await assert.rejects(loadNativeApplicationPayload(g.options),/stop verification/);assert.equal(d.writes.length,0);
});
test('a stalled cache read times out to network instead of blocking startup',async()=>{
 const f=setup(),c=packetCacheFixture(),clock=transportClock();f.options.cacheStorage=c.storage;f.options.clock=clock;let stalled=true;
 c.cache.match=()=>stalled?new Promise(()=>{}):Promise.resolve(undefined);
 const pending=loadNativeApplicationPayload(f.options);await turn();stalled=false;clock.expire();await pending;assert.equal(f.requests.length,27);assert.equal(clock.pending.size,0);
});

test('timed-out cache open cannot start late pruning and disables cache for all remaining packets',async()=>{
 const f=setup(),c=packetCacheFixture(),clock=transportClock();let release,opens=0,keys=0;
 f.options.cacheStorage={open(){opens++;return new Promise(resolve=>{release=resolve;});}};f.options.clock=clock;
 c.cache.keys=async()=>{keys++;return[{url:'http://localhost/bundle/'+ 'a'.repeat(64)+'.bin'}];};
 const pending=loadNativeApplicationPayload(f.options);await turn();assert.equal(opens,1);clock.expire();
 await pending;assert.equal(f.requests.length,27);assert.equal(clock.pending.size,0);
 release(c.cache);await turn();assert.equal(keys,0);assert.equal(c.deleted.length,0);assert.equal(c.writes.length,0);assert.equal(opens,1);
});
test('late cache match cannot begin reading its body after timeout or caller abort',async()=>{
 for(const abort of [false,true]){
  const f=setup(),c=packetCacheFixture(),clock=transportClock(),controller=new AbortController();let release,matches=0,reads=0;
  c.cache.match=()=>{matches++;return new Promise(resolve=>{release=resolve;});};
  f.options.cacheStorage=c.storage;f.options.clock=clock;f.options.signal=controller.signal;
  const pending=loadNativeApplicationPayload(f.options),checked=abort?assert.rejects(pending,/stop late read/):pending;
  await turn();assert.equal(matches,1);if(abort)controller.abort(Error('stop late read'));else clock.expire();
  await checked;release({arrayBuffer:async()=>{reads++;return new ArrayBuffer(1);}});await turn();
  assert.equal(reads,0);assert.equal(matches,1);assert.equal(c.writes.length,0);assert.equal(clock.pending.size,0);
  assert.equal(f.requests.length,abort?1:27);
 }
});
test('timed-out cache key inventory cannot delete old entries when it eventually resolves',async()=>{
 const f=setup(),c=packetCacheFixture(),clock=transportClock();let release;
 c.cache.keys=()=>new Promise(resolve=>{release=resolve;});f.options.cacheStorage=c.storage;f.options.clock=clock;
 const pending=loadNativeApplicationPayload(f.options);await turn();clock.expire();await pending;
 release([{url:'http://localhost/bundle/'+'b'.repeat(64)+'.bin'}]);await turn();
 assert.equal(c.deleted.length,0);assert.equal(c.writes.length,0);assert.equal(f.requests.length,27);assert.equal(clock.pending.size,0);
});
test('one stalled cache write disables later reads and writes without repeating cache deadlines',async()=>{
 const f=setup(),c=packetCacheFixture(),clock=transportClock();let release,entered,writes=0,matches=0;
 const putEntered=new Promise(resolve=>{entered=resolve;});
 c.cache.match=async()=>{matches++;return undefined;};c.cache.put=()=>{writes++;return new Promise(resolve=>{release=resolve;entered();});};
 f.options.cacheStorage=c.storage;f.options.clock=clock;
 const pending=loadNativeApplicationPayload(f.options);await putEntered;clock.expire();await pending;
 assert.equal(writes,1);assert.equal(matches,1);assert.equal(f.requests.length,27);assert.equal(clock.pending.size,0);
 release();await turn();assert.equal(writes,1);
});
// Memory (iPhone report, 2026-11-11): the loader joined the byte table (385 MB) and then copied every transported
// resource out of it, so a start held the table and its copies together. The packets now load first, and each
// table part is cut into the arrays they name and let go before the next part is requested.
test('the byte table is cut part by part: the packets are read first and the table is never joined',async()=>{
 const f=setup(),table=Buffer.from(Array.from({length:900},(_,i)=>i%251)),parts=[table.subarray(0,300),table.subarray(300,600),table.subarray(600)].map(body=>{const sha256=createHash('sha256').update(body).digest('hex');f.bodies.set('/bundle/'+sha256+'.bin',body);return{file:sha256+'.bin',sha256,size:body.length};});
 f.manifest.bytes={size:table.length,parts};
 function replace(entry,value){const body=Buffer.from(JSON.stringify(value)),sha256=createHash('sha256').update(body).digest('hex');Object.assign(entry,{sha256,file:sha256+'.json',size:body.length});f.bodies.set('/bundle/'+entry.file,body);}
 replace(f.entries[0],{whole:{$nativeBytes:[10,100]},inside:{$nativeBytes:[20,30]},across:{$nativeBytes:[250,400]}});replace(f.entries[1],{again:{$nativeBytes:[250,400]},last:{$nativeBytes:[899,1]}});
 const NativeArray=Uint8Array,sizes=[];globalThis.Uint8Array=new Proxy(NativeArray,{construct(target,args,newTarget){if(typeof args[0]==='number')sizes.push(args[0]);return Reflect.construct(target,args,newTarget===globalThis.Uint8Array?target:newTarget);}});
 let payload;try{payload=await loadNativeApplicationPayload(f.options);}finally{globalThis.Uint8Array=NativeArray;}
 assert.ok(!sizes.includes(table.length),'no array of the whole table');assert.deepEqual(sizes.filter(n=>n>=300),[400]); //only the resource that lies across parts is assembled
 const slice=(offset,size)=>new Uint8Array(table.subarray(offset,offset+size));
 assert.deepEqual(payload.breeds.whole,slice(10,100));assert.deepEqual(payload.breeds.inside,slice(20,30));assert.deepEqual(payload.breeds.across,slice(250,400));assert.deepEqual(payload.case.last,slice(899,1));
 assert.equal(payload.breeds.across,payload.case.again);for(const bytes of [payload.breeds.whole,payload.breeds.inside,payload.breeds.across,payload.case.last]){assert.equal(bytes.byteOffset,0);assert.equal(bytes.buffer.byteLength,bytes.length);}
 const order=f.requests.map(url=>url.slice('/bundle/'.length)),at=name=>order.indexOf(name);
 assert.ok(f.entries.every(entry=>at(entry.file)<at(parts[0].file)),'every packet is requested before the first table part');assert.ok(at(parts[0].file)<at(parts[1].file)&&at(parts[1].file)<at(parts[2].file));
});
function splitTableFixture(...buffers){
 const f=setup();
 function file(body,extension){
  const sha256=createHash('sha256').update(body).digest('hex'),file=sha256+extension;
  f.bodies.set('/bundle/'+file,body);
  return {file,size:body.length,sha256};
 }
 const parts=buffers.map(body=>file(body,'.bin'));
 f.manifest.bytes={size:buffers.reduce((sum,body)=>sum+body.length,0),parts};
 const replace=(entry,value)=>Object.assign(entry,file(Buffer.from(JSON.stringify(value)),'.json'));
 return {...f,parts,replace};
}
test('joining a v1 table load from its first progress notification uses the same transfer',async()=>{
 const f=splitTableFixture(Buffer.from([1,2]),Buffer.from([3,4]),Buffer.from([5,6]));
 f.replace(f.entries[0],{all:{$nativeBytes:[0,6]},last:{$nativeBytes:[5,1]}});
 f.replace(f.entries[1],{alias:{$nativeBytes:[0,6]}});
 let bundle,joined,requested=false;
 f.options.onProgress=event=>{
  if(!requested&&event.stage==='download'&&event.file==='bytes'){
   requested=true;joined=bundle.loadModules();
  }
 };
 bundle=await openNativeApplicationBundle(f.options);
 const first=bundle.loadModules();
 await first;await joined;
 assert.equal(joined,first);
 for(const part of f.parts)assert.equal(f.requests.filter(url=>url.endsWith(part.file)).length,1);
 const data=bundle.payload();
 assert.equal(data.case.alias,data.breeds.all);
 assert.deepEqual(data.breeds.all,Uint8Array.of(1,2,3,4,5,6));
 assert.deepEqual(data.breeds.last,Uint8Array.of(6));
});
test('a split v1 resource becomes accessible only after its final verified part and can resume after a failed part',async()=>{
 const tail=Buffer.from([40,50,60]),f=splitTableFixture(Buffer.from([10,20,30]),tail),{parts}=f;
 const ref=(offset,size)=>({$nativeBytes:[offset,size]});
 f.replace(f.entries[0],{first:ref(0,1),span:ref(1,4),drop:ref(2,4)});
 f.replace(f.entries[1],{alias:ref(1,4)});
 const tailUrl='/bundle/'+parts[1].file,started=Promise.withResolvers(),resume=Promise.withResolvers(),fetch=f.options.fetchImpl;
 f.options.cacheStorage=null;
 f.options.fetchImpl=async(url,options)=>{
  if(url===tailUrl){started.resolve();await resume.promise;}
  return fetch(url,options);
 };
 const bundle=await openNativeApplicationBundle(f.options),payload=bundle.payload({partial:true});
 f.bodies.set(tailUrl,Buffer.from([99,50,60]));
 const load=bundle.loadModules(),failed=assert.rejects(load,/checksum mismatch/);
 try{
  await Promise.race([started.promise,load]);
  assert.equal(bundle.present(),false);
  const first=bundle.attach(payload.breeds);
  assert.deepEqual(first.first,Uint8Array.of(10));
  assert.deepEqual(first.span,ref(1,4));
  assert.throws(()=>bundle.payload(),/not loaded/);
  first.drop=bundle.discard(first.drop);
 }finally{resume.resolve();await failed;}
 assert.deepEqual(bundle.attach(payload.case).alias,ref(1,4));
 f.bodies.set(tailUrl,tail);
 await Promise.all([bundle.loadModules(),bundle.loadModules()]);
 assert.equal(bundle.present(),true);
 const restored=bundle.payload();
 assert.equal(restored.breeds.span,restored.case.alias);
 assert.deepEqual(restored.breeds.span,Uint8Array.of(20,30,40,50));
 assert.equal(restored.breeds.drop,null);
 assert.equal(f.requests.filter(url=>url==='/bundle/'+parts[0].file).length,1);
 assert.equal(f.requests.filter(url=>url===tailUrl).length,2);
});
test('a transported array the payload names once can be taken without a copy; a shared one, text and foreign arrays cannot',async()=>{
 const f=setup(),table=Buffer.from([9,8,7,6,5,4,3]),hash=createHash('sha256').update(table).digest('hex');
 f.manifest.bytes={file:hash+'.bin',sha256:hash,size:table.length};f.bodies.set('/bundle/'+hash+'.bin',table);
 function replace(entry,value){const body=Buffer.from(JSON.stringify(value)),sha256=createHash('sha256').update(body).digest('hex');Object.assign(entry,{sha256,file:sha256+'.json',size:body.length});f.bodies.set('/bundle/'+entry.file,body);}
 replace(f.entries[0],{once:{$nativeBytes:[0,2]},twice:{$nativeBytes:[2,3]},text:'AAAA'});replace(f.entries[1],{twice:{$nativeBytes:[2,3]}});
 const payload=await loadNativeApplicationPayload(f.options),once=payload.breeds.once;
 assert.equal(takeNativeApplicationBytes(payload.breeds,'once'),once);assert.deepEqual(once,Uint8Array.of(9,8));assert.equal(payload.breeds.once,null);
 payload.breeds.once=once;assert.equal(takeNativeApplicationBytes(payload.breeds,'once'),null,'taken once only');assert.equal(payload.breeds.once,once);
 assert.equal(takeNativeApplicationBytes(payload.breeds,'twice'),null);assert.deepEqual(payload.breeds.twice,Uint8Array.of(7,6,5));assert.equal(payload.breeds.twice,payload.case.twice);
 assert.equal(takeNativeApplicationBytes(payload.breeds,'text'),null);assert.equal(payload.breeds.text,'AAAA');
 const foreign={bytes:Uint8Array.of(1)};assert.equal(takeNativeApplicationBytes(foreign,'bytes'),null);assert.equal(takeNativeApplicationBytes(null,'bytes'),null);assert.equal(takeNativeApplicationBytes(foreign,'missing'),null);
});
// Bundle v2: one byte file per module, named in each reference; files load side by side and each is verified.
function setupV2(files){
 const f=setup();f.manifest.format='petz-native-application-v2';
 const rows=Object.entries(files).map(([name,body])=>{const sha256=createHash('sha256').update(body).digest('hex');f.bodies.set('/bundle/'+sha256+'.bin',body);return{name,file:sha256+'.bin',sha256,size:body.length};});
 if(rows.length)f.manifest.bytes={size:rows.reduce((sum,row)=>sum+row.size,0),files:rows};
 f.replace=(entry,value)=>{const body=Buffer.from(JSON.stringify(value)),sha256=createHash('sha256').update(body).digest('hex');Object.assign(entry,{sha256,file:sha256+'.json',size:body.length});f.bodies.set('/bundle/'+entry.file,body);};
 return f;
}
test('startup indexes byte files once and creates cut maps only for referenced files',async t=>{
 const f=setupV2({used:Uint8Array.of(1,2),unused:Uint8Array.of(3)});
 f.replace(f.entries[0],{item:{$nativeBytes:['used',0,1]}});
 const set=Map.prototype.set,indices=new Set(),rows={};
 t.mock.method(Map.prototype,'set',function(key,value){
  if((key==='used'||key==='unused')&&value&&typeof value==='object'&&!value.promise){
   indices.add(this);
   rows[key]=value;
  }
  return set.call(this,key,value);
 });
 const bundle=await openNativeApplicationBundle(f.options);
 assert.equal(indices.size,1,'one persistent file-name index');
 assert.equal(rows.unused.cuts,null);
 assert.equal(rows.used.cuts.size,1);
 await bundle.loadModules();
 assert.equal(rows.used.cuts,null);
 assert.equal(bundle.present('unused'),true);
 assert.deepEqual(bundle.payload().breeds.item,Uint8Array.of(1));
});
test('opening verified startup packets indexes resource rows without allocating per-object key arrays',async()=>{
 const name='stock.bin',f=setupV2({[name]:Buffer.from([11,22,33,44])});
 const rows=Array.from({length:32},(_,rowIndex)=>({rowIndex,encoded:{$nativeBytes:[name,rowIndex%4,1]}}));
 const packet={rows};f.replace(f.entries[0],packet);
 const keys=Object.keys;let arrays=0,bundle;
 Object.keys=function(value){
  if(value&&(Object.hasOwn(value,'rowIndex')||Object.hasOwn(value,'$nativeBytes')))arrays++;
  return keys(value);
 };
 try{bundle=await openNativeApplicationBundle(f.options);}finally{Object.keys=keys;}
 await bundle.loadModules();
 const restored=bundle.payload().breeds.rows;
 for(const [index,row] of restored.entries()){
  assert.equal(row.encoded[0],[11,22,33,44][index%4]);
  assert.equal(row.encoded,restored[index%4].encoded);
 }
 assert.equal(arrays,0,'32 parsed resource rows and 32 validated reference objects');
});
test('startup reference collection ignores inherited enumerable fields without reading them',async()=>{
 const f=setupV2({'room.bin':Buffer.from([73])});
 f.replace(f.entries[0],{fixtureResource:{encoded:{$nativeBytes:['room.bin',0,1]}}});
 const inherited={get inheritedField(){assert.fail('inherited field must not be visited');}};
 // Limit the prototype change to this parsed row and its marker.
 const parse=JSON.parse;
 JSON.parse=function(...args){
  const value=Reflect.apply(parse,this,args);
  if(value?.fixtureResource){
   Object.setPrototypeOf(value.fixtureResource,inherited);
   Object.setPrototypeOf(value.fixtureResource.encoded,inherited);
  }
  return value;
 };
 let bundle;
 try{bundle=await openNativeApplicationBundle(f.options);}finally{JSON.parse=parse;}
 await bundle.loadModules();assert.deepEqual(bundle.payload().breeds.fixtureResource.encoded,Uint8Array.of(73));
});
test('startup reference collection rejects extra JSON keys including an own __proto__ property',async()=>{
 const f=setupV2({'room.bin':Buffer.from([11])});
 f.replace(f.entries[0],{encoded:{$nativeBytes:['room.bin',0,1],['__proto__']:null}});
 await assert.rejects(openNativeApplicationBundle(f.options),/Missing native application resource bytes/);
});

test('startup hands off the verified Case skin only from a spent single-owner suitcase',async t=>{
 const bytes=Buffer.from([66,77,1,2,3]),sha=createHash('sha256').update(bytes).digest('hex');
 const {createCasePacketReader}=await import('../../web/petz/native-case-resources.js');
 const resources=createFixedNativeResourceProvider({inventory:[],scope:'case-startup-resources',label:'Case fixture'});
 const create=createCasePacketReader(resources.fromPayload,{size:bytes.length,sha256:sha});
 let watched=null,copies=0;
 const clone=structuredClone;
 t.mock.method(globalThis,'structuredClone',(value,...args)=>{
  if(watched&&value?.files?.[0]?.encoded===watched)copies++;
  return clone(value,...args);
 });
 for(const mode of ['borrowed','aliased','spent']){
  const f=setupV2({'@suitcase':bytes}),row={path:'Skinz/Default.bmp',size:5,sha256:sha,encoded:{$nativeBytes:['@suitcase',0,5,1]}};
  f.replace(f.entries.find(entry=>entry.key==='suitcase'),{version:1,scope:'case-startup-resources',modules:[],files:[row]});
  if(mode==='aliased')f.replace(f.entries[0],row);
  const payload=await loadNativeApplicationPayload(f.options),suitcase=payload.suitcase,file=suitcase.files[0];
  if(mode!=='borrowed')spendNativeApplicationPacket(suitcase);
  watched=file.encoded;
  if(mode==='aliased')assert.equal(watched,payload.breeds.encoded);
  watched[0]^=1;
  await assert.rejects(create({payload:suitcase}),/exact original Default.bmp/);
  assert.equal(file.encoded,watched,'failed validation leaves the skin available for retry');
  watched[0]^=1;copies=0;
  const provider=await create({payload:suitcase});
  assert.equal(copies,mode==='spent'?0:1,mode);
  assert.equal(file.encoded,mode==='spent'?null:watched);
  if(mode!=='spent')watched.fill(0);
  provider.getFileBytes(file.path).fill(0);
  assert.deepEqual(provider.getFileBytes(file.path),Uint8Array.from(bytes));
 }
});
test('dense packet rows restore their verified bytes without enumerating index strings',async t=>{
 const body=Buffer.from([21,34]),hash=createHash('sha256').update(body).digest('hex'),f=setupV2({resource:body});
 const rows=Array.from({length:128},(_,index)=>({rowIndex:index,sha256:hash,encoded:{$nativeBytes:['resource',0,2,1]}}));
 f.replace(f.entries[0],{rows});
 const originalKeys=Object.keys;
 let enumeratedIndices=0;
 t.mock.method(Object,'keys',value=>{
  const result=originalKeys(value);
  if(Array.isArray(value)&&value[0]?.rowIndex===0)enumeratedIndices+=result.length;
  return result;
 });
 const bundle=await openNativeApplicationBundle(f.options);
 const partial=bundle.payload({partial:true}).breeds.rows;
 assert.deepEqual(partial.at(-1).encoded,{$nativeBytes:['resource',0,2,1]});
 await bundle.loadModules(['resource']);
 const restored=bundle.payload().breeds.rows;
 assert.equal(restored,partial);
 assert.deepEqual(restored.map(row=>row.rowIndex),rows.map(row=>row.rowIndex));
 assert.deepEqual(restored[0].encoded,Uint8Array.from(body));
 assert.ok(restored.every(row=>row.encoded===restored[0].encoded));
 assert.equal(nativeApplicationBytesProof(restored[0].encoded),hash);
 assert.equal(enumeratedIndices,0);
});
test('a deferred room packet failure stops its paired transfer and preserves the caller',async()=>{
 for(const failure of ['packet length','data length','wrong scene']){
  const f=setupV2({room:Buffer.from([30,31,32])}),owner=new AbortController();
  const failData=failure==='data length',wrongScene=failure==='wrong scene';
  f.replace(f.entries[0],{packets:{[wrongScene?'beach':'wildWest']:{}},files:[]});
  const scene={key:'wildWest',base:'/bundle/',packet:f.entries[0],bytes:f.manifest.bytes.files[0]};
  const fetch=f.options.fetchImpl,started=Promise.withResolvers(),release=Promise.withResolvers();
  const transfers=new Map(),bad=failData?scene.bytes.file:scene.packet.file;
  f.options.signal=owner.signal;f.options.cacheStorage=null;
  f.options.onProgress=event=>{if(wrongScene&&event.file===scene.key&&event.completed)setImmediate(release.resolve);};
  f.options.fetchImpl=async(url,options)=>{
   const name=url.slice(scene.base.length);transfers.set(name,options.signal);
   if(transfers.size===2)started.resolve();
   await started.promise;
   if(name===bad)return wrongScene?fetch(url,options):{ok:true,arrayBuffer:async()=>new ArrayBuffer(0)};
   await release.promise;return fetch(url,options);
  };
  try{
   await assert.rejects(loadNativeApplicationScene(scene,f.options),error=>{
    assert.match(error.message,wrongScene?/Invalid native application scene packet/:/size mismatch: wildWest/);
    assert.equal(transfers.get(failData?scene.packet.file:scene.bytes.file).reason,error);
    return true;
   });
   assert.equal(owner.signal.aborted,false);
  }finally{owner.abort();release.resolve();}
 }
});
test('a deferred room restores shared byte ranges inside nested row arrays',async()=>{
 const source=Buffer.from([30,31,32]),f=setupV2({room:source});
 const marker=()=>({$nativeBytes:[1,2]});
 f.replace(f.entries[0],{packets:{wildWest:{rows:[[marker(),null],[marker()]]}},files:[]});
 const scene={key:'wildWest',base:'/bundle/',packet:f.entries[0],bytes:f.manifest.bytes.files[0]};
 const {packets}=await loadNativeApplicationScene(scene,f.options);
 const [first,second]=packets.wildWest.rows;
 assert.deepEqual(first,[Uint8Array.of(31,32),null]);
 assert.equal(first[0],second[0]);
});
test('deferred room restoration visits own fields without allocating row or marker key arrays',async t=>{
 const f=setupV2({room:Buffer.from([71])});
 const rows=Array.from({length:64},(_,rowIndex)=>({rowIndex,art:{$nativeBytes:[0,1]}}));
 f.replace(f.entries[0],{packets:{wildWest:{rows}},files:[]});
 const scene={key:'wildWest',base:'/bundle/',packet:f.entries[0],bytes:f.manifest.bytes.files[0]};
 const keys=Object.keys;let enumerations=0;
 t.mock.method(Object,'keys',value=>{
  if(value&&(Object.hasOwn(value,'rowIndex')||Object.hasOwn(value,'$nativeBytes')))enumerations++;
  return keys(value);
 });
 const result=await loadNativeApplicationScene(scene,f.options);
 const output=result.packets.wildWest.rows;
 assert.equal(output.length,64);assert.equal(output[0].art[0],71);
 assert.ok(output.every((row,i)=>row.rowIndex===i&&row.art===output[0].art));
 assert.equal(enumerations,0);
});
test('deferred room rejects byte references with an extra own field',async()=>{
 const source=Buffer.from([71]),f=setupV2({room:source});
 f.replace(f.entries[0],{packets:{wildWest:{art:{$nativeBytes:[0,1],unexpected:null}}},files:[]});
 const scene={key:'wildWest',base:'/bundle/',packet:f.entries[0],bytes:f.manifest.bytes.files[0]};
 await assert.rejects(loadNativeApplicationScene(scene,f.options),/Missing native application resource bytes/);
});
test('deferred room keeps a verified whole buffer and isolates overlapping subranges',async()=>{
 const source=Uint8Array.of(10,20,30,40),f=setupV2({room:source});
 const marker=(offset,length)=>({$nativeBytes:[offset,length]});
 const rows=[{art:marker(0,4)},{art:marker(1,2)},{art:marker(0,4)}];
 f.replace(f.entries[0],{packets:{wildWest:{rows}},files:[]});
 const scene={key:'wildWest',base:'/bundle/',packet:f.entries[0],bytes:f.manifest.bytes.files[0]};
 const fetch=f.options.fetchImpl;
 f.options.cacheStorage=null;
 f.options.fetchImpl=(url,options)=>url===scene.base+scene.bytes.file?
  {ok:true,arrayBuffer:async()=>source.buffer}:fetch(url,options);
 const {packets}=await loadNativeApplicationScene(scene,f.options);
 const [whole,part,again]=packets.wildWest.rows.map(row=>row.art);
 assert.equal(whole.buffer,source.buffer);
 assert.equal(again,whole);
 assert.notEqual(part.buffer,whole.buffer);
 whole.fill(0);
 assert.deepEqual(part,Uint8Array.of(20,30));
});
test('a v2 bundle restores each reference from its named byte file, the whole file without a copy',async()=>{
 const room=Buffer.from(Array.from({length:600},(_,i)=>i%251)),toy=Buffer.from(Array.from({length:300},(_,i)=>(i*7)%253)),f=setupV2({'Area/Room.env':room,'Toyz/Ball.toy':toy});
 const hash=createHash('sha256').update(room.subarray(100,300)).digest('hex');
 f.replace(f.entries[0],{modules:[{sha256:hash,encoded:{$nativeBytes:['Area/Room.env',100,200,1]}},{sha256:'other',encoded:{$nativeBytes:['Toyz/Ball.toy',5,10]}}]});
 f.replace(f.entries[1],[{path:'a',encoded:{$nativeBytes:['Area/Room.env',0,600]}},{path:'b',encoded:{$nativeBytes:['Toyz/Ball.toy',0,300]}},{sha256:hash,encoded:{$nativeBytes:['Area/Room.env',100,200,1]}}]);
 const events=[];f.options.onProgress=event=>events.push(event);
 const payload=await loadNativeApplicationPayload(f.options);
 assert.deepEqual(payload.breeds.modules[0].encoded,new Uint8Array(room.subarray(100,300)));assert.deepEqual(payload.breeds.modules[1].encoded,new Uint8Array(toy.subarray(5,15)));
 assert.deepEqual(payload.case[0].encoded,new Uint8Array(room));assert.deepEqual(payload.case[1].encoded,new Uint8Array(toy));assert.equal(payload.case[2].encoded,payload.breeds.modules[0].encoded);
 for(const bytes of [payload.breeds.modules[0].encoded,payload.breeds.modules[1].encoded,payload.case[0].encoded,payload.case[1].encoded]){assert.equal(bytes.byteOffset,0);assert.equal(bytes.buffer.byteLength,bytes.length);}
 assert.equal(takeNativeApplicationBytes(payload.case[0],'encoded').length,600);assert.equal(takeNativeApplicationBytes(payload.case[2],'encoded'),null);
 const order=f.requests.map(url=>url.slice('/bundle/'.length)),at=name=>order.indexOf(name);
 assert.ok(f.entries.every(entry=>f.manifest.bytes.files.every(row=>at(entry.file)<at(row.file))),'every packet is requested before the byte files');
 const total=f.manifest.strings.size+900+f.entries.reduce((sum,entry)=>sum+entry.size,0),last=events.at(-1);
 assert.ok(events.every(event=>event.bytes.total===total&&event.files.count===28));assert.equal(last.bytes.loaded,total);assert.equal(events.filter(event=>event.stage==='verify'&&event.file==='bytes'&&event.completed).length,2);
 for(let i=1;i<events.length;i++)assert.ok(events[i].bytes.loaded>=events[i-1].bytes.loaded&&events[i].files.done>=events[i-1].files.done);
});
test('byte-range lookup releases each record once its last packet reference is attached or discarded',async t=>{
 const f=setupV2({first:Buffer.from([20,21,22]),later:Buffer.from([30,31])});
 const ref=(name,offset)=>({$nativeBytes:[name,offset,1]});
 f.replace(f.entries[0],{used:ref('first',0),discarded:ref('first',1),shared:ref('first',2)});
 f.replace(f.entries[1],{alias:ref('first',2),future:ref('later',0)});
 const set=Map.prototype.set;
 let ranges;
 t.mock.method(Map.prototype,'set',function(key,record){
  if(key==='0:1:first'&&record?.restored===0)ranges=this;
  return set.call(this,key,record);
 });
 const bundle=await openNativeApplicationBundle(f.options),payload=bundle.payload({partial:true});
 assert.equal(ranges.size,4);
 payload.breeds.discarded=bundle.discard(payload.breeds.discarded);
 assert.equal(ranges.size,3);
 await bundle.loadModules(['first']);
 bundle.attach(payload.breeds);
 assert.deepEqual([...payload.breeds.used],[20]);
 assert.deepEqual([...ranges.keys()].sort(),['0:1:later','2:1:first']);
 bundle.attach(payload.case);
 assert.equal(payload.breeds.shared,payload.case.alias);
 assert.equal(ranges.size,1);
 await bundle.loadModules(['later']);bundle.attach(payload.case);
 assert.deepEqual([...payload.case.future],[30]);assert.equal(ranges.size,0);
 assert.equal(bundle.payload().breeds.discarded,null);
});

test('repeated checked ranges need no second set of string keys for byte-file cuts',async()=>{
 const name='Toyz/Repeated.toy',source=Buffer.alloc(32,7),f=setupV2({[name]:source});
 const digest=createHash('sha256').update(source.subarray(0,1)).digest('hex');
 const rows=Array.from(source,(_,offset)=>({sha256:digest,encoded:{$nativeBytes:[name,offset,1,1]}}));
 f.replace(f.entries[0],rows);
 const add=Set.prototype.add,prefix='#'+digest+':1@';let offsetKeys=0,bundle;
 try{
  Set.prototype.add=function(key){
   if(typeof key==='string'&&key.startsWith(prefix))offsetKeys++;
   return add.call(this,key);
  };
  bundle=await openNativeApplicationBundle(f.options);
 }finally{Set.prototype.add=add;}
 const payload=bundle.payload({partial:true});
 bundle.discard(payload.breeds[0]);
 await bundle.loadModules([name]);
 bundle.attach(payload.breeds);
 assert.equal(payload.breeds[0].encoded,null);
 const saved=payload.breeds[1].encoded;
 assert.deepEqual(saved,Uint8Array.of(7));
 assert.equal(saved.buffer.byteLength,1);
 assert.ok(payload.breeds.slice(1).every(row=>row.encoded===saved));
 assert.equal(offsetKeys,0);
});

test('a v2 bundle rejects invalid byte files and references before or without partial payloads',async()=>{
 const body=Buffer.from([1,2,3,4,5,6,7,8]);
 for(const change of[b=>b.size++,b=>b.files=[],b=>b.files[0].file='x.bin',b=>delete b.files[0].name,b=>b.files[0].name='',b=>{b.files.push({...b.files[0]});b.size+=b.files[0].size;},b=>delete b.files]){
  const f=setupV2({a:body});change(f.manifest.bytes);await assert.rejects(loadNativeApplicationPayload(f.options),/Invalid native application byte table/);assert.deepEqual(f.requests,['/bundle/manifest.json']);
 }
 for(const marker of[['a',6,3],['a',-1,2],['a',0,0],['b',0,1],['a',0],[0,1],['a',0.5,1],['a',0,1,2],['a',0,1,1,1],'a:0:1']){
  const f=setupV2({a:body});f.replace(f.entries[1],{encoded:{$nativeBytes:marker}});await assert.rejects(loadNativeApplicationPayload(f.options),/Missing native application resource bytes/);
 }
 const f=setupV2({a:body});f.replace(f.entries[1],{encoded:{$nativeBytes:['a',0,1],other:1}});await assert.rejects(loadNativeApplicationPayload(f.options),/Missing native application resource bytes/);
 const g=setupV2({a:body});g.replace(g.entries[1],{encoded:{$nativeBytes:['a',2,3]}});g.bodies.set('/bundle/'+g.manifest.bytes.files[0].file,Buffer.alloc(8));await assert.rejects(loadNativeApplicationPayload(g.options),/checksum mismatch: bytes/);
 const h=setupV2({});h.replace(h.entries[1],{encoded:{$nativeBytes:['a',0,1]}});await assert.rejects(loadNativeApplicationPayload(h.options),/Missing native application resource bytes/);
});
test('v2 byte files load on a bounded number of connections and within the in-flight byte bound',async()=>{
 const files={};for(let i=0;i<23;i++)files['m'+i]=Buffer.from(Array.from({length:40+i},(_,n)=>(n+i)%251));
 const f=setupV2(files),names=new Set(f.manifest.bytes.files.map(row=>'/bundle/'+row.file)),fetch=f.options.fetchImpl;let active=0,peak=0;
 f.replace(f.entries[0],f.manifest.bytes.files.map(row=>({encoded:{$nativeBytes:[row.name,1,row.size-1]}})));
 f.options.fetchImpl=async(url,options)=>{if(!names.has(url))return fetch(url,options);active++;peak=Math.max(peak,active);await turn();await turn();const response=await fetch(url,options);active--;return response;};
 const payload=await loadNativeApplicationPayload(f.options);
 assert.equal(peak,4);assert.equal(payload.breeds.length,23);payload.breeds.forEach((row,i)=>assert.deepEqual(row.encoded,new Uint8Array(files['m'+i].subarray(1))));
 assert.equal(f.requests.filter(url=>names.has(url)).length,23);
});
for(const form of [false,true])test(`v2 byte admission budgets live packet and reconstructed buffers: ${form?'JPEG XL':'plain'}`,async()=>{
 const f=setupV2({first:Buffer.from([1]),second:Buffer.from([2])}),owner=new AbortController(),started=[];
 // Advertise large files without allocating them: the transport remains pending until cancellation.
 for(const part of f.manifest.bytes.files){
  part.size=20*1024*1024;
  if(form){part.jxl={file:part.file,sha256:part.sha256,size:16*1024*1024};delete part.file;}
 }
 f.manifest.bytes.size=40*1024*1024;
 f.replace(f.entries[0],f.manifest.bytes.files.map(part=>({encoded:{$nativeBytes:[part.name,0,1]}})));
 const fetch=f.options.fetchImpl;
 f.options.signal=owner.signal;f.options.cacheStorage=null;
 f.options.fetchImpl=(url,options)=>{
  if(!url.endsWith('.bin'))return fetch(url,options);
  started.push(url);
  return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
 };
 const bundle=await openNativeApplicationBundle(f.options),reason=Error('stop pending byte admission');
 const pending=bundle.loadModules(),failure=assert.rejects(pending,error=>error===reason);
 try{
  await turn();await turn();
  assert.equal(started.length,form?1:2,'two reconstructed files fit, but their compressed packets exceed the 48 MiB budget');
 }finally{owner.abort(reason);await failure;await turn();}
});

test('the v2 cache replaces the v1 cache: old cache deleted, files marked, a second visit hashes nothing and asks the network for nothing',async()=>{
 const body=Buffer.from(Array.from({length:500},(_,i)=>i%7)),f=setupV2({'Area/Room.env':body}),c=packetCacheFixture();f.options.cacheStorage=c.storage;
 f.replace(f.entries[0],{encoded:{$nativeBytes:['Area/Room.env',0,500]}});
 await loadNativeApplicationPayload(f.options);
 assert.deepEqual(c.removed,['petz-native-application-packets-v1']);assert.equal(c.rows.size,27);
 assert.ok(f.requests.slice(1).every(url=>url.endsWith('?nostore')),'while the loader keeps its own copy, files are asked for as ?nostore');
 for(const [url,headers] of c.marks)assert.equal(new Headers(headers).get('X-Petz-Verified-Sha256'),/([a-f0-9]{64})\.(?:json|bin)$/.exec(url)[1]);
 f.requests.length=0;let digests=0;f.options.cryptoImpl={subtle:{digest(...args){digests++;return webcrypto.subtle.digest(...args);}}};
 const payload=await loadNativeApplicationPayload(f.options);assert.deepEqual(f.requests,['/bundle/manifest.json']);assert.equal(digests,0);assert.deepEqual(payload.breeds.encoded,new Uint8Array(body));
 f.options.verifyStored=true;await loadNativeApplicationPayload(f.options);assert.equal(digests,27);assert.deepEqual(f.requests,['/bundle/manifest.json','/bundle/manifest.json']);
});
test('without a working cache files are asked for by their plain names, and after a failed write the rest are too',async()=>{
 const f=setup();await loadNativeApplicationPayload(f.options);assert.ok(f.requests.every(url=>!url.includes('?')));
 const g=setup(),c=packetCacheFixture();g.options.cacheStorage=c.storage;let puts=0;const put=c.cache.put;
 c.cache.put=async(...args)=>{if(++puts===1)throw new DOMException('no room','QuotaExceededError');return put(...args);};
 await loadNativeApplicationPayload(g.options);const packets=g.requests.slice(1);
 assert.ok(packets.slice(0,1).every(url=>url.endsWith('?nostore')));assert.ok(packets.slice(4).every(url=>!url.includes('?')),'later files can be kept by the HTTP cache');
});
test('the builder mark on a v2 reference becomes the proof of that array and of nothing else',async()=>{
 const body=Buffer.from(Array.from({length:400},(_,i)=>i%13)),f=setupV2({'Area/Room.env':body}),hash=createHash('sha256').update(body.subarray(10,110)).digest('hex');
 f.replace(f.entries[0],{modules:[{sha256:hash,encoded:{$nativeBytes:['Area/Room.env',10,100,1]}},{sha256:hash,encoded:{$nativeBytes:['Area/Room.env',200,100]}},{encoded:{$nativeBytes:['Area/Room.env',120,50,1]}},{sha256:hash,other:{$nativeBytes:['Area/Room.env',300,50,1]}}],text:{sha256:hash,encoded:'AAAA'}});
 const payload=await loadNativeApplicationPayload(f.options),[marked,unmarked,nameless,elsewhere]=payload.breeds.modules;
 assert.equal(nativeApplicationBytesProof(marked.encoded),hash);assert.equal(nativeApplicationBytesProof(unmarked.encoded),undefined);
 assert.equal(nativeApplicationBytesProof(nameless.encoded),undefined);assert.equal(nativeApplicationBytesProof(elsewhere.other),undefined);
 assert.equal(nativeApplicationBytesProof(marked.encoded.slice()),undefined);assert.equal(nativeApplicationBytesProof(structuredClone(marked.encoded)),undefined);
 assert.equal(nativeApplicationBytesProof('AAAA'),undefined);assert.equal(nativeApplicationBytesProof(null),undefined);
});
test('a resource reader skips its second SHA-256 only for an array whose proof is the digest it expects',async()=>{
 const body=Buffer.from(Array.from({length:900},(_,i)=>(i*5)%251)),piece=body.subarray(100,500),hash=createHash('sha256').update(piece).digest('hex'),module={container:'Area/Room.env',size:900,sha256:createHash('sha256').update(body).digest('hex')};
 const row={type:'BMP',name:'ROOM',language:'1033',offset:100,size:400,sha256:hash},inventory=[{...module,resources:[row]}],provider=createFixedNativeResourceProvider({inventory,scope:'test-scope',label:'Test resources',endpoint:'/unused'});
 const load=async reference=>{const f=setupV2({'Area/Room.env':body});f.replace(f.entries[0],{version:1,scope:'test-scope',modules:[{...module,resources:[{...row,encoded:{$nativeBytes:reference}}]}]});return (await loadNativeApplicationPayload(f.options)).breeds;};
 const subtle=globalThis.crypto.subtle,real=subtle.digest;let digests=0;subtle.digest=function(...args){digests++;return real.apply(this,args);};
 try{
  const read=async(reader,reference)=>{const payload=await load(reference);digests=0;return reader.fromPayload({payload});};
  const proven=await read(provider,['Area/Room.env',100,400,1]);assert.equal(digests,0);assert.equal(proven.diagnostics().sourceBytes,400);
  await read(provider,['Area/Room.env',100,400]);assert.equal(digests,1,'no mark, so the reader hashes');
  // Other bytes of the same size under the same row: the proof is of the row's digest only when the builder marked it,
  // and a reader that expects another digest hashes and refuses.
  await assert.rejects(read(provider,['Area/Room.env',101,400]),/resource SHA-256 mismatch/);assert.equal(digests,1);
  const other=createFixedNativeResourceProvider({inventory:[{...module,resources:[{...row,sha256:'0'.repeat(64)}]}],scope:'test-scope',label:'Test resources',endpoint:'/unused'});
  await assert.rejects(read(other,['Area/Room.env',100,400,1]),/resource inventory mismatch/);
 }finally{subtle.digest=real;}
});
test('equal marked resources of different v2 byte files are one array, as one range of the v1 table was',async()=>{
 const sound=Buffer.from(Array.from({length:300},(_,i)=>(i*3)%241)),room=Buffer.concat([Buffer.alloc(50,1),sound,Buffer.alloc(20,2)]),toy=Buffer.concat([Buffer.alloc(7,3),sound]),f=setupV2({'Area/Room.env':room,'Toyz':toy,'Petz 5 Snd.dll':sound}),hash=createHash('sha256').update(sound).digest('hex');
 f.replace(f.entries[0],{modules:[{sha256:hash,encoded:{$nativeBytes:['Area/Room.env',50,300,1]}},{sha256:hash,encoded:{$nativeBytes:['Toyz',7,300,1]}}]});
 f.replace(f.entries[1],{modules:[{sha256:hash,encoded:{$nativeBytes:['Petz 5 Snd.dll',0,300,1]}},{sha256:hash,encoded:{$nativeBytes:['Petz 5 Snd.dll',0,300]}}],file:{path:'x',encoded:{$nativeBytes:['Petz 5 Snd.dll',0,300]}}});
 const payload=await loadNativeApplicationPayload(f.options),[inRoom,inToy]=payload.breeds.modules,[inLibrary,unmarked]=payload.case.modules;
 assert.deepEqual(inRoom.encoded,new Uint8Array(sound));assert.equal(inRoom.encoded,inToy.encoded);assert.equal(inRoom.encoded,inLibrary.encoded);
 assert.equal(nativeApplicationBytesProof(inRoom.encoded),hash);assert.equal(takeNativeApplicationBytes(inRoom,'encoded'),null,'shared, so not handed over');
 // Without the mark a reference is its range of its file: the same array for the same range, another for another file.
 assert.deepEqual(unmarked.encoded,new Uint8Array(sound));assert.notEqual(unmarked.encoded,inRoom.encoded);assert.equal(unmarked.encoded,payload.case.file.encoded);
});
// Loading in steps (for loading on demand): open, then byte files by name, each once.
test('an opened v2 bundle loads byte files by name once each, knows which are present and restores per file',async()=>{
 const room=Buffer.from(Array.from({length:500},(_,i)=>i%199)),toy=Buffer.from(Array.from({length:400},(_,i)=>(i*11)%197)),sound=toy.subarray(100,300),f=setupV2({'Area/Room.env':room,'Toyz/Ball.toy':toy,'Petz 5 Snd.dll':sound}),hash=createHash('sha256').update(sound).digest('hex');
 f.manifest.modules={'Area/Room.env':['Area/Room.env',0,500,'r'],'Toyz/Ball.toy':['Toyz/Ball.toy',0,400,'t']};f.manifest.entries[0].refers=['Area/Room.env','Toyz/Ball.toy'];
 f.replace(f.entries[0],{rows:[{sha256:'x',encoded:{$nativeBytes:['Area/Room.env',10,50]}},{sha256:hash,encoded:{$nativeBytes:['Toyz/Ball.toy',100,200,1]}}]});
 f.replace(f.entries[1],{files:[{path:'room',encoded:{$nativeBytes:['Area/Room.env',0,500]}},{path:'toy',encoded:{$nativeBytes:['Toyz/Ball.toy',0,400]}}],sound:{sha256:hash,encoded:{$nativeBytes:['Petz 5 Snd.dll',0,200,1]}}});
 const bundle=await openNativeApplicationBundle(f.options),bytes=name=>f.requests.filter(url=>url==='/bundle/'+f.manifest.bytes.files.find(row=>row.name===name).file).length;
 assert.equal(f.requests.length,27,'the manifest, the strings and every packet, no byte file');assert.equal(bundle.format,'petz-native-application-v2');
 assert.deepEqual(bundle.files.map(row=>row.name),['Area/Room.env','Toyz/Ball.toy','Petz 5 Snd.dll']);assert.deepEqual(bundle.modules['Toyz/Ball.toy'],['Toyz/Ball.toy',0,400,'t']);assert.deepEqual(bundle.refers.breeds,['Area/Room.env','Toyz/Ball.toy']);assert.deepEqual(bundle.refers.case,[]);
 assert.equal(bundle.present('Area/Room.env'),false);assert.throws(()=>bundle.payload(),/not loaded/);assert.throws(()=>bundle.loadModules(['Area/Other.env']),/Unknown native application byte file/);
 const first=bundle.loadModules(['Area/Room.env']),again=bundle.loadModules(['Area/Room.env']);await Promise.all([first,again]);await bundle.loadModules(['Area/Room.env']);
 assert.equal(bytes('Area/Room.env'),1);assert.equal(bundle.present('Area/Room.env'),true);assert.equal(bundle.present('Toyz/Ball.toy'),false);assert.equal(bytes('Toyz/Ball.toy'),0);
 const payload=bundle.payload({partial:true});
 assert.deepEqual(payload.breeds.rows[0].encoded,new Uint8Array(room.subarray(10,60)));assert.deepEqual(payload.case.files[0].encoded,new Uint8Array(room));
 assert.deepEqual(payload.breeds.rows[1].encoded,{$nativeBytes:['Toyz/Ball.toy',100,200,1]},'a reference into an absent file stays a reference');assert.deepEqual(payload.case.files[1].encoded,{$nativeBytes:['Toyz/Ball.toy',0,400]});
 // The sound of the library is the toy's sound (same marked content): either file brings the one array.
 await bundle.loadModules(['Petz 5 Snd.dll']);assert.equal(bundle.attach(payload.case.sound),payload.case.sound);assert.deepEqual(payload.case.sound.encoded,new Uint8Array(sound));
 bundle.attach(payload.breeds.rows[1]);assert.equal(payload.breeds.rows[1].encoded,payload.case.sound.encoded);assert.equal(nativeApplicationBytesProof(payload.case.sound.encoded),hash);
 await bundle.loadModules();assert.equal(bytes('Toyz/Ball.toy'),1);assert.equal(bytes('Area/Room.env'),1);assert.ok(bundle.files.every(row=>bundle.present(row.name)));
 const whole=bundle.payload();assert.equal(whole,payload);assert.deepEqual(payload.case.files[1].encoded,new Uint8Array(toy));assert.equal(payload.breeds.rows[0].encoded.length,50);
 assert.equal(bundle.payload().case.files[0].encoded,payload.case.files[0].encoded,'restoring again changes nothing');
});
test('a byte file that failed can be asked for again; a v1 bundle loads as one table',async()=>{
 const body=Buffer.from(Array.from({length:300},(_,i)=>i%97)),f=setupV2({a:body}),fetch=f.options.fetchImpl,file='/bundle/'+f.manifest.bytes.files[0].file;let fail=true;
 f.replace(f.entries[0],{encoded:{$nativeBytes:['a',5,20]}});
 f.options.fetchImpl=async(url,options)=>{if(url===file&&fail)return{ok:false,status:404};return fetch(url,options);};
 const bundle=await openNativeApplicationBundle(f.options);await assert.rejects(bundle.loadModules(['a']),/404/);assert.equal(bundle.present('a'),false);
 fail=false;await bundle.loadModules(['a']);assert.equal(bundle.present('a'),true);assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(body.subarray(5,25)));
 const g=setup(),table=Buffer.from([9,8,7,6,5]),hash=createHash('sha256').update(table).digest('hex');g.manifest.bytes={file:hash+'.bin',sha256:hash,size:5};g.bodies.set('/bundle/'+hash+'.bin',table);
 const old=await openNativeApplicationBundle(g.options);assert.equal(old.present('anything'),false);assert.deepEqual(old.files,[]);await old.loadModules(['ignored']);assert.equal(old.present('anything'),true);assert.deepEqual(Object.keys(old.payload()).sort(),keys.slice().sort());
});
test('resident room resources release their transfer records and retain the cache receipt',async()=>{
 const room='Area/Room.env';
 for(const stored of [true,false]){
  const f=setupV2({[room]:Buffer.alloc(31,5)});
  f.options.cacheStorage=stored?packetCacheFixture().storage:null;
  const bundle=await openNativeApplicationBundle(f.options);
  const set=Map.prototype.set;
  let inFlight,records=0;
  Map.prototype.set=function(key,value){
   if(key===room&&value?.promise instanceof Promise){inFlight=this;records++;}
   return set.call(this,key,value);
  };
  try{
   await Promise.all([bundle.loadModules([room]),bundle.loadModules([room])]);
   assert.equal(bundle.present(room),true);
   const requests=f.requests.length;
   assert.equal(await bundle.prefetch([room,room],{confirmStorage:true}),stored);
   await bundle.loadModules([room]);
   assert.equal(f.requests.length,requests);
   assert.equal(records,1,'concurrent callers share the transfer');
   assert.equal(inFlight.has(room),false,'resident resource still owns a settled transfer record');
  }finally{Map.prototype.set=set;}
 }
});

test('an open bundle prefetches byte files without cutting them, and forgets references it is told to discard',async()=>{
 const room=Buffer.from(Array.from({length:500},(_,i)=>i%199)),toy=Buffer.from(Array.from({length:400},(_,i)=>(i*11)%197)),f=setupV2({'Area/Room.env':room,'Toyz/Ball.toy':toy});
 f.replace(f.entries[0],{rows:[{encoded:{$nativeBytes:['Area/Room.env',10,50]}},{encoded:{$nativeBytes:['Toyz/Ball.toy',0,400]}}]});
 f.replace(f.entries[1],{files:[{path:'room',encoded:{$nativeBytes:['Area/Room.env',0,500]}},{path:'toy',encoded:{$nativeBytes:['Toyz/Ball.toy',0,400]}}]});
 const events=[];f.options.onProgress=event=>events.push(event);
 const bundle=await openNativeApplicationBundle(f.options),bytes=name=>f.requests.filter(url=>url==='/bundle/'+f.manifest.bytes.files.find(row=>row.name===name).file).length,payload=bundle.payload({partial:true});
 await bundle.prefetch(['Area/Room.env']);assert.equal(bytes('Area/Room.env'),1);assert.equal(bundle.present('Area/Room.env'),false,'fetched and verified, not cut');
 assert.deepEqual(bundle.attach(payload.breeds.rows[0]).encoded,{$nativeBytes:['Area/Room.env',10,50]});
 // The room's mounted file will never be attached: discarded, it is null and stops counting.
 assert.equal(bundle.discard(payload.case.files[0]),payload.case.files[0]);assert.equal(payload.case.files[0].encoded,null);assert.equal(payload.case.files[0].path,'room');
 await bundle.loadModules(['Area/Room.env']);assert.equal(bytes('Area/Room.env'),2,'without a cache the file travels again');assert.equal(bundle.present('Area/Room.env'),true);
 bundle.attach(payload.breeds);assert.deepEqual(payload.breeds.rows[0].encoded,new Uint8Array(room.subarray(10,60)));
 // A file asked for by loadModules while its prefetch is on the way is cut as usual, from the one request.
 const ahead=bundle.prefetch(['Toyz/Ball.toy']),load=bundle.loadModules(['Toyz/Ball.toy']);await Promise.all([ahead,load]);assert.equal(bytes('Toyz/Ball.toy'),1);assert.equal(bundle.present('Toyz/Ball.toy'),true);
 // Two references to the toy's file: one discarded, the other is then the only holder and may take the array.
 bundle.discard(payload.breeds.rows[1]);assert.equal(payload.breeds.rows[1].encoded,null);
 const whole=bundle.payload();assert.equal(whole.case.files[0].encoded,null);assert.deepEqual(takeNativeApplicationBytes(whole.case.files[1],'encoded'),new Uint8Array(toy));
 assert.equal(Math.max(...events.map(event=>event.files.done)),events[0].files.count,'a file fetched twice is one finished file, including the completion event');
});
test('transfer sizes come from the server when it has them, for the files of this bundle only',async()=>{
 const f=setupV2({a:Buffer.from(Array.from({length:300},(_,i)=>i%97))}),fetch=f.options.fetchImpl,file=f.manifest.bytes.files[0].file;let answer={ok:false,status:404};
 f.options.fetchImpl=async(url,options)=>url==='/bundle/sizes.json'?answer:fetch(url,options);
 const bundle=await openNativeApplicationBundle(f.options);assert.equal(await bundle.sizes(),null,'a server without compression sidecars');
 answer={ok:true,json:async()=>({format:'petz-native-application-sizes-v1',coding:'br',files:{[file]:120,[f.entries[0].file]:1e9,['0'.repeat(64)+'.bin']:5,[f.entries[1].file]:'7'}})};
 assert.deepEqual(await bundle.sizes(),{coding:'br',files:{[file]:120}},'a size above the raw size, a file of another bundle and a non-number are left out');
 answer={ok:true,json:async()=>({format:'other',coding:'br',files:{}})};assert.equal(await bundle.sizes(),null);
});
test('a named load reports its own totals beside the bundle totals',async()=>{
 const room=Buffer.from(Array.from({length:500},(_,i)=>i%199)),toy=Buffer.from(Array.from({length:400},(_,i)=>(i*11)%197)),f=setupV2({'Area/Room.env':room,'Toyz/Ball.toy':toy}),all=[],own=[];
 f.replace(f.entries[0],{rows:[{encoded:{$nativeBytes:['Area/Room.env',10,50]}},{encoded:{$nativeBytes:['Toyz/Ball.toy',0,400]}}]});f.options.onProgress=event=>all.push(event);
 const bundle=await openNativeApplicationBundle(f.options),before=all.length;await bundle.loadModules(['Toyz/Ball.toy'],{onProgress:event=>own.push(event)});
 assert.ok(own.length>0&&own.every(event=>event.files.count===1&&event.bytes.total===400&&event.bytes.loaded<=400));assert.deepEqual(own.at(-1),{stage:'verify',file:'bytes',files:{done:1,count:1},bytes:{loaded:400,total:400}});
 assert.ok(all.length>before&&all.slice(before).every(event=>event.files.count===28&&event.bytes.total===all[0].bytes.total),'the bundle totals still count every file');
 const count=own.length;await bundle.loadModules(['Area/Room.env']);assert.equal(own.length,count,'a finished load is told nothing more');
});
test('an invalid room resource request leaves earlier files out of the next room download',async()=>{
 const room='Area/Unused.env',toy='Toyz/Ball.toy';
 const f=setupV2({[room]:Buffer.alloc(40,1),[toy]:Buffer.alloc(30,2)});
 const bundle=await openNativeApplicationBundle(f.options);
 const unused='/bundle/'+f.manifest.bytes.files[0].file;
 assert.throws(()=>bundle.loadModules([room,'Area/Missing.env']),/Unknown native application byte file/);
 await bundle.loadModules([toy]);
 assert.equal(bundle.present(toy),true);
 assert.equal(f.requests.filter(url=>url.split('?')[0]===unused).length,0);
 await bundle.loadModules([room]);
 assert.equal(bundle.present(room),true);
 assert.equal(f.requests.filter(url=>url.split('?')[0]===unused).length,1);
});

test('an invalid room request leaves an ongoing prefetch available for later admission',async()=>{
 const name='Area/Room.env',f=setupV2({[name]:Buffer.alloc(64,5)});
 f.replace(f.entries[0],{encoded:{$nativeBytes:[name,0,64]}});
 const url='/bundle/'+f.manifest.bytes.files[0].file,fetch=f.options.fetchImpl;
 let began,resume;
 const started=new Promise(resolve=>{began=resolve;}),proceed=new Promise(resolve=>{resume=resolve;});
 f.options.fetchImpl=async(path,options)=>{
  if(path.split('?')[0]===url){began();await proceed;}
  return fetch(path,options);
 };
 const bundle=await openNativeApplicationBundle(f.options),prefetch=bundle.prefetch([name]);
 try{
  await started;
  assert.throws(()=>bundle.loadModules([name,'Area/Missing.env']),/Unknown native application byte file/);
 }finally{resume();await prefetch;}
 assert.equal(bundle.present(name),false);
 await bundle.loadModules([name]);
 assert.equal(bundle.present(name),true);
 assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(64).fill(5));
});

test('named load keeps progress for a one-pass list of room resources',async()=>{
 const f=setupV2({'Area/Room.env':Buffer.alloc(30,1),'Toyz/Ball.toy':Buffer.alloc(40,2)});
 const bundle=await openNativeApplicationBundle(f.options),events=[];
 const names=new Set(['Toyz/Ball.toy','Area/Room.env']).values();
 await bundle.loadModules(names,{onProgress:event=>events.push(event)});
 assert.deepEqual(events.at(-1),{stage:'verify',file:'bytes',files:{done:2,count:2},bytes:{loaded:70,total:70}});
 assert.ok(events.every(e=>e.bytes.total===70&&e.files.count===2));
});

test('named load progress avoids allocating a filtered file list for every update',async()=>{
 const f=setupV2({'Area/Room.env':Buffer.alloc(30,1),'Toyz/Ball.toy':Buffer.alloc(40,2)});
 const bundle=await openNativeApplicationBundle(f.options),events=[];
 const filter=Array.prototype.filter;
 let allocated=0;
 Array.prototype.filter=function(...args){
  if(this.length===2&&this[0]?.name==='Area/Room.env'&&this[1]?.name==='Toyz/Ball.toy')allocated++;
  return filter.apply(this,args);
 };
 try{
  await bundle.loadModules(['Area/Room.env','Toyz/Ball.toy'],{onProgress:event=>events.push(event)});
 }finally{Array.prototype.filter=filter;}
 assert.deepEqual(events.at(-1).bytes,{loaded:70,total:70});
 assert.ok(events.some(e=>e.bytes.loaded>0&&e.bytes.loaded<70));
 assert.equal(allocated,0,'temporary file lists allocated while observing two streamed resources');
});

test('named progress reads a resident file once when following a room download',async()=>{
 const ready='Toyz/Resident.toy',room='Area/Visiting.env',outside='Toyz/Other.toy';
 const f=setupV2({[ready]:Buffer.alloc(7,1),[room]:Buffer.alloc(13,2),[outside]:Buffer.alloc(19,3)});
 const bundle=await openNativeApplicationBundle(f.options);
 await bundle.loadModules([ready]);
 const events=[],others=[],has=Set.prototype.has;
 let residentChecks=0;
 Set.prototype.has=function(entry){
  if(entry?.name===ready)residentChecks++;
  return has.call(this,entry);
 };
 try{
  await Promise.all([
   bundle.loadModules([ready,room,room],{onProgress:event=>events.push(event)}),
   bundle.loadModules([outside],{onProgress:event=>others.push(event)})
  ]);
 }finally{Set.prototype.has=has;}
 assert.ok(events.some(event=>event.files.done===1&&event.bytes.loaded===7));
 assert.ok(events.every(event=>event.files.count===3&&event.bytes.total===33));
 assert.deepEqual(events.at(-1).files,{done:3,count:3});
 assert.equal(events.at(-1).bytes.loaded,33);
 assert.ok(others.every(event=>event.files.count===1&&event.bytes.total===19));
 assert.deepEqual(others.at(-1).bytes,{loaded:19,total:19});
 assert.ok(residentChecks<=1,'completion lookups for an unchanged resident file: '+residentChecks);
});

test('a reader of a spent packet takes the arrays referred to once and copies the rest',async()=>{
 const body=Buffer.from(Array.from({length:900},(_,i)=>(i*5)%251)),piece=body.subarray(100,500),other=body.subarray(500,700),hash=createHash('sha256').update(piece).digest('hex'),otherHash=createHash('sha256').update(other).digest('hex'),module={container:'Area/Room.env',size:900,sha256:createHash('sha256').update(body).digest('hex')};
 const rows=[{type:'BMP',name:'ROOM',language:'1033',offset:100,size:400,sha256:hash},{type:'WAV',name:'SHARED',language:'1033',offset:500,size:200,sha256:otherHash}],provider=createFixedNativeResourceProvider({inventory:[{...module,resources:rows}],scope:'test-scope',label:'Test resources',endpoint:'/unused'});
 const load=async()=>{const f=setupV2({'Area/Room.env':body});f.replace(f.entries[0],{version:1,scope:'test-scope',modules:[{...module,resources:[{...rows[0],encoded:{$nativeBytes:['Area/Room.env',100,400,1]}},{...rows[1],encoded:{$nativeBytes:['Area/Room.env',500,200,1]}}]}]});f.replace(f.entries[1],{sound:{sha256:otherHash,encoded:{$nativeBytes:['Area/Room.env',500,200,1]}}});return loadNativeApplicationPayload(f.options);};
 // Not spent: the reader copies, the packet keeps its arrays.
 const kept=await load(),keptRows=kept.breeds.modules[0].resources,keptArray=keptRows[0].encoded;assert.equal(nativeApplicationPacketSpent(kept.breeds),false);
 assert.equal((await provider.fromPayload({payload:kept.breeds})).diagnostics().sourceBytes,600);assert.equal(keptRows[0].encoded,keptArray);assert.deepEqual(keptArray,new Uint8Array(piece));
 // Spent: the array referred to from this one row is taken (its row is cleared); the one another packet also holds stays.
 const owned=await load(),ownedRows=owned.breeds.modules[0].resources,shared=ownedRows[1].encoded;assert.equal(spendNativeApplicationPacket(owned.breeds),owned.breeds);assert.equal(nativeApplicationPacketSpent(owned.breeds),true);
 assert.equal((await provider.fromPayload({payload:owned.breeds})).diagnostics().sourceBytes,600);assert.equal(ownedRows[0].encoded,null,'taken, not copied');
 assert.equal(ownedRows[1].encoded,shared);assert.equal(owned.case.sound.encoded,shared);assert.deepEqual(shared,new Uint8Array(other));
 // A taken array is still checked: a row whose bytes are not the inventory's is refused.
 const wrong=createFixedNativeResourceProvider({inventory:[{...module,resources:[{...rows[0],sha256:otherHash},rows[1]]}],scope:'test-scope',label:'Test resources',endpoint:'/unused'}),bad=await load();
 bad.breeds.modules[0].resources[0].sha256=otherHash;spendNativeApplicationPacket(bad.breeds);await assert.rejects(wrong.fromPayload({payload:bad.breeds}),/resource SHA-256 mismatch/);
});

test('application sound preparation transfers only singly owned nested resources and preserves borrowed packets',async()=>{
 const {prepareNativeApplicationSounds}=await import('../../web/petz/native-sound-resources.js');
 const data=Buffer.from([11,22,33]),digest=bytes=>createHash('sha256').update(bytes).digest('hex');
 const row=(name,offset)=>({type:'WAV',name,language:'1033',size:1,offset,sha256:digest(data.subarray(offset,offset+1))});
 const shared=row('SHARED',1),privateRow=row('PRIVATE',0),last=row('LAST',2);
 const kinds={common:[privateRow,shared],dog:[shared,last]};
 const moduleFor=kind=>({container:kind+'.dll',size:data.length,sha256:digest(data)});
 for(const owned of [false,true]){
  const f=setupV2({'sounds.bin':data}),children={};
  for(const [kind,rows] of Object.entries(kinds)){
   children[kind]={version:1,scope:kind,modules:[{...moduleFor(kind),resources:rows.map(r=>({...r,encoded:{$nativeBytes:['sounds.bin',r.offset,1,1]}}))}]};
  }
  f.replace(f.entries.find(e=>e.key==='sounds'),children);
  f.replace(f.entries[0],{sha256:shared.sha256,encoded:{$nativeBytes:['sounds.bin',1,1,1]}});
  const payload=await loadNativeApplicationPayload(f.options),sounds=payload.sounds;
  const common=sounds.common.modules[0].resources,dog=sounds.dog.modules[0].resources;
  const originals=[common[0].encoded,dog[1].encoded],alias=payload.breeds.encoded;
  assert.equal(common[1].encoded,alias);assert.equal(dog[0].encoded,alias);
  let clonedBytes=0;
  const order=[],read=async({kind,payload:packet,moduleRegistry})=>{
   order.push(kind);
   const inventory=[{...moduleFor(kind),resources:kinds[kind]}];
   const provider=createFixedNativeResourceProvider({inventory,scope:kind,label:'Tiny sounds',endpoint:'/unused'});
   const clone=globalThis.structuredClone;
   globalThis.structuredClone=(value,...args)=>{
    if(value===packet)for(const row of value.modules[0].resources)clonedBytes+=row.encoded?.byteLength??0;
    return clone(value,...args);
   };
   try{return await provider.fromPayload({payload:packet,moduleRegistry});}finally{globalThis.structuredClone=clone;}
  };
  const libraries=await prepareNativeApplicationSounds(payload,owned,undefined,read);
  assert.deepEqual(order,['common','dog']);assert.deepEqual(libraries.map(l=>l.diagnostics().sourceBytes),[2,2]);
  assert.equal(clonedBytes,owned?2:4,'only cross-packet aliases need isolation in owned startup');
  assert.equal(payload.sounds,owned?null:sounds);
  assert.equal(common[0].encoded,owned?null:originals[0]);assert.equal(dog[1].encoded,owned?null:originals[1]);
  assert.equal(common[1].encoded,alias);assert.equal(dog[0].encoded,alias);assert.deepEqual([...alias],[22]);
 }
});

test('application sound preparation leaves unread siblings intact on reader failure',async()=>{
 const {prepareNativeApplicationSounds}=await import('../../web/petz/native-sound-resources.js');
 const failure=Error('sound verification failed');
 for(const owned of [false,true]){
  const first={},failed={},last={},children={common:first,dog:failed,cat:last},payload={sounds:children},order=[];
  await assert.rejects(prepareNativeApplicationSounds(payload,owned,undefined,async({kind,payload:packet})=>{
   order.push(kind);assert.equal(nativeApplicationPacketSpent(packet),owned);if(kind==='dog')throw failure;
  }),error=>error===failure);
  assert.deepEqual(order,['common','dog']);assert.equal(payload.sounds,children);
  assert.equal(children.common,owned?null:first);assert.equal(children.dog,failed);assert.equal(children.cat,last);
  assert.equal(nativeApplicationPacketSpent(last),false);
 }
});


test('an unanswered checksum is bounded and caller cancellation rejects without admitting resources',{timeout:3000},async()=>{
 for(const mode of ['timeout','cancel']){
  const f=setup(),clock=transportClock(),controller=new AbortController(),events=[];let began,release;
  const started=new Promise(resolve=>began=resolve);
  Object.assign(f.options,{clock,signal:controller.signal,onProgress:event=>events.push(event),cryptoImpl:{subtle:{digest(){began();return new Promise(resolve=>release=resolve);}}}});
  const pending=loadNativeApplicationPayload(f.options),failure=assert.rejects(pending,mode==='timeout'?/strings.*checksum.*timed out/:/cancel verification/);
  await started;
  if(mode==='timeout'){assert.ok([...clock.pending.values()].some(timer=>timer.ms===120000),'verification has its own deadline');clock.expire();}
  else controller.abort(Error('cancel verification'));
  await failure;assert.equal(clock.pending.size,0);assert.equal(f.requests.length,2,'only manifest and strings, no payload admitted');
  const before=events.length;release(new Uint8Array(32));await turn();assert.equal(events.length,before,'a late checksum cannot publish completion');assert.equal(clock.pending.size,0);
 }
});

// One mock picture in a 44-byte form: no encoder, decoder worker, or original assets.
function heldFormFixture(){
 const data=Buffer.from([7]),form=Buffer.alloc(44);form.set([0x50,0x5a,0x4a,0x46,1]);
 for(const [offset,value]of [[8,1],[12,1],[20,1],[28,12]])form.writeUInt32LE(value,offset);form[32]=7;
 const f=setupV2({'Area/Room.env':data}),part=f.manifest.bytes.files[0],hash=createHash('sha256').update(form).digest('hex');
 delete part.file;part.jxl={file:hash+'.bin',sha256:hash,size:form.length};f.bodies.set('/bundle/'+part.jxl.file,form);
 f.replace(f.entries[0],{encoded:{$nativeBytes:[part.name,0,data.length]}});
 const controller=new AbortController(),clock=transportClock(),listeners=new Set(),add=controller.signal.addEventListener.bind(controller.signal),remove=controller.signal.removeEventListener.bind(controller.signal);let unpacked=0;
 controller.signal.addEventListener=(type,listener,...rest)=>{if(type==='abort')listeners.add(listener);return add(type,listener,...rest);};
 controller.signal.removeEventListener=(type,listener,...rest)=>{if(type==='abort')listeners.delete(listener);return remove(type,listener,...rest);};
 Object.assign(f.options,{cacheStorage:null,signal:controller.signal,clock,pictureKeeper:{slots:1,unpack:async bytes=>{unpacked++;return Uint8Array.of(bytes[0]);}}});
 return Object.assign(f,{part,form,data,controller,clock,listeners,unpacked:()=>unpacked});
}
test('cache repair discards mismarked packets and picture forms without reading their bodies',async()=>{
 const f=heldFormFixture(),c=packetCacheFixture();f.options.cacheStorage=c.storage;
 const rejected=[f.entries[0],f.part.jxl].map(row=>'http://localhost/bundle/'+row.file);
 for(const url of rejected)c.rows.set(url,new Uint8Array(4096));
 const match=c.cache.match,reads=[];
 c.cache.match=async url=>{
  const response=await match(url);
  if(response&&rejected.includes(url)&&!response.headers.has('X-Petz-Verified-Sha256')){
   const read=response.arrayBuffer.bind(response);
   response.arrayBuffer=()=>{reads.push(url);return read();};
  }
  return response;
 };
 const bundle=await openNativeApplicationBundle(f.options);
 await bundle.loadModules([f.part.name]);
 assert.deepEqual(bundle.payload().breeds.encoded,Uint8Array.of(7));
 for(const url of rejected){
  assert.ok(c.deleted.includes(url));
  assert.equal(f.requests.filter(request=>request.includes(url.split('/').pop())).length,1);
 }
 assert.deepEqual(reads,[]);
});
test('a full packet cache still serves hits and stops copying packets and JPEG XL forms for rejected writes',async()=>{
 const f=heldFormFixture(),cache=packetCacheFixture(),entry=f.entries[1],url='http://localhost/bundle/'+entry.file;
 f.options.cacheStorage=cache.storage;
 await cache.cache.put(url,new Response(f.bodies.get('/bundle/'+entry.file),{headers:{'X-Petz-Verified-Sha256':entry.sha256}}));
 const put=cache.cache.put;let attempts=0;
 cache.cache.put=async()=>{attempts++;throw new DOMException('full','QuotaExceededError');};
 const bundle=await openNativeApplicationBundle(f.options);
 await bundle.prefetch([f.part.name],{hold:true});await bundle.loadModules([f.part.name]);
 assert.deepEqual(bundle.payload().breeds.encoded,Uint8Array.of(7));
 assert.equal(f.requests.some(request=>request.includes(entry.file)),false,'verified entries stay readable');
 assert.equal(f.requests.filter(request=>request.includes(f.part.jxl.file)).length,1,'the held photo form is consumed once');
 assert.equal(attempts,1,'quota is already known before the remaining requests');
 cache.cache.put=put;
 await loadNativeApplicationPayload(f.options);
 assert.ok(cache.rows.has('http://localhost/bundle/'+f.part.jxl.file),'a fresh startup can cache again');
});
async function observeHeldForm(f,work){
 const set=Map.prototype.set,maps=new Set();
 // Observe only this manifest row's form ownership; every Map write delegates unchanged.
 Map.prototype.set=function(key,value){if(key===f.part&&value instanceof ArrayBuffer&&value.byteLength===f.form.length)maps.add(this);return set.call(this,key,value);};
 try{return await work(maps);}finally{Map.prototype.set=set;}
}
for(const cache of ['absent','quota'])test(`held form ownership: abort releases an unconsumed ${cache} form`,async()=>{
 const f=heldFormFixture(),reason=Error('closed asset owner');
 if(cache==='quota'){const c=packetCacheFixture();c.cache.put=async()=>{throw new DOMException('full','QuotaExceededError');};f.options.cacheStorage=c.storage;}
 await observeHeldForm(f,async maps=>{
  const bundle=await openNativeApplicationBundle(f.options);await bundle.prefetch([f.part.name],{hold:true});
  assert.equal(maps.size,1);const [held]=maps;assert.equal(held.size,1);assert.equal(f.unpacked(),0);assert.equal(bundle.present(f.part.name),false);
  f.controller.abort(reason);assert.equal(held.size,0,'confirmed cancellation removes the form byte owner');
  await assert.rejects(bundle.loadModules([f.part.name]),error=>error===reason);assert.equal(f.clock.pending.size,0);
 });
});
for(const phase of ['count','finish'])test(`held form ownership: synchronous ${phase} cancellation cannot keep or admit a form`,async()=>{
 const f=heldFormFixture(),reason=new DOMException('closed during progress','AbortError');let verified=false;
 f.options.onProgress=event=>{if(event.resource===f.part.name&&event.stage==='verify')verified=true;if(verified&&(phase==='count'?event.stage==='download':event.completed===true))f.controller.abort(reason);};
 await observeHeldForm(f,async maps=>{
  const bundle=await openNativeApplicationBundle(f.options);
  await assert.rejects(bundle.prefetch([f.part.name],{hold:true}),error=>error===reason);
  for(const held of maps)assert.equal(held.size,0);assert.equal(bundle.present(f.part.name),false);assert.equal(f.unpacked(),0);assert.equal(f.clock.pending.size,0);
 });
});
test('held form ownership: a late cache write cannot reinsert bytes after cancellation',{timeout:10000},async t=>{
 const f=heldFormFixture(),c=packetCacheFixture(),put=c.cache.put,reason=Error('closed during cache write');let release,entered;
 const started=new Promise(resolve=>entered=resolve),stop=()=>f.controller.abort(reason);
 // Hash completion is independent of event-loop turn count, especially on a busy CI host.
 // Delay only this form's real digest beyond the former twenty-turn polling window.
 f.options.cryptoImpl={subtle:{digest:async(algorithm,bytes)=>{if(bytes.byteLength===f.form.length)for(let i=0;i<40;i++)await turn();return webcrypto.subtle.digest(algorithm,bytes);}}};
 c.cache.put=(url,response)=>url.endsWith(f.part.jxl.file)?new Promise(resolve=>{release=resolve;entered();}):put(url,response);f.options.cacheStorage=c.storage;
 t.signal.addEventListener('abort',stop,{once:true});
 try{await observeHeldForm(f,async maps=>{
  const bundle=await openNativeApplicationBundle(f.options),pending=bundle.prefetch([f.part.name],{hold:true}),failure=assert.rejects(pending,error=>error===reason);
  try{
   await Promise.race([started,pending.then(()=>assert.fail('prefetch completed without reaching the form cache write'))]);
   assert.equal(typeof release,'function','cache write supplies its completion gate');
   f.controller.abort(reason);await failure;release();await turn();assert.equal(maps.size,0);assert.equal(f.clock.pending.size,0);assert.equal(bundle.present(f.part.name),false);
  }finally{f.controller.abort(reason);release?.();await failure;}
 });}finally{t.signal.removeEventListener('abort',stop);}
});
for(const foreground of [false,true])test('held form ownership: joining a pending rejected write '+(foreground?'honors foreground promotion':'holds the verified form'),{timeout:10000},async()=>{
 const f=heldFormFixture(),c=packetCacheFixture(),put=c.cache.put;
 const started=Promise.withResolvers(),write=Promise.withResolvers();
 c.cache.put=(url,response)=>{
  if(!url.endsWith(f.part.jxl.file))return put(url,response);
  started.resolve();return write.promise;
 };
 f.options.cacheStorage=c.storage;
 const bundle=await openNativeApplicationBundle(f.options),names=[f.part.name];
 const first=bundle.prefetch(names,{confirmStorage:true});
 await Promise.race([started.promise,first.then(()=>assert.fail('form never reached cache write'))]);
 const joined=bundle.prefetch(names,{hold:true,confirmStorage:true});
 const load=foreground?bundle.loadModules(names):null;
 write.reject(new DOMException('cache full','QuotaExceededError'));
 assert.deepEqual(await Promise.all([first,joined]),[false,false]);
 assert.equal(bundle.present(f.part.name),foreground);
 assert.equal(f.unpacked(),foreground?1:0);
 await (load??bundle.loadModules(names));
 assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(f.data));
 assert.equal(f.requests.filter(url=>url.includes(f.part.jxl.file)).length,1);
 assert.equal(f.unpacked(),1);
});
test('held form ownership: a completed retained prefetch does not change later cache-miss policy',async()=>{
 const f=heldFormFixture(),c=packetCacheFixture();f.options.cacheStorage=c.storage;
 const bundle=await openNativeApplicationBundle(f.options),names=[f.part.name];
 assert.equal(await bundle.prefetch(names,{hold:true,confirmStorage:true}),true);
 const url='http://localhost/bundle/'+f.part.jxl.file;
 assert.ok(await c.cache.delete(url));
 c.cache.put=async()=>{throw new DOMException('cache full','QuotaExceededError');};
 assert.equal(await bundle.prefetch(names,{confirmStorage:true}),false);
 await bundle.loadModules(names);
 assert.equal(f.requests.filter(request=>request.includes(f.part.jxl.file)).length,3);
 assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(f.data));
});
test('held form ownership: consuming the form preserves exact bytes and removes its abort listener',async()=>{
 const f=heldFormFixture();
 await observeHeldForm(f,async maps=>{
  const bundle=await openNativeApplicationBundle(f.options);await bundle.prefetch([f.part.name],{hold:true});assert.equal(maps.size,1);
  await bundle.loadModules([f.part.name]);assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(f.data));
  assert.equal(f.requests.filter(url=>url.endsWith(f.part.jxl.file)).length,1);assert.equal(f.unpacked(),1);for(const held of maps)assert.equal(held.size,0);
  assert.equal(f.listeners.size,0,'consumed forms leave no signal listener retaining the transport');assert.equal(f.clock.pending.size,0);
 });
});
for(const kind of ['plain','rebuilt'])test(`held form ownership: ${kind} completion cancellation cannot admit byte cuts`,async()=>{
 const f=heldFormFixture(),reason=Error('closed on completed file');
 if(kind==='plain'){delete f.part.jxl;f.part.file=f.part.sha256+'.bin';}
 f.options.onProgress=event=>{if(event.resource===f.part.name&&event.completed)f.controller.abort(reason);};
 const bundle=await openNativeApplicationBundle(f.options);await assert.rejects(bundle.loadModules([f.part.name]),error=>error===reason);
 assert.equal(bundle.present(f.part.name),false);assert.throws(()=>bundle.payload(),/not loaded/);assert.equal(f.clock.pending.size,0);
});

for(const kind of ['plain','rebuilt','prefetch','v1'])for(const cancel of [true,false])test(`byte admission continuation: ${kind} ${cancel?'queued cancellation':'live control'}`,async()=>{
 const f=heldFormFixture(),reason=Error('owner closed before byte admission');let continued=false;
 if(kind==='plain'||kind==='v1'){delete f.part.jxl;f.part.file=f.part.sha256+'.bin';}
 if(kind==='v1'){f.manifest.format='petz-native-application-v1';f.manifest.bytes=f.part;f.replace(f.entries[0],{encoded:{$nativeBytes:[0,f.data.length]}});}
 f.options.onProgress=event=>{if(event.resource===f.part.name&&event.completed)queueMicrotask(()=>{continued=true;if(cancel)f.controller.abort(reason);});};
 const bundle=await openNativeApplicationBundle(f.options),loading=kind==='prefetch'?bundle.prefetch([f.part.name],{hold:true}):bundle.loadModules([f.part.name]);
 if(cancel){
  await assert.rejects(loading,error=>error===reason);assert.equal(bundle.present(f.part.name),false);assert.throws(()=>bundle.payload(),/not loaded/);
 }else{
  await loading;if(kind==='prefetch'){assert.equal(bundle.present(f.part.name),false);await bundle.loadModules([f.part.name]);}
  assert.equal(bundle.present(f.part.name),true);assert.deepEqual(bundle.payload().breeds.encoded,new Uint8Array(f.data));
  const file=f.part.jxl?.file??f.part.file;assert.equal(f.requests.filter(url=>url.endsWith(file)).length,1,'live continuation preserves one transfer and exact bytes');
 }
 assert.equal(continued,true,'the queued continuation ran');assert.equal(f.clock.pending.size,0);assert.equal(f.listeners.size,0);
 if(!cancel){f.controller.abort(reason);await bundle.loadModules([f.part.name]);assert.equal(bundle.present(f.part.name),true,'already completed resident loads keep their existing read semantics');}
});
