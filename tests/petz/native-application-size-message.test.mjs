import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';

// PetzApp::DoWndProc 403590 case 5 (WM_SIZE): SetShlRect 479140 with the client
// size, XSoundPauseAll 48c830(wParam==SIZE_MINIMIZED), then, when not minimized,
// for the main window and Application +c == 2, Oberon::FixSpritesOffscreen
// 4ce3a0 on 66a810. The Maximize and Restore buttons reach this path; the port
// stopped there ("requires nativeApplicationMessage4ce3a0").
function setup(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},events=[];
 const app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48))),shell=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x800))).record(0,0x800);
 const options=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x200))).record(0,0x200);
 const raw=world.allocateNativePetConstruction(0xaf4);raw.fill(0);const area=createNativeAreaStorage(heap,raw);area.field0={address:123};
 const actors=[1,2].map(id=>({execution:{field0:{address:200+id},id}}));area.field110=world.allocateNativePetConstruction(8);actors.forEach((a,i)=>heap.pointerWords(area.field110)[i]=a);area.field114=2;area.field118=2;
 const hwnd={main:true};shell.field540=hwnd;app.fieldc=2;
 Object.assign(world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,global66a810:{field5c:2},global66a820:area,global663500:null,isNativeSceneActorUnavailable:()=>false,
  getNativeApplicationMessageStackBytes:n=>new Uint8Array(n).fill(0x5a),nativeApplicationMessage4ce4b0:()=>0,defWindowProcA:()=>0,
  nativeApplicationMessage48c830:paused=>events.push(['pause',paused]),
  invokeNativeAreaActivationVirtual:(state,table,slot)=>{assert.equal(slot,0x208);assert.equal(table,state.field0);events.push(['fix',state.id]);}});
 return {heap,world,app,shell,events,hwnd,api:createNativeApplicationMessages(world)};
}
const view=(heap,shell)=>{const b=heap.bytes(shell,0x2ac,16),d=new DataView(b.buffer,b.byteOffset,16);return [0,4,8,12].map(o=>d.getInt32(o,true));};
test('WM_SIZE maximized or restored sets the Shell rectangle, resumes sound and runs FixSpritesOffscreen 4ce3a0',()=>{
 for(const kind of [2,0]){
  const f=setup();
  assert.equal(f.api.dispatch(f.app,f.hwnd,5,kind,(718<<16)|1020),0);
  assert.deepEqual(view(f.heap,f.shell),[0,0,1020,718]);assert.equal(f.shell.flag29,0);
  assert.deepEqual(f.events,[['pause',0],['fix',1],['fix',2]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('WM_SIZE minimized pauses sound and does not fix sprites',()=>{
 const f=setup();assert.equal(f.api.dispatch(f.app,f.hwnd,5,1,0),0);
 assert.equal(f.shell.flag29,1);assert.deepEqual(f.events,[['pause',1]]);
});
