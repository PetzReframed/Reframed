import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountNativeApplicationPage} from '../web/native-application-page.js';
import {createUiAvailability} from '../web/ui-availability.js';
// Reuse the existing minimal page DOM without importing its test registrations.
const fixtureSource=readFileSync(new URL('./ui-availability.test.mjs',import.meta.url),'utf8');
const fixtureStart=fixtureSource.indexOf('function dom(view={}){'),fixtureEnd=fixtureSource.indexOf('// Every button',fixtureStart);
assert.ok(fixtureStart>=0&&fixtureEnd>fixtureStart);
const dom=Function(fixtureSource.slice(fixtureStart,fixtureEnd)+';return dom;')();
const source=readFileSync(new URL('../web/native-application-page.js',import.meta.url),'utf8');
const descendants=node=>(node.children??[]).flatMap(child=>[child,...descendants(child)]);
function mounted(){const f=dom({matchMedia:query=>({matches:query==='(pointer: coarse)',addEventListener(){},removeEventListener(){}})});f.session=mountNativeApplicationPage(f.root);f.page=f.root.children[0];f.layer=descendants(f.root).find(n=>n.dataset.gameControls==='true');f.viewport=f.layer.parentElement;f.workspace=f.viewport.children.find(n=>n['aria-label']==='Game area')??f.viewport.children[0];[f.nav,f.touch]=f.layer.children;return f;}
test('actual page owns File and touch controls inside stable game viewport across native workspace replacement',()=>{
 const f=mounted();assert.equal(f.viewport.parentElement,f.page);assert.equal(f.layer.parentElement,f.viewport);assert.notEqual(f.layer.parentElement,f.workspace);
 assert.equal(f.layer.style.pointerEvents,'none');assert.equal(f.layer.style.inset,'0');assert.equal(f.touch.style.bottom,'8px');assert.equal(f.touch.style.maxHeight,'45%');assert.equal(f.touch.style.overflow,'auto');
 assert.equal(f.nav.hidden,false);assert.equal(f.touch.hidden,true);assert.ok(descendants(f.nav).some(n=>n.textContent==='File'));
 const group=f.touch.children[0];assert.equal(group.dataset.mobileControls,'true');assert.equal(group.hidden,false);assert.equal(group.children[0].style.minHeight,'44px');
 // The strip spans the game's bottom edge but only its buttons take presses, so the game below stays reachable.
 assert.equal(f.touch.style.pointerEvents,'none');assert.equal(group.style.pointerEvents,'auto');assert.equal(group.style.width,'fit-content');
 const frame=f.doc.createElement('canvas');f.workspace.replaceChildren(frame);
 assert.equal(f.layer.parentElement,f.viewport);assert.ok(f.viewport.children.includes(f.layer));assert.equal(f.touch.children[0],group);assert.ok(descendants(f.nav).some(n=>n.textContent==='File'));
 assert.equal(descendants(f.root).some(n=>['Close game','View error report'].includes(n.textContent)),false);
 assert.ok(f.page.children.every(n=>n===f.viewport||n.hidden),'no visible outside-game page controls');
});
test('actual controls callback keeps idle menu and touch phases separate and releases held keys outside play',()=>{
 const f=mounted(),begin=source.indexOf(' function controls(){'),end=source.indexOf(' // Startup phases',begin);assert.ok(begin>=0&&end>begin);
 let releases=0,syncs=0;const controls=Function('mobileControls','idleMenu','touchControls','availability','start','syncFileControls','overlay','progress','syncRateOverlay',`let phase='idle',importing=false;${source.slice(begin,end)};return value=>{phase=value;controls();};`)({releaseArrows(){releases++;}},f.nav,f.touch,createUiAvailability({}),f.doc.createElement('button'),()=>syncs++,{style:{}},{hidden:true},()=>{});
 for(const phase of ['idle','loading','playing','stopped','failed','closed']){const before=releases;controls(phase);assert.equal(f.nav.hidden,!['idle','closed'].includes(phase),phase);assert.equal(f.touch.hidden,phase!=='playing',phase);assert.equal(releases-before,phase==='playing'?0:1,phase);}
 assert.equal(syncs,6);
});
test('real touch module preserves outer overlay geometry and native workspace ownership',()=>{
 const f=mounted(),group=f.touch.children[0],lift=group.children[1];lift.listeners.click();assert.equal(f.workspace['data-touch-mode'],'lift');assert.equal(f.touch.style.left,'8px');assert.equal(f.touch.style.right,'8px');assert.equal(f.touch.style.bottom,'8px');assert.equal(f.touch.style.position,'absolute');assert.equal(group.style.flexWrap,'wrap');
});
