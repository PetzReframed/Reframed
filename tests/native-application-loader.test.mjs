import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {loadNativeApplicationPayload} from '../web/native-application-loader.js';
const keys=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
function setup(){
 const bodies=new Map(),entries=keys.map(key=>{const body=Buffer.from(JSON.stringify({key})),sha256=createHash('sha256').update(body).digest('hex'),file=sha256+'.json';bodies.set('/bundle/'+file,body);return{key,file,sha256,size:body.length};}),manifest={format:'petz-native-application-v1',entries},requests=[];
 const stringBody=Buffer.from('{}'),stringHash=createHash('sha256').update(stringBody).digest('hex');manifest.strings={file:stringHash+'.json',sha256:stringHash,size:stringBody.length};bodies.set('/bundle/'+manifest.strings.file,stringBody);
 const options={manifestUrl:'/bundle/manifest.json',cryptoImpl:webcrypto,fetchImpl:async(url,{signal})=>{requests.push(url);if(url.endsWith('/manifest.json'))return{ok:true,json:async()=>manifest};const body=bodies.get(url);return{ok:true,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)};}};
 return{bodies,entries,manifest,requests,options};
}
test('all checked packets are available locally when loading completes',async()=>{
 const f=setup(),controller=new AbortController();f.options.signal=controller.signal;const fetch=f.options.fetchImpl;
 f.options.fetchImpl=(url,options)=>{assert.equal(options.signal,controller.signal);return fetch(url,options);};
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
