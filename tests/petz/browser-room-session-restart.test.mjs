import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {dom} from './browser-application-dom-fixture.mjs';
import {BROWSER_ROOM_SET_KEY,createBrowserGeneralOptionsExtension} from '../../web/petz/browser-general-options-extension.js';

const replacements=new Map(Object.entries({
 './browser-mod-boot.js':`import {createBrowserModBoot as create} from ${JSON.stringify(new URL('../../web/petz/browser-mod-boot.js',import.meta.url).href)};
 export function createBrowserModBoot(options){const boot=create(options);return {...boot,
 begin(){globalThis.restartTest?.modEvent?.('begin');return boot.begin();},
 release(options){globalThis.restartTest?.modEvent?.('release');return boot.release(options);}};}`,
 './browser-native-application-host.js':"export const browserNativeApplicationWorkerAvailable=()=>true,createBrowserNativeApplicationWorker=owners=>globalThis.restartTest.makeRuntime(owners,'worker');",
 './browser-native-application.js':"export const createBrowserNativeApplication=owners=>globalThis.restartTest.makeRuntime(owners,'main');",
 './browser-restored-family-room-art.js':"export const loadRestoredFamilyRoomArt=fetch=>fetch('/api/restored-family-room-art');",
 './browser-restored-room-set.js':"export const loadRestoredRoomSet=fetch=>fetch('/api/restored-room-set');",
 './native-asset-store.js':"export const withNativeApplicationAssets=(_,create)=>create(Promise.resolve({payload:{},assets:{}}));",
}));
for(const [path,name] of Object.entries({'./browser-native-pet-storage.js':'Pet','./browser-native-playscene-storage.js':'Playscene','./browser-native-upload-storage.js':'Upload','../shared/browser-native-photo-storage.js':'Photo'})){
 replacements.set(path,'export const openBrowserNative'+name+'Storage=async()=>globalThis.restartTest.openStore();');
}
const hooks=registerHooks({resolve(path,context,next){
 if(context.parentURL?.includes('/native-application-page.js')&&replacements.has(path)){
  return {url:'data:text/javascript,'+encodeURIComponent(replacements.get(path)),shortCircuit:true};
 }
 return next(path,context);
}});
const {mountNativeApplicationPage}=await import('../../web/petz/native-application-page.js?restart-test');
test('desktop update waits for Petz close without quit confirmation and mounts a menu bar Restart button',async()=>{
 const listeners=new Map(),locations=[],stores=[],closeOptions=[];
 let allowClose=false,closes=0,runtime;
 globalThis.restartTest={
  openStore(){const store={closed:false,close(){this.closed=true;}};stores.push(store);return store;},
  makeRuntime(owners){runtime=owners;return {initialize:async()=>true,start(){},currentTick:()=>2,
   snapshot:()=>({tick:2,state:'initialized'}),redToyCarOut:()=>false,async close(request,options){closes++;closeOptions.push([request,options]);return allowClose;}};},
 };
 const {root}=dom({__REFRAMED_DESKTOP__:true,addEventListener:(type,fn)=>listeners.set(type,fn),
  location:{search:'',origin:'http://127.0.0.1:47551',assign:path=>locations.push(path)},console,
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
  AudioContext:class{constructor(){this.state='running';}createGain(){return {gain:{},connect(){}};}async close(){}},
  requestAnimationFrame:cb=>setImmediate(cb),setTimeout(cb,delay){if(delay===0)return setImmediate(cb);},clearTimeout(){}});
 const session=mountNativeApplicationPage(root,{uiConfiguration:{roomSet:'classic',disabled:['toolbar.close_game']}});
 function prepare(){
  let promise;
  listeners.get('reframed-prepare-update')({detail:{waitUntil(value){promise=value;}}});
  assert.ok(promise instanceof Promise);
  return promise;
 }
 assert.equal(await prepare(),'deferred');
 const deadline=Date.now()+5000;
 while(['loading','initializing'].includes(session.snapshot().phase)&&Date.now()<deadline)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(session.snapshot().phase,'playing',String(session.snapshot().error?.stack));
 assert.equal(runtime.uiConfiguration.desktopBuild,true);
 assert.equal(runtime.skipIntro.enabled,true);
 runtime.onHelpMenuRequest({key:'check_for_updates',action:'check-for-updates',command:61213});
 assert.deepEqual(locations.splice(0),['/__desktop/check-for-updates']);
 assert.equal(session.snapshot().phase,'playing');
 assert.equal(await session.close(),false);
 assert.equal(closes,0);
 assert.equal(await prepare(),false);
 assert.deepEqual(closeOptions.at(-1),[null,{skipConfirmation:true}]);
 assert.equal(session.snapshot().phase,'playing');
 assert.ok(stores.every(store=>!store.closed));
 allowClose=true;
 assert.equal(await prepare(),true);
 assert.equal(closes,2);assert.equal(session.snapshot().phase,'closed');
 assert.deepEqual(closeOptions.at(-1),[null,{skipConfirmation:true}]);
 assert.ok(stores.every(store=>store.closed));
 // After a deferred update becomes ready on the idle menu bar, clicking Restart requests installation.
 listeners.get('reframed-update-ready')({detail:{ready:true}});
 const findRestart=node=>node.dataset?.portCommand==='restart-update'?node:node.children.map(findRestart).find(Boolean);
 const restartButton=findRestart(root);
 assert.ok(restartButton,'Expected a Restart button on the desktop menu bar');
 assert.equal(restartButton.textContent,'Restart');
 assert.deepEqual(locations,[]);
 // Pending save from prepare() prevents duplicate clicks, while a fresh non-pending ready state navigates.
 assert.equal(restartButton.disabled,false);
});
for(const mode of ['main','worker'])test(mode+' restarts twice in the same page and preserves a cancelled session',async()=>{
 let allowClose=false,audioOpened=0,audioClosed=0,closeCalls=0,downloadAvailable=false;
 const art=[{type:'BMP',name:'FAMILYROOM',bytes:Uint8Array.of(1)}];
 const stores=[],runtimes=[];
 globalThis.restartTest={
  openStore(){const store={closed:0,close(){this.closed++;}};stores.push(store);return store;},
  makeRuntime(owners,runtime){
   const app={runtime,owners,initialize:async()=>true,start(){},currentTick:()=>2,snapshot:()=>({tick:2,state:'initialized'}),
    redToyCarOut:()=>false,close:async()=>{closeCalls++;return allowClose;}};
   runtimes.push(app);return app;
  },
 };
 const {root}=dom({fetch:async path=>{assert.equal(path,'/api/restored-family-room-art');if(!downloadAvailable)throw Error('Missing room art');return art;},location:{search:'',origin:'https://example.test'},crossOriginIsolated:mode==='worker',
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},console,
  AudioContext:class{constructor(){audioOpened++;this.state='running';}createGain(){return {gain:{},connect(){}};}async close(){audioClosed++;}},
  requestAnimationFrame(cb){return setImmediate(cb);},setTimeout(cb,delay){if(delay===0)return setImmediate(cb);},clearTimeout(){}});
 const session=mountNativeApplicationPage(root,{uiConfiguration:{roomSet:'classic'}}),frame=root.children[0];
 await session.start();
 assert.equal(session.snapshot().phase,'playing',String(session.snapshot().error?.stack));
 const old=session.runtime;
 assert.equal(await session.restart({restoredFamilyRoom:true}),false);
 assert.equal(closeCalls,0);
 assert.equal(session.snapshot().phase,'playing');
 downloadAvailable=true;
 assert.equal(await session.restart({restoredFamilyRoom:true}),false);
 assert.equal(closeCalls,1);
 assert.equal(session.snapshot().restoredFamilyRoom,false);
 assert.equal(session.runtime,old);
 assert.equal(audioClosed,0);
 assert.ok(stores.every(store=>store.closed===0));
 allowClose=true;
 for(let i=0;i<2;i++){
  const prior=[...stores],before=session.runtime;
  const restarting=session.restart({restoredFamilyRoom:i===0});
  assert.equal(await session.restart(),false);
  assert.equal(await restarting,true,String(session.snapshot().error?.stack));
  assert.equal(session.snapshot().restoredFamilyRoom,i===0);
  assert.equal(session.runtime.owners.uiConfiguration.restoredFamilyRoomArt,i===0?art:undefined);
  assert.equal(root.children[0],frame);
  assert.notEqual(session.runtime,before);
  assert.ok(prior.every(store=>store.closed===1));
  assert.ok(stores.length>prior.length);
  assert.equal(session.runtime.owners.uiConfiguration.skipPregame,true);
 }
 assert.equal(runtimes.length,3);
 assert.equal(audioOpened,1);
 assert.equal(audioClosed,0);
 assert.equal(await session.close(),true);
 assert.equal(audioClosed,1);
 assert.ok(stores.every(store=>store.closed===1));
});
for(const mode of ['main','worker']){
 for(const scenario of ['restore stock','restore previous art','both factories reject','initialization fails','ordinary restart',...(mode==='main'?['late factory failure']:[])]){
  test(mode+' room switch failure: '+scenario,async()=>{
   const stores=[],attempts=[],mods=[],art=[{type:'BMP',name:'FAMILYROOM',bytes:Uint8Array.of(1)}];
   let rejection=false;
   globalThis.restartTest={
    openStore(){const store={closed:0,close(){this.closed++;}};stores.push(store);return store;},
    modEvent:event=>mods.push(event),
    makeRuntime(owners,runtime){
     assert.equal(runtime,mode);
     attempts.push(Boolean(owners.uiConfiguration.restoredFamilyRoomArt));
     const fail=rejection;
     if(scenario!=='both factories reject')rejection=false;
     if(fail&&scenario!=='initialization fails'){
      const error=Error('Factory failed');
      if(scenario==='late factory failure')owners.onRuntimeConstruction();
      if(mode==='worker')owners.onFailure(error);
      throw error;
     }
     return {runtime,initialize:async()=>{if(fail)throw Error('Initialization failed');return true;},
      start(){},currentTick:()=>2,snapshot:()=>({tick:2,state:'initialized'}),redToyCarOut:()=>false,close:async()=>true};
    },
   };
   const {root}=dom({fetch:async()=>art,location:{search:'',origin:'https://example.test'},crossOriginIsolated:mode==='worker',
    localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
    AudioContext:class{constructor(){this.state='running';}createGain(){return {gain:{},connect(){}};}async close(){this.state='closed';}},
    requestAnimationFrame:cb=>setImmediate(cb),setTimeout(cb,delay){if(delay===0)return setImmediate(cb);},clearTimeout(){}});
   const session=mountNativeApplicationPage(root,{uiConfiguration:{roomSet:'classic'}});
   await session.start();
   const prior=scenario==='restore previous art';
   if(prior)assert.equal(await session.restart({restoredFamilyRoom:true}),true);
   attempts.length=0;mods.length=0;rejection=true;
   if(scenario==='ordinary restart')assert.equal(await session.restart(),false);
   else assert.equal(await session.restart({restoredFamilyRoom:!prior}),false);
   const recovered=scenario==='restore stock'||prior;
   assert.equal(session.snapshot().phase,recovered?'playing':'failed',String(session.snapshot().error?.stack));
   if(recovered||scenario==='both factories reject'){
    assert.deepEqual(attempts,[!prior,prior]);
    assert.equal(session.snapshot().restoredFamilyRoom,prior);
    const finished=recovered?stores.slice(0,-(mode==='main'?4:1)):stores;
    assert.ok(finished.every(store=>store.closed===1));
    assert.deepEqual(mods,['release','begin','release','begin',...(recovered?[]:['release'])]);
   }else assert.deepEqual(attempts,[scenario!=='ordinary restart']);
   if(recovered)assert.equal(await session.close(),true);
  });
 }
}
for(const mode of ['main','worker'])test(mode+' Gameplay selects a complete room set and the next visit loads the confirmed choice',async t=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,val)=>values.set(key,val),removeItem:key=>values.delete(key)};
 const restored={'Family Room':{},Kitchen:{}};
 let available=true,closes=0,fetches=0,resolveSwitch,rejectSwitch;
 const switches=[],stores=[];
 globalThis.restartTest={
  openStore(){const store={closed:false,close(){this.closed=true;}};stores.push(store);return store;},
  makeRuntime(owners,runtime){
   assert.equal(runtime,mode);
   return {runtime,owners,currentTick:()=>2,redToyCarOut:()=>false,snapshot:()=>({tick:2,state:'initialized'}),
    async initialize(){return true;},start(){},async close(){closes++;return true;},
    switchRoomSet(mode,rooms){switches.push([mode,rooms]);return new Promise((resolve,reject)=>{resolveSwitch=resolve;rejectSwitch=reject;});}};
  },
 };
 function visit(uiConfiguration={}){
  const {root}=dom({location:{search:'',origin:'https://example.test'},crossOriginIsolated:mode==='worker',localStorage:storage,
   fetch:async path=>{assert.equal(path,'/api/restored-room-set');fetches++;if(!available)throw Error('Room files are unavailable');return restored;},
   AudioContext:class{constructor(){this.state='running';}createGain(){return {gain:{},connect(){}};}async close(){}},
   requestAnimationFrame:cb=>setImmediate(cb),setTimeout(cb,delay){if(delay===0)return setImmediate(cb);},clearTimeout(){}});
  const session=mountNativeApplicationPage(root,{uiConfiguration});
  t.after(async()=>{
   if(session.snapshot().phase==='playing')await session.close();
  });
  const findStatus=node=>node.dataset?.gameStatus==='true'?node:node.children.map(findStatus).find(Boolean);
  return {session,doc:root.ownerDocument,status:findStatus(root)};
 }
 const {doc,session,status}=visit({roomSet:'classic'});await session.start();assert.equal(fetches,0);const original=session.runtime;
 function select(value,commandId=1){
  const {uiConfiguration,onOptionsRequest}=session.runtime.owners;
  const node=createBrowserGeneralOptionsExtension({uiConfiguration,onOptionsRequest})(doc);
  const menu=node.focusable().find(control=>control['aria-label']==='Room Set');
  assert.equal(menu.value,session.snapshot().roomSet);menu.value=value;node.finish(1,null,{commandId});
 }
 const settle=async predicate=>{for(let i=0;i<150&&!predicate();i++)await new Promise(resolve=>setImmediate(resolve));assert.ok(predicate());};
 select('restored',2);assert.equal(fetches,0);
 available=false;select('restored');await settle(()=>status.textContent==='Room files are unavailable');assert.equal(closes,0);
 assert.deepEqual(switches,[]);available=true;
 select('restored');await settle(()=>switches.length===1);
 assert.deepEqual(switches[0],['restored',restored]);
 assert.equal(storage.getItem(BROWSER_ROOM_SET_KEY),null);assert.equal(session.snapshot().roomSet,'classic');
 assert.equal(await session.switchRoomSet('restored'),false,'a second request cannot enter during the first');
 rejectSwitch(Error('Room transition failed'));await settle(()=>status.textContent==='Room transition failed');
 assert.equal(storage.getItem(BROWSER_ROOM_SET_KEY),null);assert.equal(session.snapshot().roomSet,'classic');
 const refused=session.switchRoomSet('restored');await settle(()=>switches.length===2);resolveSwitch(false);assert.equal(await refused,false);
 assert.equal(storage.getItem(BROWSER_ROOM_SET_KEY),null);
 select('restored');await settle(()=>switches.length===3);resolveSwitch(true);await settle(()=>storage.getItem(BROWSER_ROOM_SET_KEY)==='restored');
 assert.equal(fetches,2,'a failed fetch is retried and the verified room data survives a refused switch');
 assert.equal(closes,0);assert.equal(session.runtime,original);assert.ok(stores.every(store=>!store.closed));
 assert.equal(session.runtime.owners.uiConfiguration.restoredRoomSet,restored);
 assert.equal(await session.close(),true);
 const next=visit({roomSet:'classic'}).session;await next.start();assert.equal(next.snapshot().roomSet,'restored');
 assert.equal(fetches,3,'a new session loads its own room data');
 assert.equal(next.runtime.owners.uiConfiguration.restoredRoomSet,restored);
 const back=next.switchRoomSet('classic');await settle(()=>switches.length===4);
 assert.deepEqual(switches.at(-1),['classic',null]);assert.equal(storage.getItem(BROWSER_ROOM_SET_KEY),'restored');
 resolveSwitch(true);assert.equal(await back,true);
 assert.equal(storage.getItem(BROWSER_ROOM_SET_KEY),'classic');assert.equal(next.snapshot().roomSet,'classic');
 assert.equal(next.runtime.owners.uiConfiguration.restoredRoomSet,undefined);
 const again=next.switchRoomSet('restored');await settle(()=>switches.length===5);
 assert.equal(fetches,3,'the data loaded on startup is reused after switching to classic');
 assert.deepEqual(switches.at(-1),['restored',restored]);resolveSwitch(true);assert.equal(await again,true);
 assert.equal(await next.close(),true);
 assert.equal(next.snapshot().roomSet,'restored');assert.equal(next.runtime.owners.uiConfiguration.restoredRoomSet,undefined);
 storage.setItem(BROWSER_ROOM_SET_KEY,'classic');
 const saved=visit().session;await saved.start();
 assert.equal(saved.snapshot().roomSet,'classic');assert.equal(fetches,3);await saved.close();
 storage.removeItem(BROWSER_ROOM_SET_KEY);
 const fresh=visit().session;await fresh.start();
 assert.equal(fresh.snapshot().roomSet,'restored');assert.equal(fetches,4);await fresh.close();
 available=false;
 const fallback=visit();await fallback.session.start();
 assert.equal(fallback.session.snapshot().phase,'playing');assert.equal(fallback.session.snapshot().roomSet,'classic');
 assert.equal(fallback.status.textContent,'Room files are unavailable');assert.equal(storage.getItem(BROWSER_ROOM_SET_KEY),null);
});
test.after(()=>{hooks.deregister();delete globalThis.restartTest;});
