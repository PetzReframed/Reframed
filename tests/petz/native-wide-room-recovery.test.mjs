import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {registerNativeExeFamilyRoomToy} from '../../web/petz/native-family-room-toy-construction.js';
import {registerNativeStarterToyTables} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {noteWideRoomMove,recoverWideRoomPositions,restoreWideRoomPositions,forgetWideRoomLanding,restoreWideRoomSavedToy,saveWideRoomMarkers,readWideRoomMarkers} from '../../web/petz/native-wide-room-recovery.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const storage=heap.hostServices.allocateNativePetConstruction(0x120),view=createNativeHeapRecordViews(heap,storage);
 view.pointers.add(0);view.pointers.add(0x110);
 const area=view.record(0,0x120);area.field0=NATIVE_AREA_TABLES.root;
 area.field110=heap.hostServices.allocateNativePetConstruction(32);
 const world={global66a820:area,wideRoomActive:()=>false,getShlGlobals:()=>({field2ac:{left:0,top:0,right:1024,bottom:768}}),dispatchNativeAlpoDrawPoint(){}};
 function pet(x,parent=area){
  const actor={execution:{field0:{address:0x5b88c0},field3b64:parent,field140:x-10,field148:x+10,field144:450,field14c:470}};
  heap.writePointer(area.field110,area.field114++*4,actor);
  return actor;
 }
 const x=actor=>(actor.execution.field140+actor.execution.field148)/2;
 return {world,area,pet,x};
}

test('classic recovery moves only room children that crossed into a wing and restores an unchanged landing',()=>{
 const {world,area,pet,x}=fixture(),left=pet(-100),right=pet(1100),authored=pet(-100),held=pet(-100,{}),host=pet(1100);
 host.execution.flag3e14=1;
 for(const actor of [left,right,held,host])noteWideRoomMove(world,actor,500,460,x(actor),460);
 recoverWideRoomPositions(world,{left:0,top:0,right:1024,bottom:768});
 assert.deepEqual([left,right,authored,held,host].map(x),[16,1007,-100,-100,1100]);
 right.execution.field140--;right.execution.field148--;
 restoreWideRoomPositions(world);
 assert.deepEqual([x(left),x(right)],[-100,1006]);
});

test('switching to Classic and back keeps a wall clock in place through recovery and saved row restore',()=>{
 const {world,area,pet,x}=fixture(),clock={root:{},host:{},member:{}};
 registerNativeExeFamilyRoomToy(clock,'clock');
 const mounted=pet(1100),loose=pet(1100);
 for(const actor of [mounted,loose]){
  Object.assign(actor.execution,{field0:clock.root,flag366a:1,flag3669:Number(actor===loose),field3c38:null});
  noteWideRoomMove(world,actor,500,460,1100,460);
 }
 recoverWideRoomPositions(world);
 assert.deepEqual([x(mounted),x(loose)],[1100,1007]);
 restoreWideRoomPositions(world);
 assert.deepEqual([x(mounted),x(loose)],[1100,1100]);
 const row=new Uint8Array(0x2b4),d=new DataView(row.buffer);
 [1090,450,1110,470].forEach((v,i)=>d.setInt32(0x210+4*i,v,true));
 mounted.execution.field140=950;mounted.execution.field148=970;
 restoreWideRoomSavedToy(world,area,mounted,row.slice(),row);
 assert.equal(x(mounted),1100);
});

test('restoring a wing position in classic requires the exact saved host row and a direct child',()=>{
 const {world,area,pet,x}=fixture(),actor=pet(1100),row=new Uint8Array(0x2b4),d=new DataView(row.buffer);
 const tables={root:{},host:{},member:{}};registerNativeStarterToyTables(tables,'bone');actor.execution.field0=tables.root;actor.execution.flag366a=1;
 [1090,450,1110,470].forEach((v,i)=>d.setInt32(0x210+4*i,v,true));
 const marker=row.slice();
 row[0]=1;restoreWideRoomSavedToy(world,area,actor,marker,row);assert.equal(x(actor),1100);
 row[0]=0;restoreWideRoomSavedToy(world,area,actor,marker,row);assert.equal(x(actor),1007);
 actor.execution.field140-=30;actor.execution.field148-=30;actor.execution.field144-=14;actor.execution.field14c-=14;
 restoreWideRoomPositions(world);assert.equal(x(actor),1100,'a settling animation preserves the wing position');
 recoverWideRoomPositions(world);
 forgetWideRoomLanding(actor);
 actor.execution.field140-=80;actor.execution.field148-=80;
 restoreWideRoomPositions(world);assert.equal(x(actor),927,'a new pickup supersedes the wing position');
});

test('native room options preserve exact wing rows and discard markers on a subsequent classic save',async()=>{
 const {fixture:options}=await import('./fixtures/tree-host-persistence.mjs');
 const {world,journal}=options(),rows=new Uint8Array(0x2b4*6);
 for(let i=0;i<6;i++)rows.fill(i,i*0x2b4,(i+1)*0x2b4);
 const name='Room',commit=body=>journal.transaction(()=>{body();journal.commit();});
 commit(()=>saveWideRoomMarkers(world,name,[0,2,5],rows));
 const markers=readWideRoomMarkers(world,name);
 assert.deepEqual([...markers.keys()],[0,2,5]);
 for(const [index,row] of markers)assert.deepEqual(row,rows.subarray(index*0x2b4,(index+1)*0x2b4));
 commit(()=>saveWideRoomMarkers(world,name,[],rows));
 assert.equal(readWideRoomMarkers(world,name).size,0);
});

test('a pet moved to the lower extension returns inside Classic and can resume its original position',()=>{
 const {world,pet}=fixture(),actor=pet(620),s=actor.execution;
 s.field144=900;s.field14c=920;
 noteWideRoomMove(world,actor,620,600,620,910);
 recoverWideRoomPositions(world);
 assert.ok(s.field14c<768);
 restoreWideRoomPositions(world);
 assert.equal((s.field144+s.field14c)/2,910);
});
