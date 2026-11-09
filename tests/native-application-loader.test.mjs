import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {loadNativeApplicationPayload,loadNativeApplicationScene} from '../web/native-application-loader.js';
const keys=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
function setup(){
 const bodies=new Map(),entries=keys.map(key=>{const body=Buffer.from(JSON.stringify({key})),sha256=createHash('sha256').update(body).digest('hex'),file=sha256+'.json';bodies.set('/bundle/'+file,body);return{key,file,sha256,size:body.length};}),manifest={format:'petz-native-application-v1',entries},requests=[];
 const stringBody=Buffer.from('{}'),stringHash=createHash('sha256').update(stringBody).digest('hex');manifest.strings={file:stringHash+'.json',sha256:stringHash,size:stringBody.length};bodies.set('/bundle/'+manifest.strings.file,stringBody);
 const options={manifestUrl:'/bundle/manifest.json',cryptoImpl:webcrypto,fetchImpl:async(url,{signal})=>{requests.push(url);if(url.endsWith('/manifest.json'))return{ok:true,json:async()=>manifest};const body=bodies.get(url);return{ok:true,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)};}};
 return{bodies,entries,manifest,requests,options};
}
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
 const rows=new Map(),deleted=[],writes=[];
 const cache={async keys(){return [...rows.keys()].map(url=>({url}));},async match(url){const bytes=rows.get(url);return bytes===undefined?undefined:new Response(bytes);},async put(url,response){writes.push(url);rows.set(url,await response.arrayBuffer());},async delete(request){const url=typeof request==='string'?request:request.url;deleted.push(url);return rows.delete(url);}};
 return{rows,deleted,writes,cache,storage:{async open(name){assert.equal(name,'petz-native-application-packets-v1');return cache;}}};
}
test('verified packet cache survives reload without packet network requests and never stores manifest',async()=>{
 const f=setup(),c=packetCacheFixture();f.options.cacheStorage=c.storage;
 await loadNativeApplicationPayload(f.options);assert.equal(c.rows.size,26);assert.ok([...c.rows.keys()].every(url=>!url.endsWith('manifest.json')));
 f.requests.length=0;const events=[];f.options.onProgress=event=>events.push(event);await loadNativeApplicationPayload(f.options);
 assert.deepEqual(f.requests,['/bundle/manifest.json']);checkProgress(f,events);assert.equal(c.writes.length,26);
});
test('corrupt cached bytes are evicted and repaired once, while corrupt network bytes remain fatal',async()=>{
 for(const kind of ['size','hash']){
  const f=setup(),c=packetCacheFixture(),entry=f.entries[0],url='http://localhost/bundle/'+entry.file;f.options.cacheStorage=c.storage;
  await loadNativeApplicationPayload(f.options);c.rows.set(url,new Uint8Array(kind==='size'?1:entry.size));f.requests.length=0;
  await loadNativeApplicationPayload(f.options);assert.deepEqual(f.requests,['/bundle/manifest.json','/bundle/'+entry.file]);assert.ok(c.deleted.includes(url));assert.equal(createHash('sha256').update(new Uint8Array(c.rows.get(url))).digest('hex'),entry.sha256);
  c.rows.set(url,new Uint8Array(1));f.bodies.set('/bundle/'+entry.file,Buffer.alloc(entry.size));f.requests.length=0;
  await assert.rejects(loadNativeApplicationPayload(f.options),/checksum mismatch/);await turn();assert.equal(f.requests.filter(value=>value.endsWith(entry.file)).length,1);assert.ok(!c.rows.has(url));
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
 const payload=await loadNativeApplicationPayload(f.options);assert.deepEqual(payload.breeds,{key:'updated'});assert.deepEqual(f.requests,['/bundle/manifest.json','/bundle/'+entry.file]);assert.ok(c.deleted.includes(old));assert.ok(c.rows.has(other));assert.ok(c.rows.has(unrelated));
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
