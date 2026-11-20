import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserMobileControls} from '../../web/petz/browser-mobile-controls.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeRedToyCarView,createNativeRedToyCar,NATIVE_RED_TOY_CAR} from '../../web/petz/native-red-toy-car.js';
import {createNativeRedToyCarGoals} from '../../web/petz/native-red-toy-car-goals.js';
const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
function dom(){const doc=new EventTarget();doc.defaultView=new EventTarget();doc.defaultView.navigator={maxTouchPoints:2};doc.createElement=()=>{const node=new EventTarget();Object.assign(node,{ownerDocument:doc,style:{},dataset:{},attrs:new Map(),children:[],captured:new Set(),setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},appendChild(c){this.children.push(c);c.parent=this;},remove(){this.parent.children=this.parent.children.filter(c=>c!==this);},setPointerCapture(id){this.captured.add(id);},hasPointerCapture(id){return this.captured.has(id);},releasePointerCapture(id){this.captured.delete(id);},getBoundingClientRect:()=>({left:0,top:0})});return node;};return doc;}
function fire(node,type,values={}){const e=new Event(type,{cancelable:true});Object.assign(e,values);node.dispatchEvent(e);return e;}
test('touch and physical arrows retain independent ownership; clear, blur, invalid keys and disposal',()=>{const doc=dom(),input=createBrowserApplicationInputPlatform({container:doc.createElement()}),get=input.hostServices.getAsyncKeyState;
 input.setTouchArrow(38,true);assert.equal(get(38),-32767);fire(doc,'keydown',{keyCode:38});input.setTouchArrow(38,false);assert.ok(get(38)&32768);input.setTouchArrow(38,true);fire(doc,'keyup',{keyCode:38});assert.ok(get(38)&32768);input.setTouchArrow(null);assert.equal(get(38)&32768,0);
 input.setTouchArrow(39,true);fire(doc.defaultView,'blur');assert.equal(get(39)&32768,0);assert.throws(()=>input.setTouchArrow(65,true));assert.throws(()=>input.setTouchArrow(38,1));input.dispose();assert.throws(()=>input.setTouchArrow(38,true),/disposed/);
});
test('real touch pad drives original car keyboard branches without replacing native predicates or RNG',()=>{const doc=dom(),container=doc.createElement(),controls=doc.createElement(),input=createBrowserApplicationInputPlatform({container}),api=createBrowserMobileControls({container,controls,onArrow:input.setTouchArrow});const [,toggle,pad]=controls.children[0].children;fire(toggle,'click');assert.equal(pad.hidden,false);
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),world={...h.hostServices,...input.hostServices,getNativeRedToyCarStackBytes:(_a,n)=>new Uint8Array(n),getForegroundWindow:()=>1,getWindowThreadProcessId:()=>7,getCurrentThreadId:()=>7,nextRandom:()=>assert.fail('held keys must not draw RNG')},actor=nativeRedToyCarView(world.allocateNativePetConstruction(NATIVE_RED_TOY_CAR.size)),core=createNativeRedToyCar(world);core.beforePublish(actor);actor.execution.field3c90=0;const goals=createNativeRedToyCarGoals(world);
 const last=()=>{const s=actor.execution,b=h.bytes(s.field3c78,(s.field3c7c-1)*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 for(const [index,goal,turn]of [[0,1],[1,2],[2,4,1],[3,4,0]]){const button=pad.children[index];assert.equal(button.style.minHeight,'44px');assert.equal(fire(button,'pointerdown',{pointerId:10,button:0}).defaultPrevented,true);assert.equal(goals.userGoal(),1);goals.setNewGoalList(actor);assert.equal(last(),goal);if(turn!==undefined)assert.equal(actor.execution.flag3c94,turn);fire(button,'pointerup',{pointerId:10});assert.equal(goals.userGoal(),0);}
 // Multiple arrows keep the original Up/Down/Left/Right priority, with independent pointer release.
 fire(pad.children[0],'pointerdown',{pointerId:1,button:0});fire(pad.children[2],'pointerdown',{pointerId:2,button:0,isPrimary:false});goals.setNewGoalList(actor);assert.equal(last(),1);fire(pad.children[0],'pointercancel',{pointerId:1});goals.setNewGoalList(actor);assert.equal(last(),4);fire(pad.children[2],'lostpointercapture',{pointerId:2});assert.equal(goals.userGoal(),0);
 for(let i=0;i<20;i++){goals.setNewGoalList(actor);assert.equal(last(),0);}assert.equal(actor.execution.field3c90,0);
 fire(pad.children[0],'pointerdown',{pointerId:3,button:0});fire(toggle,'click');assert.equal(goals.userGoal(),0);fire(toggle,'click');fire(pad.children[0],'pointerdown',{pointerId:4,button:0});fire(doc.defaultView,'blur');assert.equal(goals.userGoal(),0);fire(pad.children[0],'pointerdown',{pointerId:5,button:0});api.dispose();assert.equal(goals.userGoal(),0);assert.equal(controls.children.length,0);
 core.clearGoals(actor);world.freeNativePetConstruction(actor);assert.equal(h.diagnostics().heapAllocations,0);assert.equal(h.stackDiagnostics().frames,0);input.dispose();
});
test('Red Toy Car keeps driving while a player hands the same touch arrow to another finger',()=>{
 const doc=dom(),container=doc.createElement(),controls=doc.createElement(),input=createBrowserApplicationInputPlatform({container}),edges=[];
 const api=createBrowserMobileControls({container,controls,onArrow(code,down){edges.push([code,down]);input.setTouchArrow(code,down);}});
 const [,toggle,pad]=controls.children[0].children,up=pad.children[0];
 const goals=createNativeRedToyCarGoals({...input.hostServices,getForegroundWindow:()=>1,getWindowThreadProcessId:()=>7,getCurrentThreadId:()=>7});
 fire(toggle,'click');
 for(const ending of ['pointerup','pointercancel','lostpointercapture']){
  edges.length=0;
  fire(up,'pointerdown',{pointerId:1,button:0,pointerType:'touch'});
  fire(up,'pointerdown',{pointerId:2,button:0,pointerType:'touch',isPrimary:false});
  fire(up,ending,{pointerId:1});
  assert.equal(goals.userGoal(),1);
  assert.equal(up.attrs.get('aria-pressed'),'true');
  fire(up,'pointerup',{pointerId:2});
  assert.equal(goals.userGoal(),0);
  assert.deepEqual(edges,[[38,true],[38,false]]);
 }
 edges.length=0;
 fire(up,'pointerdown',{pointerId:3,button:0});
 fire(up,'pointerdown',{pointerId:4,button:0});
 fire(doc.defaultView,'blur');
 assert.equal(goals.userGoal(),0);
 assert.equal(up.captured.size,0);
 assert.deepEqual(edges,[[38,true],[38,false]]);
 api.dispose();input.dispose();
});
test('actual MAIN method and host/worker command transport reach the same held-key owner and preserve foreground',async()=>{
 const source=read('browser-native-application.js'),methodStart=source.indexOf('function setTouchArrow(code,held)'),method=source.slice(methodStart,source.indexOf(String.fromCharCode(10),methodStart));
 const doc=dom(),input=createBrowserApplicationInputPlatform({container:doc.createElement()}),client={focus:o=>{assert.deepEqual(o,{preventScroll:true});focuses++;}};let focuses=0;
 let foreground=123,busy=false,running=true,frames=0;const main=new Function('input','windows','world','state','loop','debugBusy','heap','messages',method+';return setTouchArrow;')(input,{clientElement:()=>assert.fail('must not steal focus'),hostServices:{getForegroundWindow:()=>foreground}},{getShlGlobals:()=>({field540:123})},'initialized',{diagnostics:()=>({running})},()=>busy,{stackDiagnostics:()=>({frames})},{diagnostics:()=>({faulted:false})});
 const worker=read('browser-native-application-worker.js'),commands=new Function('application','const create=()=>{};'+worker.slice(worker.indexOf('const commands='),worker.indexOf('\nself.onmessage='))+';return commands;')({setTouchArrow:main});
 let receive,hostWorker;const host=read('browser-native-application-host.js'),body=host.slice(host.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
 class Worker{constructor(){hostWorker=this;}postMessage(m){queueMicrotask(()=>{let value;try{value=m.name==='create'?true:commands[m.name](...m.args);receive({k:'result',i:m.i,v:value});}catch(e){receive({k:'result',i:m.i,e:{m:e.message,n:e.name}});}});}terminate(){}}
 const factory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker',body+';return createBrowserNativeApplicationWorker;')(()=>true,({onMessage})=>{receive=onMessage;return{buffer:{},roots:{},presenter:{}};});
 const remote=await factory({container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({})});assert.ok(hostWorker);
 assert.equal(await remote.setTouchArrow(38,true),true);assert.ok(input.hostServices.getAsyncKeyState(38)&32768);assert.equal(focuses,0);await remote.setTouchArrow(38,false);assert.equal(input.hostServices.getAsyncKeyState(38)&32768,0);assert.equal(focuses,0);await assert.rejects(remote.setTouchArrow(65,true),/arrow key/);for(const kind of ['modal','busy','stopped','pending']){foreground=kind==='modal'?999:123;busy=kind==='busy';running=kind!=='stopped';frames=kind==='pending'?1:0;assert.equal(await remote.setTouchArrow(38,true),false,kind);assert.equal(input.hostServices.getAsyncKeyState(38)&32768,0,kind);}assert.equal(focuses,0);foreground=123;busy=false;running=true;frames=0;await remote.setTouchArrow(38,true);fire(doc,'keydown',{keyCode:39});const stopText=source.slice(source.indexOf('function stop(){'),source.indexOf('world.postQuitMessage='));let paused=false;const stop=new Function('input','state','loop','presenter',stopText+';return stop;')(input,'initialized',{diagnostics:()=>({running}),stop:()=>{running=false;}},{setPaused:value=>{paused=value;}});stop();assert.equal(paused,true);assert.equal(input.hostServices.getAsyncKeyState(38)&32768,0);assert.ok(input.hostServices.getAsyncKeyState(39)&32768,'stop preserves physical keys');assert.equal(await remote.setTouchArrow(38,true),false,'late press cannot resurrect stopped input');input.dispose();
});
