import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserLanguageSettings} from '../../web/petz/browser-language-settings.js';
import {suppressBrowserContextMenu} from '../../web/shared/browser-game-page.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {notifyPetzUpdateFeed} from '../../web/petz/browser-intro-pages.js';
const source=readFileSync(new URL('../../web/petz/app.js',import.meta.url),'utf8');
// Execute the actual entry body, replacing only its module bindings with deferred services.
const body=source.replace(/^import .*;\r?\n/gm,'').replace('export let applicationSession','let applicationSession').replace("import('./native-application-page.js')",'loadPage()');
const execute=new (Object.getPrototypeOf(async function(){}).constructor)('document','window','console','createBrowserLanguageSettings','suppressBrowserContextMenu','createBrowserI18n','loadUiConfiguration','loadBrowserHelpMenu','loadIntroPages','loadPage','notifyPetzUpdateFeed',body+'\nreturn applicationSession;');
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(notify=notifyPetzUpdateFeed){
 const status={textContent:'Loading Petz Reframed…',role:'status',setAttribute(k,v){this[k]=v;}},root={hidden:false,children:[status],replaceChildren(...children){this.children=children;}},document={body:root,documentElement:{},getElementById:id=>id==='bootstrap-status'?status:null};
 const gates=Array.from({length:4},deferred),calls=[],errors=[],listeners=[],i18n=createBrowserI18n({messages:{'progress.bootstrapSettings':'Settings pending','progress.bootstrapInterface':'Interface pending','error.bootstrap':'Bootstrap failed'}});
 const loaders=gates.map((gate,index)=>()=>{calls.push(index);return gate.promise;});
 const view={localStorage:null,addEventListener(type,fn,options){listeners.push([type,fn,options]);}};
 const result=execute(document,view,{error:e=>errors.push(e)},createBrowserLanguageSettings,suppressBrowserContextMenu,()=>i18n,...loaders,notify);
 assert.equal(listeners[0]?.[0],'contextmenu');
 return{status,root,document,gates,calls,errors,result,ready(){for(let i=0;i<3;i++)gates[i].resolve(i===0?{hidden:['toolbar.start']}:i===1?{topics:[]}:{pages:[]});}};
}
test('HTML provides a visible accessible fallback even before entry imports finish',()=>{
 const html=readFileSync(new URL('../../web/petz/index.html',import.meta.url),'utf8');
 assert.match(html,/<p id="bootstrap-status" role="status" aria-live="polite">Loading Petz Reframed…<\/p>/);
 assert.match(html,/<script id="game-entry" type="module" src="\/petz\/app.js"><\/script>/);
 assert.doesNotMatch(html,/<body[^>]*hidden|<button|<input/);
});
test('slow configuration keeps localized status visible and does not import or expose controls',async()=>{
 const f=fixture();assert.deepEqual(f.calls,[0,1,2]);assert.equal(f.root.hidden,false);assert.equal(f.status.textContent,'Settings pending');
 f.gates[0].resolve({hidden:['toolbar.start']});f.gates[1].resolve({topics:[]});await settle();assert.deepEqual(f.calls,[0,1,2]);assert.deepEqual(f.root.children,[f.status]);
 f.gates[2].resolve({pages:[]});await settle();assert.deepEqual(f.calls,[0,1,2,3]);assert.equal(f.status.textContent,'Interface pending');assert.equal(f.root.hidden,false);
 let mounted;const session={};f.gates[3].resolve({mountNativeApplicationPage:(root,options)=>{mounted=options;root.replaceChildren({tag:'game'});return session;}});
 assert.equal(await f.result,session);assert.equal(mounted.autoStart,true);assert.deepEqual(mounted.uiConfiguration,{hidden:['toolbar.start'],introPages:{pages:[]}});assert.deepEqual(mounted.helpMenu,{topics:[]});assert.equal(mounted.language.locale,'en');assert.equal(f.document.documentElement.lang,'en');assert.deepEqual(f.root.children,[{tag:'game'}]);assert.deepEqual(f.errors,[]);
});
test('the update feed receives the configured URL after a web mount and stays off on desktop',async()=>{
 const updateFeedUrl='https://directory.example/frame.php',pages={pages:[]};
 for(const desktopBuild of [false,true]){
  const calls=[],session={};
  const f=fixture((view,introPages,url)=>calls.push([introPages,url]));
  f.gates[0].resolve({desktopBuild,updateFeedUrl});
  f.gates[1].resolve({topics:[]});
  f.gates[2].resolve(pages);
  f.gates[3].resolve({mountNativeApplicationPage(){calls.push('mount');return session;}});
  assert.equal(await f.result,session);
  assert.deepEqual(f.errors,[]);
  assert.deepEqual(calls,desktopBuild?['mount']:['mount',[pages,updateFeedUrl]]);
 }
});
for(const index of [0,1,2,3])test(`bootstrap dependency ${index} failure shows a localized alert without controls`,async()=>{
 const f=fixture(),error=Error('dependency failed');if(index===3){f.ready();await settle();}f.gates[index].reject(error);
 assert.equal(await f.result,null);assert.equal(f.root.hidden,false);assert.deepEqual(f.root.children,[f.status]);assert.equal(f.status.role,'alert');assert.equal(f.status.textContent,'Bootstrap failed dependency failed');assert.deepEqual(f.errors,[error]);if(index!==3)assert.deepEqual(f.calls,[0,1,2]);
 for(const [i,gate]of f.gates.entries())if(i!==index)gate.resolve(i===3?{mountNativeApplicationPage:()=>assert.fail('late dependency must not mount controls')}:{});
 await settle();assert.equal(f.root.hidden,false);assert.deepEqual(f.root.children,[f.status]);assert.equal(f.status.role,'alert');assert.equal(f.status.textContent,'Bootstrap failed dependency failed');assert.deepEqual(f.errors,[error]);
});
test('mount failure replaces partial controls with the localized error',async()=>{
 const f=fixture();f.ready();await settle();const error=Error('mount failed');f.gates[3].resolve({mountNativeApplicationPage:root=>{root.replaceChildren({tag:'button'});throw error;}});
 assert.equal(await f.result,null);assert.deepEqual(f.root.children,[f.status]);assert.equal(f.status.role,'alert');assert.equal(f.status.textContent,'Bootstrap failed mount failed');assert.equal(f.root.hidden,false);assert.deepEqual(f.errors,[error]);
});

test('the pregame page loads before either runtime asset loader is available', async () => {
  const guard = registerHooks({
    resolve(name, context, next) {
      if (/\/(native-asset-store|native-application-loader)\.js$/.test(name)) {
        throw Error('Runtime assets requested while loading the pregame page');
      }
      return next(name, context);
    },
  });
  try {
    const page = await import('../../web/petz/native-application-page.js?preload');
    assert.equal(typeof page.mountNativeApplicationPage, 'function');
  } finally {
    guard.deregister();
  }
});
