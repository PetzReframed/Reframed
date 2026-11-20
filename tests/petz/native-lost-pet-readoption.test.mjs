import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativeAdoptionBackgroundConstruction} from '../../web/petz/native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundUpdate} from '../../web/petz/native-adoption-background-update.js';
import {createNativeApplicationCommands} from '../../web/petz/native-application-commands.js';
import {createNativeWorldAdmission} from '../../web/petz/native-world-admission.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';

// The Lost and Found board's LargePost with one runaway on it, the Application
// whose +20 vector is CommandList 6587e0, and the pet's PetzInfo with neglect
// (biorhythm 7, the recovered trait 5a95bc) at its own runaway limit +28.
function fixture({limit=91,history=0}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
 const ctor=createNativeAdoptionBackgroundConstruction(world),board=ctor.construct(world.allocateNativePetConstruction(0x3c84),module),post=ctor.construct(world.allocateNativePetConstruction(0x3c84),module,'post');post.execution.field3c74=board;board.execution.field3c6c=post;
 const info=prepareNativePetzInfoStorage(heap,world.allocateNativePetConstruction(0x5bc88));info.field9b0.field0=world.allocateNativePetConstruction(9*0x2c);
 const trait=nativePetzInfoTraits(info.field9b0.field0)[7];trait.field0={address:0x5a95bc};trait.field1c=1;trait.field4=limit;info.field28=limit;
 const d=new DataView(heap.bytes(info).buffer,heap.bytes(info).byteOffset,0x5bc88);d.setInt32(0x5bc6c,history,true);for(let i=0;i<16;i+=2)d.setUint16(0x5bc70+i,[2026,10,2,9,8,7,6,5][i/2],true);
 const refs=world.allocateNativePetConstruction(16);heap.writePointer(refs,12,info);Object.assign(board.execution,{field3c60:refs,field3c64:1,flag3c70:1});post.execution.field3c6c=10;post.execution.field3c70=20;
 const raw=world.allocateNativePetConstruction(48),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0x20);const app=views.record(0,48);
 const shell={flag2da:1,flag2db:0,field2f8:15,field2fc:25,field518:{module:'Petz 5.exe'}},strings=[];
 Object.assign(world,{global6587c0:app,global6587e0:views.record(0x20,12),getShlGlobals:()=>shell,
  getNativeBackgroundFrameBounds:(_strip,out)=>Object.assign(out,{field0:0,field4:0,field8:10,fieldc:10}),
  loadNativeShellString441950:(owner,id,out,size)=>{strings.push([owner,id,size]);out.set(Uint8Array.from(`${id===0x20a5?'question':'caption'}\0`,c=>c.charCodeAt(0)));return 8;}});
 const press=()=>createNativeAdoptionBackgroundUpdate(world).invoke(post,post.execution.field3430.field0,0);
 const commands=()=>claimNativeTaskContinuation(createNativeApplicationCommands(world).processNativeApplicationCommands402fb0(app));
 const state=()=>({neglect:trait.field4,history:d.getInt32(0x5bc6c,true),date:[...heap.bytes(info,0x5bc70,16)]});
 return{heap,world,app,info,trait,shell,strings,press,commands,state,runaway:()=>createNativeWorldAdmission(world).threshold(info)};
}
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));

test('the board press queues Shell request 17 for the pressed pet; No leaves the runaway as it was',()=>{
 const f=fixture(),before=f.state();
 assert.equal(f.world.requestNativePetReadoption409f40,undefined);
 f.press();
 assert.equal(f.app.field24,1);const row=new DataView(f.heap.bytes(f.app.field20,0,20).buffer,f.heap.bytes(f.app.field20).byteOffset,20);
 assert.equal(row.getInt32(0,true),17);assert.equal(f.heap.readPointer(f.app.field20,16),f.info);
 const task=f.commands(),ask=task.next().value;
 assert.equal(f.app.field24,0,'the pass takes the request');
 assert.deepEqual({kind:ask.kind,parent:ask.parent,flags:ask.flags,message:ansi(ask.message),title:ansi(ask.title)},{kind:'message-box',parent:0,flags:0x24,message:'question',title:'caption'});
 assert.deepEqual(f.strings,[[f.shell.field518,0x20a5,256],[f.shell.field518,0x20a6,256]]);
 assert.equal(task.next(7).done,true);
 assert.deepEqual(f.state(),before);assert.equal(f.runaway(),1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Yes sets neglect to half the limit, counts the return and clears the date; the pet is no longer a runaway',()=>{
 const f=fixture();f.press();const task=f.commands();task.next();assert.equal(task.next(6).done,true);
 assert.deepEqual(f.state(),{neglect:45,history:1,date:Array(16).fill(0)},'91/2 truncates as the original sar does');
 assert.equal(f.runaway(),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a pet taken back twice never runs away again, even at the limit',()=>{
 const f=fixture({limit:80,history:1});f.press();const task=f.commands();task.next();task.next(6);
 assert.deepEqual(f.state(),{neglect:40,history:2,date:Array(16).fill(0)});
 f.trait.field4=100;assert.equal(f.runaway(),0);assert.deepEqual(f.state().date,Array(16).fill(0),'no date is recorded for it');
});
