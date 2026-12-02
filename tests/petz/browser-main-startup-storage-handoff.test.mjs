import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8');
const start=source.indexOf("else application=await (await import('./native-asset-store.js')).withNativeApplicationAssets("),end=source.indexOf("   if(phase==='failed')return;phase='initializing'",start);
assert.ok(start>=0&&end>start,'actual MAIN startup handoff anchors');
const startup=source.slice(start+'else '.length,end).replaceAll('import(', 'importModule(');
const defer=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const makeStore=name=>({name,closed:0,close(){this.closed++;}});
function fixture({importPending=false,assetPending=false,paintError=null,introError=null,constructorError=null,creationError=null,closeError=null}={}){
 const opens={playscene:defer(),photo:defer(),upload:defer()},stores=Object.fromEntries(Object.keys(opens).map(name=>[name,makeStore(name)]));
 if(closeError)stores.playscene.close=function(){this.closed++;throw closeError;};
 const pet=makeStore('borrowed pet'),applicationImport=defer(),assets=defer(),runtime={created:true},calls=[];
 const createBrowserNativeApplication=async options=>{calls.push(options);if(constructorError)throw constructorError;return runtime;};
 if(!importPending)applicationImport.resolve({createBrowserNativeApplication});if(!assetPending)assets.resolve({payload:{fixture:true},assets:{fixture:true}});
 const importModule=name=>{
  if(name==='./native-asset-store.js')return Promise.resolve({withNativeApplicationAssets:(_options,construct)=>construct(assets.promise)});
  if(name==='./browser-native-application.js')return applicationImport.promise;
  const found=name.match(/^(?:\.|\.\.\/shared)\/browser-native-(playscene|photo|upload)-storage\.js$/);assert.ok(found,name);
  const kind=found[1],title=kind[0].toUpperCase()+kind.slice(1);return Promise.resolve({['openBrowserNative'+title+'Storage']:()=>opens[kind].promise});
 };
 const scope=new Function('importModule','pet','painted','introReady','loaderProgress','creationError',`
  let application=null,petStorage=pet,playsceneStorage=null,photoStorage=null,uploadStorage=null,storagePromise=Promise.resolve(pet);
  const storage=()=>storagePromise,runtimeConfiguration={},owners={},assetStatus=()=>{},recovered=()=>{};
  return{async launch(){${startup};return application;},snapshot:()=>({petStorage,playsceneStorage,photoStorage,uploadStorage,storagePromise}),replace(name,value){if(name==='playscene')playsceneStorage=value;else if(name==='photo')photoStorage=value;else uploadStorage=value;}};
 `)(importModule,pet,async()=>{if(paintError)throw paintError;},async()=>{if(introError)throw introError;},()=>{},creationError);
 return{...scope,opens,stores,pet,calls,runtime,applicationImport,assets,finish(){for(const[name,opening]of Object.entries(opens))opening.resolve(stores[name]);}};
}
const assertReleased=f=>{for(const store of Object.values(f.stores))assert.equal(store.closed,1,store.name);assert.equal(f.pet.closed,0);};

test('MAIN import rejection closes completed startup storage handles while preserving the cached pet owner',async()=>{
 const f=fixture({importPending:true}),reason=Error('module import failed'),before=f.snapshot(),failed=assert.rejects(f.launch(),error=>error===reason);
 f.finish();await tick();assert.equal(f.snapshot().photoStorage,f.stores.photo);f.applicationImport.reject(reason);await failed;
 assertReleased(f);assert.deepEqual(f.snapshot(),{...before,playsceneStorage:null,photoStorage:null,uploadStorage:null});assert.deepEqual(f.calls,[]);
});

test('MAIN sibling storage rejection closes early and late handles without clearing a replacement owner',async()=>{
 const f=fixture(),reason=Error('photo open failed'),failed=assert.rejects(f.launch(),error=>error===reason),replacement=makeStore('replacement');
 f.opens.playscene.resolve(f.stores.playscene);await tick();f.replace('playscene',replacement);
 f.opens.photo.reject(reason);await failed;assert.equal(f.stores.playscene.closed,1);assert.equal(f.snapshot().playsceneStorage,replacement);
 f.replace('upload',replacement);f.opens.upload.resolve(f.stores.upload);await tick();
 assert.equal(f.stores.upload.closed,1);assert.equal(f.snapshot().uploadStorage,replacement);assert.equal(replacement.closed,0);assert.equal(f.pet.closed,0);assert.deepEqual(f.calls,[]);
});

for(const phase of['assets','paint','intro'])test(`MAIN ${phase} rejection releases newly opened storage before native construction`,async()=>{
 const reason=Error(phase+' failed'),f=fixture({assetPending:phase==='assets',paintError:phase==='paint'?reason:null,introError:phase==='intro'?reason:null}),failed=assert.rejects(f.launch(),error=>error===reason);
 f.finish();if(phase==='assets'){await tick();f.assets.reject(reason);}await failed;assertReleased(f);assert.deepEqual(f.calls,[]);
 for(const name of['playsceneStorage','photoStorage','uploadStorage'])assert.equal(f.snapshot()[name],null);
});

for(const constructorError of[null,Error('native constructor failed')])test(constructorError?'MAIN constructor rejection releases the new connections without touching the pet owner':'MAIN successful constructor handoff retains the new connections for normal Close',async()=>{
 const f=fixture({constructorError}),pending=f.launch(),outcome=constructorError?assert.rejects(pending,error=>error===constructorError):pending;f.finish();
 if(constructorError)await outcome;else assert.equal(await outcome,f.runtime);
 assert.equal(f.calls.length,1);for(const[name,store]of Object.entries(f.stores)){assert.equal(store.closed,Number(constructorError!==null));assert.equal(f.calls[0][name+'Storage'],store);assert.equal(f.snapshot()[name+'Storage'],constructorError?null:store);}assert.equal(f.calls[0].petStorage,f.pet);assert.equal(f.pet.closed,0);
});
test('MAIN surfaces the pending session failure after the constructor takes ownership',async()=>{
 const reason=Error('reported before runtime construction'),f=fixture({creationError:reason});
 const rejected=assert.rejects(f.launch(),error=>error===reason);f.finish();await rejected;
 assert.equal(f.calls.length,1);
 for(const [name,store] of Object.entries(f.stores)){
  assert.equal(f.calls[0][name+'Storage'],store);assert.equal(store.closed,0);
 }
 assert.equal(f.pet.closed,0);
});
test('MAIN storage cleanup preserves the startup failure and attempts every completed close',async()=>{
 const reason=Error('intro failed'),f=fixture({introError:reason,closeError:Error('first close failed')}),failed=assert.rejects(f.launch(),error=>error===reason);f.finish();await failed;
 assertReleased(f);for(const name of['playsceneStorage','photoStorage','uploadStorage'])assert.equal(f.snapshot()[name],null);
});
