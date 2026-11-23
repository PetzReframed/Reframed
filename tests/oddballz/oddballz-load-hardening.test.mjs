// What the Oddballz start does when something on its load path fails (the hardening of 2026-11-22, docs oddballz/page-and-storage.md
// "Browsers"): a transfer that fails in passing is asked again, a saved row this build cannot read is left alone and
// passed over, text metrics a browser does not give are approximated, and a failure names its reason. Each failure is
// simulated with stand-ins: no browser, no server, no original file.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openOddballzBundle,ODDBALLZ_BUNDLE_FORMAT,ODDBALLZ_BUNDLE_ROUTE} from '../../web/oddballz/bundle.js';
import {openOddballzStorage,ODDBALLZ_DATABASE} from '../../web/oddballz/storage.js';
import {bindOddballzCreatureProfiles,mountOddballzShell,oddballzFailureReport,showOddballzStartFailure} from '../../web/oddballz/app.js';
import {createOddballzTextCanvas} from '../../web/oddballz/text-tips-canvas.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

async function quiet(work){
 const said={warn:[],error:[]},warn=console.warn,error=console.error;
 console.warn=(...args)=>said.warn.push(args.map(String).join(' '));console.error=(...args)=>said.error.push(args);
 try{await work(said);}finally{console.warn=warn;console.error=error;}
 return said;
}

// ---- The bundle's transfers ----
const body=Uint8Array.of(1,2,3,4,5),sha=createHash('sha256').update(body).digest('hex');
const manifest={format:ODDBALLZ_BUNDLE_FORMAT,eggs:[],playpens:[],files:{'thing':{size:body.length,sha256:sha,file:sha+'.bin'}}};
const ok=bytes=>({ok:true,status:200,arrayBuffer:async()=>bytes.slice().buffer}),listed=()=>({ok:true,status:200,json:async()=>structuredClone(manifest)});
const status=code=>({ok:false,status:code});
// answers: what the server does for the file, in order (a function throws or answers); the manifest is always served.
function server(answers,{manifestAnswers=[]}={}){
 const asked={manifest:0,file:0};
 return{asked,fetch:async url=>{
  if(url===ODDBALLZ_BUNDLE_ROUTE+'manifest.json'){asked.manifest++;return(manifestAnswers.shift()??listed)();}
  assert.equal(url,ODDBALLZ_BUNDLE_ROUTE+sha+'.bin');asked.file++;
  return answers.shift()();
 }};
}
const network=()=>{throw new TypeError('NetworkError when attempting to fetch resource.');};

test('a bundle file whose transfer fails in passing is asked again, twice at most',async()=>{
 for(const [name,failure] of [['the network',network],['503',()=>status(503)],['429',()=>status(429)],['408',()=>status(408)],
  ['a body that breaks off',()=>({ok:true,status:200,arrayBuffer:async()=>{throw new TypeError('network error');}})]]){
  const once=server([failure,()=>ok(body)]),first=await openOddballzBundle({fetch:once.fetch,retryWait:0});
  assert.deepEqual([...await first.file('thing')],[...body],name);assert.equal(once.asked.file,2,name);
  const twice=server([failure,failure,()=>ok(body)]),second=await openOddballzBundle({fetch:twice.fetch,retryWait:0});
  assert.deepEqual([...await second.file('thing')],[...body],name);assert.equal(twice.asked.file,3,name);
 }
});

test('a transfer that keeps failing ends the load with what failed and why, after three attempts',async()=>{
 const lost=server([network,network,network,()=>ok(body)]),bundle=await openOddballzBundle({fetch:lost.fetch,retryWait:0});
 await assert.rejects(bundle.file('thing'),error=>/^Cannot load thing of the Oddballz bundle: NetworkError when attempting to fetch resource\.$/.test(error.message)&&error.cause instanceof TypeError);
 assert.equal(lost.asked.file,3);
 const busy=server([()=>status(503),()=>status(503),()=>status(503),()=>ok(body)]),other=await openOddballzBundle({fetch:busy.fetch,retryWait:0});
 await assert.rejects(other.file('thing'),/^Error: Cannot load thing of the Oddballz bundle \(HTTP 503\)\.$/);
 assert.equal(busy.asked.file,3);
});

test('a file that is not there, a refusal and bytes that are not the manifest\'s are never asked for again',async()=>{
 for(const code of [404,403,400]){
  const gone=server([()=>status(code),()=>ok(body)]),bundle=await openOddballzBundle({fetch:gone.fetch,retryWait:0});
  await assert.rejects(bundle.file('thing'),new RegExp('Cannot load thing of the Oddballz bundle \\(HTTP '+code+'\\)'));assert.equal(gone.asked.file,1);
 }
 const altered=server([()=>ok(Uint8Array.of(9,9,9,9,9)),()=>ok(body)]),bundle=await openOddballzBundle({fetch:altered.fetch,retryWait:0});
 await assert.rejects(bundle.file('thing'),/is not the file its manifest names/);assert.equal(altered.asked.file,1);
 // An error that is not the network's (a stand-in's own, a programming error) is passed on as it is.
 const own=Error('not a network error'),odd=server([()=>{throw own;},()=>ok(body)]),third=await openOddballzBundle({fetch:odd.fetch,retryWait:0});
 await assert.rejects(third.file('thing'),error=>error===own);assert.equal(odd.asked.file,1);
});

test('the manifest is asked again in the same way; a server without the bundle is still told at once',async()=>{
 const slow=server([()=>ok(body)],{manifestAnswers:[()=>status(503),network]}),bundle=await openOddballzBundle({fetch:slow.fetch,retryWait:0});
 assert.equal(slow.asked.manifest,3);assert.deepEqual([...await bundle.file('thing')],[...body]);
 const none=server([],{manifestAnswers:[()=>status(404)]});
 await assert.rejects(openOddballzBundle({fetch:none.fetch,retryWait:0}),error=>error.missing===true);assert.equal(none.asked.manifest,1);
 const down=server([],{manifestAnswers:[()=>status(500),()=>status(500),()=>status(500)]});
 await assert.rejects(openOddballzBundle({fetch:down.fetch,retryWait:0}),error=>error.missing===undefined&&/Cannot load the Oddballz bundle \(HTTP 500\)/.test(error.message));
 assert.equal(down.asked.manifest,3);
});

test('a load that is ended while a transfer waits to be asked again asks nothing more',async()=>{
 const lifetime=new AbortController(),stopped=Error('the playpen stopped');
 const held=server([()=>{queueMicrotask(()=>lifetime.abort(stopped));return status(503);},()=>assert.fail('asked after the load ended')]);
 const bundle=await openOddballzBundle({fetch:held.fetch,signal:lifetime.signal,retryWait:5});
 await assert.rejects(bundle.file('thing'),error=>error===stopped);assert.equal(held.asked.file,1);
});

// ---- Saved rows of another build ----
async function seed(indexedDB,rows,version=1){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open(ODDBALLZ_DATABASE,version);
  request.onupgradeneeded=()=>request.result.createObjectStore('records',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 await new Promise(resolve=>{const tx=db.transaction('records','readwrite'),store=tx.objectStore('records');tx.oncomplete=resolve;for(const row of rows)store.put(row);});
 db.close();
}
const readable=[
 {id:'version',format:'oddballz-storage-v1',milestone:6},
 {id:'slider/1/6',values:[[20,1],[55,30]]},
 {id:'brain/DY',brain:{events:new Uint8Array(4)}},
 {id:'paint/WA/COW',paint:'0\r\n\r\n'},
 {id:'paint/COW',paint:'1\r\n\r\n'}, // a coat an earlier build kept under the form's name alone: still read (world.js takes it once)
 {id:'toy/46',value:'SPACE.BMP'},{id:'toy/1',value:[10,20,348,337]},{id:'toy/47',value:1},{id:'toy/105',value:true},
 {id:'egg-name/1/6',text:'Wally'},{id:'egg-notes/egg/WA',text:'likes the ball'},
 {id:'future/thing',anything:{at:'all'}}];
const unreadable=[
 {id:7,values:[[1,1]]},
 {id:'slider/1/7',values:'an old form'},{id:'slider/2/1'},{id:'slider/2/2',values:[[1,2,3]]},
 {id:'brain/WA',brain:'text'},{id:'brain/ZO',brain:null},
 {id:'paint/WA/PIG',paint:{rows:[]}},{id:'paint/OLD',paint:null},
 {id:'toy/129',value:{tray:2}},{id:'toy/138',value:null},{id:'toy/50',value:NaN},{id:'toy/40',value:[1,2]},{id:'toy/48'},
 {id:'pop-box/imports',files:[['a.wav',{size:3}]]},{id:'pop-box/excluded',names:'A.WAV'},
 {id:'egg-name/1/7',text:5},{id:'egg-notes/egg/DY',text:['a','b']}];
// Rows read in part: what can be read is, the rest is passed over.
const partly=[{id:'slider/2/0',values:[[14,5],['age','x'],[3,1.5],[9,9]]}];

test('saved rows this build cannot read are passed over with a warning each, the others are read, and nothing stored changes',async()=>{
 const origin=memoryOrigin();await seed(origin.indexedDB,[...readable,...unreadable,...partly]);
 const before=origin.snapshot();let profiles;
 const said=await quiet(async()=>{const storage=await openOddballzStorage({indexedDB:origin.indexedDB});try{profiles=await storage.readCreatureProfiles();}finally{storage.close();}});
 assert.deepEqual([...profiles.integers],[['1/6/20',1],['1/6/55',30],['2/0/14',5],['2/0/9',9]]);
 assert.deepEqual([...profiles.learned.keys()],['DY']);
 assert.deepEqual([...profiles.paint],[['WA/COW','0\r\n\r\n'],['COW','1\r\n\r\n']]);
 assert.deepEqual([...profiles.toyOptions].sort((a,b)=>a[0]-b[0]),[[1,[10,20,348,337]],[46,'SPACE.BMP'],[47,1],[105,true]]);
 assert.equal(profiles.popBoxFiles,undefined);assert.equal(profiles.excludedPopBoxTunes,undefined);
 assert.deepEqual([...profiles.eggNames],[['1/6','Wally']]);assert.deepEqual([...profiles.eggNotes],[['egg/WA','likes the ball']]);
 for(const row of unreadable)assert.ok(said.warn.some(line=>line.endsWith(': '+String(row.id))),'a warning names '+String(row.id));
 assert.equal(said.warn.filter(line=>line.endsWith(': slider/2/0')).length,2,'each value that cannot be read is named');
 for(const row of readable)assert.ok(!said.warn.some(line=>line.endsWith(': '+row.id)),row.id+' is read without a word');
 assert.equal(said.warn.length,unreadable.length+2);assert.deepEqual(said.error,[]);
 assert.deepEqual(origin.snapshot(),before,'reading deletes and rewrites nothing');
});

test('the Pop Box rows are read as far as they can be',async()=>{
 const origin=memoryOrigin();
 await seed(origin.indexedDB,[{id:'pop-box/imports',files:new Map([['ok.wav',{size:3}],[7,{size:1}]])},{id:'pop-box/excluded',names:['A.WAV',5,null,'B.WAV']}]);
 let profiles;
 const said=await quiet(async()=>{const storage=await openOddballzStorage({indexedDB:origin.indexedDB});try{profiles=await storage.readCreatureProfiles();}finally{storage.close();}});
 assert.deepEqual([...profiles.popBoxFiles],[['ok.wav',{size:3}]]);assert.deepEqual(profiles.excludedPopBoxTunes,['A.WAV','B.WAV']);
 assert.equal(said.warn.length,1);assert.match(said.warn[0],/a song name\): pop-box\/imports$/);
});

test('a slot whose saved row cannot be read is never written over, at a checkpoint or while the page leaves',async()=>{
 const origin=memoryOrigin();await seed(origin.indexedDB,[{id:'slider/1/7',values:'an old form'},{id:'slider/1/6',values:[[20,1]]}]);
 await quiet(async()=>{
  const storage=await openOddballzStorage({indexedDB:origin.indexedDB});
  try{
   await storage.readCreatureProfiles();const before=origin.snapshot();
   await assert.rejects(storage.writeCreatureProfile({tray:1,slot:7,values:[[20,2]]}));
   await assert.rejects(storage.writeCreatureProfile({tray:1,slot:7,values:[[20,3]]},{immediate:true}));
   assert.deepEqual(origin.snapshot(),before,'the row is as it was');
   // The slot beside it is saved as before.
   await storage.writeCreatureProfile({tray:1,slot:6,values:[[20,5]]});
   assert.equal((await storage.readCreatureProfiles()).integers.get('1/6/20'),5);
  }finally{storage.close();}
 });
});

test('the playpen takes its saved data with unreadable rows in it, without a failure',async()=>{
 const origin=memoryOrigin();await seed(origin.indexedDB,[...readable,...unreadable,...partly]);
 const win=new EventTarget(),doc=new EventTarget(),scene={},failures=[];
 let release;
 const said=await quiet(async()=>{
  release=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:options=>openOddballzStorage({...options,indexedDB:origin.indexedDB}),onFailure:(...args)=>failures.push(args),checkpoint(){}});
 });
 try{
  assert.deepEqual(failures,[]);assert.deepEqual(said.error,[]);
  assert.equal(scene.creatureProfiles.integers.get('1/6/20'),1);assert.equal(scene.creatureProfiles.toyOptions.get(46),'SPACE.BMP');
  assert.equal(typeof scene.writeCreatureProfile,'function','saving stays available');
 }finally{release();}
});

test('a database written by a newer build leaves the game without saved progress for the visit, not without a playpen',async()=>{
 const origin=memoryOrigin();await seed(origin.indexedDB,[{id:'version',format:'oddballz-storage-v2',milestone:99}],2);
 const win=new EventTarget(),doc=new EventTarget(),scene={},failures=[];
 const release=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:options=>openOddballzStorage({...options,indexedDB:origin.indexedDB}),onFailure:(key,error)=>failures.push([key,error?.name]),checkpoint(){}});
 release();
 assert.deepEqual(failures,[['oddballz.profilesUnavailable','VersionError']]);assert.equal(scene.creatureProfiles,undefined);
 // The page's own version record meets the same database: it says so on the game window and goes on.
 const game={dataset:{}},page={querySelectorAll:()=>[],getElementById:id=>id==='oddballz-window'?game:null};
 await quiet(async()=>{
  await mountOddballzShell(page,{t:key=>key,indexedDB:origin.indexedDB,fetch:async()=>({ok:true,json:async()=>({format:'oddballz-status-v1',milestone:6,milestones:12,name:'Hatching and hands'})})});
 });
 assert.equal(game.dataset.storageNotice,'oddballz.profilesUnavailable');assert.equal(game.dataset.storage,undefined);
});

// ---- Text metrics ----
function textFixture(measure){
 const canvas={width:0,height:0,getContext:()=>ctx},ctx={measureText:measure,fillRect(){},fillText(){},getImageData:()=>({data:new Uint8ClampedArray(canvas.width*canvas.height*4)})};
 return createOddballzTextCanvas({createElement:()=>canvas},{rgb:new Uint8Array(768),colours:{lookup:new Uint8Array(4096)}});
}
test('a browser that gives no text metrics gets approximate ones, said once, instead of a playpen that cannot start',async()=>{
 for(const measure of [()=>({}),()=>({width:NaN,fontBoundingBoxAscent:NaN,fontBoundingBoxDescent:NaN}),()=>({width:30,actualBoundingBoxAscent:0,actualBoundingBoxDescent:0})]){
  let host,height,popup;
  const said=await quiet(async()=>{host=textFixture(measure);height=host.measureTextHeight('foo',-12,'MS Sans Serif');popup=host.measurePopupText('A hint');host.measureTextHeight('foo',-24,'Times New Roman');});
  // text-tips.js measureStrip refuses a height that is not a whole number from 0 to 32767.
  assert.ok(Number.isInteger(height)&&height>=12&&height<=18,String(height));
  assert.ok(Number.isInteger(popup.height)&&popup.height>0&&Number.isInteger(popup.width)&&popup.width>0);
  assert.equal(said.warn.length,1);assert.match(said.warn[0],/gives no text metrics/);
 }
 // Metrics a browser does give are used as they are, without a word.
 const said=await quiet(async()=>{assert.equal(textFixture(()=>({width:20,fontBoundingBoxAscent:9,fontBoundingBoxDescent:3})).measureTextHeight('foo',-19,'Times New Roman'),12);});
 assert.deepEqual(said.warn,[]);
});

// ---- The reason reaches the player ----
test('the failure report names the error whatever the browser puts in its stack, with the browser and the cause',()=>{
 const win={navigator:{userAgent:'Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0'},location:{href:'https://example.test/oddballz/'}};
 // Firefox: the stack is the frames alone.
 const gecko=Error('The picture codec is unavailable.',{cause:new TypeError('NetworkError when attempting to fetch resource.')});
 Object.defineProperty(gecko,'stack',{value:'unpack@https://example.test/shared/browser-picture-keep.js:150:9\n'});
 Object.defineProperty(gecko.cause,'stack',{value:''});
 const lines=oddballzFailureReport(win,gecko).split('\n');
 assert.equal(lines[0],'Oddballz');assert.match(lines[1],/^\d{4}-\d\d-\d\dT/);assert.equal(lines[2],win.navigator.userAgent);assert.equal(lines[3],'https://example.test/oddballz/');
 assert.equal(lines[4],'Error: The picture codec is unavailable.');assert.equal(lines[5],'unpack@https://example.test/shared/browser-picture-keep.js:150:9');
 assert.ok(lines.includes('Caused by: TypeError: NetworkError when attempting to fetch resource.'));
 // Chromium: the stack begins with the message, which is then written once.
 const blink=Error('not the file its manifest names');Object.defineProperty(blink,'stack',{value:'Error: not the file its manifest names\n    at checked (bundle.js:1:1)'});
 const text=oddballzFailureReport(win,blink);
 assert.equal(text.split('Error: not the file its manifest names').length,2);assert.match(text,/\n    at checked \(bundle\.js:1:1\)$/);
 // Something thrown that is no Error, and a page without a window.
 assert.match(oddballzFailureReport(null,'just a string'),/\njust a string$/);
});

test('a start that fails before the page is up is said on the page, with the reason and the report, when no failure window can be made',async()=>{
 const appended=[],made=[];
 const doc={body:{append:node=>appended.push(node)},createElement(tag){made.push(tag);if(tag!=='pre')throw Error('this document makes no '+tag);return{style:{},attributes:{},setAttribute(name,value){this.attributes[name]=value;},textContent:''};}};
 const win={navigator:{userAgent:'Mozilla/5.0 Firefox/150.0'},location:{href:'https://example.test/oddballz/',reload(){}}},reason=Error('the menu bar has no File menu');
 const said=await quiet(async()=>showOddballzStartFailure(doc,reason,{t:key=>key,win}));
 assert.deepEqual(said.error,[[reason]],'the console has it too');
 assert.equal(appended.length,1);assert.equal(appended[0].attributes.role,'alert');
 assert.match(appended[0].textContent,/^Oddballz could not start\. the menu bar has no File menu\n\nOddballz\n/);
 assert.match(appended[0].textContent,/Mozilla\/5\.0 Firefox\/150\.0/);assert.match(appended[0].textContent,/Error: the menu bar has no File menu/);
 assert.equal(made.at(-1),'pre');
});
