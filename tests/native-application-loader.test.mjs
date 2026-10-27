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
