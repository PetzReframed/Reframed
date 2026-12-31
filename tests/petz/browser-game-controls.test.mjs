import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountNativeApplicationPage} from '../../web/petz/native-application-page.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {dom} from './browser-application-dom-fixture.mjs';
const source=readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8');
const descendants=node=>(node.children??[]).flatMap(child=>[child,...descendants(child)]);
function mounted(){const f=dom({matchMedia:query=>({matches:query==='(pointer: coarse)',addEventListener(){},removeEventListener(){}})});f.session=mountNativeApplicationPage(f.root);f.page=f.root.children[0];f.layer=descendants(f.root).find(n=>n.dataset.gameControls==='true');f.viewport=f.layer.parentElement;f.workspace=f.viewport.children.find(n=>n['aria-label']==='Game area')??f.viewport.children[0];[f.nav]=f.layer.children;f.touch=f.page.children.find(n=>n.dataset.touchBar==='true');return f;}
test('right-click cancels the browser context menu across the entire page and workspace',()=>{
 const windowEvents=[];
 const f=dom({
  matchMedia:query=>({matches:query==='(pointer: coarse)',addEventListener(){},removeEventListener(){}}),
  addEventListener(type,fn,options){windowEvents.push({type,fn,options});}
 });
 mountNativeApplicationPage(f.root);
 const layer=descendants(f.root).find(n=>n.dataset.gameControls==='true');
 const workspace=layer.parentElement.children.find(n=>n['aria-label']==='Game area')??layer.parentElement.children[0];
 const winContext=windowEvents.filter(e=>e.type==='contextmenu');
 assert.equal(winContext.length,1);
 assert.deepEqual(winContext[0].options,{capture:true});
 let windowCanceled=false;
 winContext[0].fn({preventDefault(){windowCanceled=true;}});
 assert.equal(windowCanceled,true);
 for(const ancestor of ['[data-desktop-client]','[data-native-popup]','input','button']){
  let canceled=false;
  const target={closest:selector=>selector.split(',').some(part=>part.trim()===ancestor)?workspace:null};
  workspace.listeners.contextmenu({target,preventDefault(){canceled=true;}});
  assert.equal(canceled,true,ancestor);
 }
});
test('actual page owns the File menu over the game and the touch bar outside it, across native workspace replacement',()=>{
 const f=mounted();assert.equal(f.viewport.parentElement,f.page);assert.equal(f.layer.parentElement,f.viewport);assert.notEqual(f.layer.parentElement,f.workspace);
 assert.equal(f.layer.style.pointerEvents,'none');assert.equal(f.layer.style.inset,'0');assert.deepEqual(f.layer.children,[f.nav]);
 // The touch bar is the viewport's next sibling: in the page flow below the game, never over it.
 assert.equal(f.touch.parentElement,f.page);assert.equal(f.page.children.indexOf(f.touch),f.page.children.indexOf(f.viewport)+1);assert.equal(descendants(f.viewport).includes(f.touch),false);
 assert.equal(f.touch.style.position,undefined);assert.equal(f.touch.style.bottom,undefined);assert.equal(f.touch.style.maxWidth,'100%');
 assert.equal(f.nav.hidden,false);assert.equal(f.touch.hidden,true);assert.ok(descendants(f.nav).some(n=>n.textContent==='File'));
 const group=f.touch.children[0];assert.equal(group.dataset.mobileControls,'true');assert.equal(group.hidden,false);assert.equal(group.children[0].style.minHeight,'44px');assert.equal(group.style.width,'fit-content');
 const frame=f.doc.createElement('canvas');f.workspace.replaceChildren(frame);
 assert.equal(f.layer.parentElement,f.viewport);assert.ok(f.viewport.children.includes(f.layer));assert.equal(f.touch.parentElement,f.page);assert.equal(f.touch.children[0],group);assert.ok(descendants(f.nav).some(n=>n.textContent==='File'));
 assert.equal(descendants(f.root).some(n=>['Close game','View error report'].includes(n.textContent)),false);
 assert.ok(f.page.children.every(n=>n===f.viewport||n===f.touch||n.hidden),'the touch bar is the only page control outside the game');
});
test('actual controls callback keeps idle menu visible during load until native menubar mounts, keeps touch phases separate, and withdraws arrow keys outside play',()=>{
 const f=mounted(),begin=source.indexOf(' const nativeMenuMounted='),end=source.indexOf(' // Startup phases',begin);assert.ok(begin>=0&&end>begin);
 const controlsBody=source.slice(begin,end).replace(/const fileControlsObserver=.*?;\n/s,'');
 let releases=0,syncs=0,nativeMenu=false;const withdrawn=[];
 const workspace={querySelector:selector=>nativeMenu&&selector==='[role=menubar]'?{}:null};
 const controls=Function('mobileControls','idleMenu','touchControls','availability','start','syncFileControls','overlay','progress','syncRateOverlay','workspace',`let phase='idle',importing=false;${controlsBody};return value=>{phase=value;controls();};`)({releaseArrows(){releases++;},setArrows(value){withdrawn.push(value);}},f.nav,f.touch,createUiAvailability({}),f.doc.createElement('button'),()=>syncs++,{style:{}},{hidden:true},()=>{},workspace);
 for(const phase of ['idle','loading','awaiting-audio','initializing','playing','stopped','failed','closed']){
  const before=releases;controls(phase);
  assert.equal(f.nav.hidden,!['idle','closed','loading','awaiting-audio','initializing'].includes(phase),phase);
  assert.equal(f.touch.hidden,phase!=='playing',phase);
  assert.equal(releases-before,phase==='playing'?0:1,phase);
 }
 nativeMenu=true;controls('initializing');assert.equal(f.nav.hidden,true,'hides idle menu once native menubar mounts');
 assert.equal(syncs,9);assert.deepEqual(withdrawn,[false,false,false,false,false,false,false,false]);
});
test('cancelling a slow exit confirmation resumes car arrows and backup reminders',()=>{
 const start=source.indexOf(' function sampleWhilePlaying('),end=source.indexOf(' const picturePicker=',start);
 assert.ok(start>=0&&end>start);
 const timers=new Map(),seen=[],view={setTimeout(callback,delay){
  assert.equal(timers.has(delay),false,'each poll owns one timer');
  timers.set(delay,callback);
 }};
 // The page asks the backup reminder (shared/browser-backup-reminder.js) each five seconds while the game plays; the reminder decides.
 const watch=Function('view','sampleErrorContext','backupReminder','mobileControls','application',
  `let phase='playing';${source.slice(start,end)} return {start(){sampleWhilePlaying();watchToyCar();},phase(value){phase=value;}};`
 )(view,()=>seen.push('context'),{sample:()=>seen.push('reminder')},{visible:true,setArrows:value=>seen.push(value)},{redToyCarOut:()=>true,snapshot:()=>assert.fail('car visibility requested full gameplay diagnostics')});
 const tick=delay=>{const callback=timers.get(delay);assert.equal(typeof callback,'function');timers.delete(delay);callback();};
 watch.start();assert.deepEqual(seen,['context','reminder',true]);seen.length=0;
 watch.phase('closing');tick(500);tick(5000);assert.deepEqual(seen,[]);
 watch.phase('playing');tick(500);tick(5000);assert.deepEqual(seen,[true,'context','reminder']);
 watch.phase('closed');tick(500);tick(5000);assert.equal(timers.size,0);
});
test('real touch module selects the mode on the native workspace from the bar outside the game',()=>{
 const f=mounted(),group=f.touch.children[0],[lift]=group.children;lift.listeners.click();assert.equal(f.workspace['data-touch-mode'],'lift');assert.equal(lift['aria-pressed'],'true');assert.equal(lift.style.background,'#285b60');assert.equal(group.style.flexWrap,'wrap');
 assert.equal(f.session.snapshot().phase,'idle');
});
