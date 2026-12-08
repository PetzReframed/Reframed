import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync}from'node:fs';
import{createBrowserGameStatus}from'../../web/petz/native-application-page.js';
import{createBrowserI18n}from'../../web/shared/browser-i18n.js';
// The backup reminder is a window of its own since 2026-11-23 (tests/shared/browser-backup-reminder.test.mjs), no longer a notice.
test('every notice has the one look: the backup reminder is no longer a notice with colours of its own',()=>{
 const f=fixture();f.api.show('Back up','status',{duration:12000,backupReminder:true});
 assert.equal(f.status.style.background,'#d4d0c8');assert.equal(f.status.style.color,'#000');assert.equal(f.status.dataset.backupReminder,undefined);assert.equal(f.status.parentElement,f.viewport);
});
function fixture(){const callbacks=new Map(),listeners={},view={innerWidth:1200,innerHeight:900,setTimeout(fn){callbacks.set(callbacks.size+1,fn);return callbacks.size;},clearTimeout(){},addEventListener(k,fn){listeners[k]=fn;}},status={ownerDocument:{defaultView:view},style:{},dataset:{},hidden:true,offsetHeight:44,setAttribute(k,v){this[k]=v;}},workspace={children:['native canvas']},viewport={children:[workspace],scrollTop:0,scrollLeft:0,rect:{left:88,top:16,right:1112,bottom:784,width:1024,height:768},getBoundingClientRect(){return this.rect;},append(n){this.children.push(n);n.parentElement=this;},addEventListener(k,fn){listeners['viewport-'+k]=fn;}};return{view,status,workspace,viewport,callbacks,listeners,api:createBrowserGameStatus({status,viewport})};}
test('confirmation is in game viewport outside native replacement and remains a polite input-transparent notice',()=>{const f=fixture();f.api.show('Saved 9 pets in this browser.','status',{duration:6000});assert.equal(f.status.parentElement,f.viewport);assert.equal(f.status.role,'status');assert.equal(f.status['aria-live'],'polite');assert.equal(f.status.style.pointerEvents,'none');assert.equal(f.status.textContent,'Saved 9 pets in this browser.');f.workspace.children=[];assert.ok(f.viewport.children.includes(f.status));assert.equal(f.status.style.top,'56px');assert.equal(f.callbacks.size,1);});
test('stale success timeout cannot hide newer persistent error or newer save confirmation',()=>{const f=fixture();f.api.show('saved','status',{duration:6000});const old=[...f.callbacks.values()][0];f.api.show('save failed','alert');old();assert.equal(f.status.hidden,false);assert.equal(f.status.role,'alert');assert.equal(f.status['aria-live'],'assertive');assert.equal(f.callbacks.size,1);f.api.show('saved again','status',{duration:6000});old();assert.equal(f.status.hidden,false);[...f.callbacks.values()].at(-1)();assert.equal(f.status.hidden,true);});
test('notice follows visible game intersection under mobile resize, document scroll and horizontal viewport scrolling',()=>{const f=fixture();f.view.innerWidth=390;f.view.innerHeight=400;f.viewport.rect={left:8,top:-120,right:382,bottom:280,width:374,height:400};f.viewport.scrollLeft=150;f.viewport.scrollTop=35;f.api.show('long translated status');assert.equal(f.status.style.maxWidth,'350px');assert.equal(f.status.style.left,'337px');assert.equal(f.status.style.top,'163px');assert.equal(f.status.style.visibility,'visible');f.viewport.rect.top=-900;f.viewport.rect.bottom=-500;f.listeners.scroll();assert.equal(f.status.style.visibility,'hidden');f.viewport.rect.top=0;f.viewport.rect.bottom=280;f.view.visualViewport={offsetLeft:0,offsetTop:0,width:390,height:120};f.listeners.resize();assert.equal(f.status.style.visibility,'visible');assert.equal(f.status.style.maxHeight,'104px');});
const source=readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8'),saveBody=source.slice(source.indexOf(' async function savePets(){'),source.indexOf(' async function closeGame('));
function saveFixture(save,phase='playing',allowed=true){const f=fixture(),calls={save:0,controls:0,fatal:0},application={savePets:async()=>{calls.save++;return save();},snapshot:()=>({state:'playing'})};const run=Function('application','gameStatus','t','phase','availability','browserPlayerFileKeys','controls','breadcrumb','view','failed',"let saving=false,importing=false;"+saveBody+';return savePets;')(application,f.api,createBrowserI18n().t,phase,{allowed:()=>allowed},()=>['save'],()=>calls.controls++,()=>{}, {console:{error(){}}},()=>calls.fatal++);return{...f,calls,run};}
test('actual page Save Petz callback reports whole-roster result once in game and preserves gating',async()=>{const f=saveFixture(()=>({saved:9}));assert.deepEqual(await f.run(),{saved:9});assert.equal(f.status.textContent,'Saved 9 pets in this browser.');assert.equal(f.calls.save,1);assert.equal(f.calls.controls,2);for(const args of[['stopped',true],['playing',false]]){const blocked=saveFixture(()=>assert.fail('gated save'),...args);await blocked.run();assert.equal(blocked.calls.save,0);assert.equal(blocked.status.hidden,true);}});
test('actual save failure remains an alert and a later successful manual retry replaces it',async()=>{let fail=true;const f=saveFixture(()=>{if(fail)throw Error('disk');return{saved:1};});await f.run();assert.equal(f.status.role,'alert');assert.equal(f.status.hidden,false);fail=false;await f.run();assert.equal(f.status.role,'status');assert.equal(f.status.textContent,'Saved 1 pet in this browser.');assert.equal(f.calls.save,2);assert.equal(f.calls.fatal,0);});

test('partial save details remain persistent while successful saves alone expire',async()=>{const partial=saveFixture(()=>({saved:2,cancelled:1}));await partial.run();assert.equal(partial.status.textContent,'Saved 2 pets; 1 could not be saved.');assert.equal(partial.callbacks.size,0);assert.equal(partial.status.style.background,'#d4d0c8');assert.equal(partial.status.style.borderRadius,'0');});
test('actual import callback preserves persistent idle and reload instructions',async()=>{const body=source.slice(source.indexOf(' const queuedImports=[];'),source.indexOf(' // Each transfer opens'));for(const phase of['idle','playing']){const f=fixture(),commits=[],run=Function('gameStatus','phase','t','storage','nativeUnixTime','browserImportPetKeys','availability','controls','fileInput',"let importing=false,saving=false;"+body+';return importPet;')(f.api,phase,createBrowserI18n().t,async()=>({commit:async row=>commits.push(row)}),()=>123,()=>['import'],{allowed:()=>true},()=>{},{value:'chosen'});assert.equal(await run({name:'literal.pet',arrayBuffer:async()=>Uint8Array.of(1,2).buffer}),true);assert.equal(commits.length,1);assert.equal(f.status.textContent,createBrowserI18n().t(phase==='idle'?'import.idle':'import.reload'));assert.equal(f.callbacks.size,0);assert.equal(f.status.hidden,false);}});
test('Close and other instructions default to persistent notices',()=>{const f=fixture();f.api.show(createBrowserI18n().t('status.closed'));assert.equal(f.callbacks.size,0);assert.equal(f.status.hidden,false);});
// Put in a frame... closes the Picture Gallery and says which frame shows the picture. That notice used to stay over
// the game, through scene changes, because the window's notify gave the status line no duration.
test('the Picture Gallery notice that a picture is in a frame goes away by itself',()=>{
 const body=source.slice(source.indexOf(' function openPictureGallery('),source.indexOf(' // After its Reload game')),callback=body.match(/notify:(text=>gameStatus\.show\([^)]*\))/)?.[1];
 assert.ok(callback,'the Picture Gallery notify callback');
 const f=fixture(),notify=Function('gameStatus','return '+callback)(f.api),text=createBrowserI18n().t('pictureGallery.putDone',{frame:'Yellow Picture Frame'});
 notify(text);
 assert.equal(f.status.textContent,'The picture is in the Yellow Picture Frame.');assert.equal(f.status.role,'status');assert.equal(f.status.hidden,false);assert.equal(f.callbacks.size,1);
 [...f.callbacks.values()].at(-1)();assert.equal(f.status.hidden,true);
});

test('legitimate new launch clears old idle instructions but gated or already-playing calls preserve notices',async()=>{
 const handler=source.match(/^ async function launch\([^]*?^ \}/m)?.[0];
 assert.ok(handler,'page launch handler');
 const t=createBrowserI18n().t;
 for(const {phase,allowed,pending=false,starts=false} of [
  {phase:'idle',allowed:true,starts:true},
  {phase:'idle',allowed:false},
  {phase:'playing',allowed:true},
  {phase:'idle',allowed:true,pending:true},
 ]){
  const f=fixture(),events=[],start={disabled:false},failures=[];
  f.api.show('Import instruction');
  // Stop at the real capability check, before audio, asset loading or game construction.
  const dependencies={
   gameStatus:f.api,desktopUpdate:{pending},availability:{allowed:key=>key==='toolbar.start'&&allowed},phase,t,start,
   importing:false,launchConfiguration:()=>{events.push('configuration');return {};},
   breadcrumb:value=>events.push(value),showProgress:value=>events.push(value),view:f.view,
   capabilityApi:{probe:()=>({missing:{required:['fixture capability']}})},failed:reason=>failures.push(reason),
  };
  const launch=Function(...Object.keys(dependencies),handler+';return launch;')(...Object.values(dependencies));
  await launch();
  assert.equal(f.status.hidden,starts);
  assert.equal(start.disabled,starts);
  assert.deepEqual(events,starts?['configuration','run',t('progress.files')]:[]);
  assert.deepEqual(failures.map(error=>error.name),starts?['UnsupportedBrowser']:[]);
  if(!starts)assert.equal(f.status.textContent,'Import instruction');
 }
});
