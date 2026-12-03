import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeClothesCloset} from '../../web/petz/native-clothes-closet.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeRestoredClosets} from '../../web/petz/native-restored-closets.js';
import {createNativeClothesClosetFilter} from '../../web/petz/browser-clothes-closet-filter.js';

test('restored closets offer separate searchable stock in seven complete columns of five',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={},saved=new Map(),thumbnails=[];
 const world={...heap.hostServices,getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,
  getNativeClothesClosetStackBytes:(_a,n)=>new Uint8Array(n),resetNativeAlpoInputCursor(){},
  readNativeShellOption477e40(_owner,key,dest){if(saved.has(key))dest.set(saved.get(key));},
  writeNativeShellOption477ab0(_owner,key,src,size){saved.set(key,heap.bytes(src,0,size).slice());},
  loadNativeClothesClosetDownload(type,path){assert.equal(type,3);thumbnails.push(String.fromCharCode(...path.subarray(0,path.indexOf(0))));return null;}};
 const rooms=createNativeRestoredClosets(world),api=createNativeClothesCloset(world);
 world.global66a34c=6;world.global66a348=world.allocateNativePetConstruction(world.global66a34c*0x430);
 const catalog=nativeLoadInfoRows(world.global66a348);
 for(const [i,id,path,flags] of [[0,15001,'garment.clo',2],[1,10203,'custom toy.toy',3],[2,10002,'hidden.toy',1],
   [3,10094,'Resource\\Toyz\\Arrowhead.toy',3],[4,15117,'Jughead Hat CircHost.clo',3],[5,10184,'Unicorn.toy',3]]){
  catalog[i].field0=id;catalog[i].field314=flags;catalog[i].field202.set(new TextEncoder().encode(path));
  catalog[i].field102.set(new TextEncoder().encode(path.split('.')[0]));
 }
 for(const [name,path,mark,classId,mode] of [['Clothes Closet','garment.clo',1,0xca,2],['Toy Closet','custom toy.toy',0,0xd2,1]]){
  const actor=api.construct(world.allocateNativePetConstruction(0x3d34),1,name),s=actor.execution;
  assert.deepEqual([s.field3cf0,s.field3cf4,s.field3d00.field4,s.field3d0c.field4],[7,5,35,35]);
  assert.equal(api.invoke(actor,s.field0,0x188),classId);assert.equal(rooms.shellMode(name),mode);
  const [left,right]=name==='Toy Closet'?[128,445]:[206,513];
  const groups=['SizeA','ToysA','ButtA','ButtB'].map((group,i)=>{
   const field18=new Uint8Array(24),d=new DataView(field18.buffer);
   if(group==='ToysA'){d.setInt16(0,left,true);d.setInt16(2,54,true);d.setUint16(10,right-left,true);d.setUint16(8,280,true);}
   return {field10:group,field14:i,field1c:1,field18};
  });
  s.field3c24={fieldc:1,field112:0,field148:{field84:groups,field88:groups.length}};
  api.fixRects(actor,1);
  const cells=createNativeHeapRecordViews(heap,s.field3d00.field0);
  for(let column=0;column<7;column++){
   const cell=cells.record(column*5*16,16);
   assert.deepEqual([cell.field0,cell.field8],[left+Math.floor(column*(right-left)/7),left+Math.floor((column+1)*(right-left)/7)]);
  }
  api.loadClotData(actor);
  assert.deepEqual(thumbnails.splice(0),[path]);assert.equal(s.field3ca4.field4,1);
  assert.equal(heap.bytes(s.field3cb0.field0)[0],mark);
  assert.deepEqual([...saved.get(name+"'s ListSize")],[1,0,0,0]);
  const names=saved.get(name+"'s NameInfo");assert.equal(names.length,260);
  assert.equal(String.fromCharCode(...names.subarray(0,names.indexOf(0))),path);
  const toys=name==='Toy Closet',places=[],filter=createNativeClothesClosetFilter(world,{toys,place:(...args)=>places.push(args)});
  world[toys?'nativeToyClosetFilter':'nativeClothesClosetFilter']=filter;
  world.global66a094=null;world.global66a0a4=null;
  world.invokeNativeClothesClosetVirtual=()=>{};
  for(const [query,rows] of [[toys?'TOY':'GAR',[0]],['absent',[]]]){
   filter.setQuery(query,'');api.runClicks(actor,()=>{});
   assert.deepEqual(filter.view(actor).rows,rows);
  }
  assert.deepEqual(places[0].slice(0,3),[left,31,right]);
  filter.close();assert.equal(filter.view(actor),null);
  delete world.invokeNativeClothesClosetVirtual;
 }
 assert.equal(saved.size,4);
});

function closetDrawing(room){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),draws=[];
 const world={...heap.hostServices,getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>({}),
  getNativeClothesClosetStackBytes:(_actor,n)=>new Uint8Array(n),resetNativeAlpoInputCursor(){},
  readNativeShellOption477e40(){},writeNativeShellOption477ab0(){},loadNativeClothesClosetDownload:()=>null,
  drawNativeBitmap(strip,frame,_port,bounds){draws.push({strip,frame,rect:[bounds.field0,bounds.field4,bounds.field8,bounds.fieldc]});}};
 const api=createNativeClothesCloset(world),actor=api.construct(world.allocateNativePetConstruction(0x3d34),1,room),s=actor.execution;
 function film(groups){
  let first=0;
  const entries=groups.map(([name,rects])=>{
   const field18=new Uint8Array(24*rects.length),view=new DataView(field18.buffer);
   rects.forEach(([x,y,w,h],i)=>{const at=i*24;view.setInt16(at,x,true);view.setInt16(at+2,y,true);
    view.setUint16(at+8,h,true);view.setUint16(at+10,w,true);});
   const entry={field10:name,field14:first,field1c:rects.length,field18};first+=rects.length;return entry;
  });
  return {fieldc:1,field112:0,field148:{field84:entries,field88:entries.length}};
 }
 const toys=room==='Toy Closet',left=toys?128:206,right=toys?445:513,small=[0,0,37,37];
 const cabinet=film([['SizeA',[[0,0,640,360]]],['ToysA',[[left,54,right-left,280]]],
  ['ButtA',[[left-30,170,22,40]]],['ButtB',[[right+10,170,22,40]]],['NewsA',Array(5).fill([0,0,34,18])]]);
 s.field3c24=cabinet;api.fixRects(actor,1);
 // The last column has two freshly cataloged entries, one on each of its top two shelves.
 world.global66a34c=32;world.global66a348=world.allocateNativePetConstruction(32*0x430);
 const catalog=nativeLoadInfoRows(world.global66a348);
 for(let i=0;i<32;i++){
  catalog[i].field0=(toys?11000:15500)+i;catalog[i].field314=i<30?3:2;
  catalog[i].field202.set(new TextEncoder().encode(`Shelf${i}.${toys?'toy':'clo'}`));
 }
 api.loadClotData(actor);s.field3ccc=0;
 assert.deepEqual([...heap.bytes(s.field3cb0.field0,30,2)],[1,1]);
 const oversized=film([['AwayA',[[0,0,256,104],small,small,small,small]]]),ordinary=film([['AwayA',Array(5).fill(small)]]);
 heap.writePointer(s.field3cbc.field0,30*4,oversized);heap.writePointer(s.field3cbc.field0,31*4,ordinary);
 const all={field0:0,field4:0,field8:640,fieldc:360};
 api.draw(actor,all,all,{});
 return {draws,oversized,ordinary,cabinet,left,right};
}

test('new Toy Closet entries draw no NewsA badges and new Clothes Closet entries retain their shelf badges',()=>{
 for(const [room,expected] of [['Toy Closet',[]],['Clothes Closet',[4,5]]]){
  const {cabinet,draws}=closetDrawing(room);
  assert.deepEqual(draws.filter(d=>d.strip===cabinet&&d.frame>=4).map(d=>d.frame),expected,room);
 }
});

test('Toy Closet fits the oversized top AwayA thumbnail inside the rightmost cell and keeps the ordinary row frame',()=>{
 const {draws,oversized,ordinary,left,right}=closetDrawing('Toy Closet');
 const edge=left+Math.floor((right-left)*6/7);
 for(const [strip,row] of [[oversized,0],[ordinary,1]]){
  const calls=draws.filter(d=>d.strip===strip);assert.equal(calls.length,1);
  const {frame,rect:[x,y,r,b]}=calls[0];
  if(row===0)assert.ok(frame>=1&&frame<=4,'choose an AwayA shelf frame that fits');
  else assert.equal(frame,1);
  assert.deepEqual([r-x,b-y],[37,37]);
  assert.ok(x>=edge&&r<=right&&y>=54+57*row&&b<=54+57*(row+1),`outside cell: ${[x,y,r,b]}`);
 }
});

// Captured first-entry Salon geometry. The native cell centers lie outside ToysA.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2da:1,flag2db:0},loads=[];
 const world={...heap.hostServices,getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,getNativeClothesClosetStackBytes:(_a,n)=>new Uint8Array(n),global66a094:null,global66a0a4:null,loadNativeClothesClosetDownload:(...args)=>{loads.push(args);return null;}};
 const api=createNativeClothesCloset(world),actor=api.construct(world.allocateNativePetConstruction(0x3d34)),s=actor.execution;
 const rect=(r,a)=>[r.field0,r.field4,r.field8,r.fieldc]=a;
 rect(s.field3cd0,[718,159,903,423]);rect(s.field3ce0,[655,149,968,432]);s.field3ccc=0;
 s.field3ca4.field0=world.allocateNativePetConstruction(15*0x430);s.field3ca4.field4=15;
 s.field3cbc.field0=world.allocateNativePetConstruction(15*4);s.field3cbc.field4=15;
 const cells=createNativeHeapRecordViews(heap,s.field3d00.field0);
 for(let i=0;i<15;i++){
  const col=Math.trunc(i/3),row=i%3;rect(cells.record(i*16,16),[693+col*47,159+row*89,740+col*47,248+row*89]);
  heap.writePointer(s.field3cbc.field0,i*4,{fieldc:2,field11c:{field4:42,field0:30},field148:{field88:1,field84:[{field10:'AwayA',field14:0}]}});
 }
 const click=(x,y)=>{shell.field2f8=x;shell.field2fc=y;api.runClicks(actor,()=>{});return loads.length;};
 return{heap,world,s,actor,click,loads,rect};
}
test('first press on visible outer garment centers reaches download without scrolling',()=>{
 for(const x of[716,904]){const f=fixture();assert.equal(f.click(x,223),1);assert.equal(f.loads[0][0],2);assert.equal(f.s.field3ccc,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('outer allowance rejects blank space, exclusive thumbnail edges and clipped pixels',()=>{
 for(const [x,y]of[[904,180],[904,207],[925,223],[692,223],[969,223]]){const f=fixture();assert.equal(f.click(x,y),0,`${x},${y}`);}
 const f=fixture();f.s.field3ce0.field8=904;assert.equal(f.click(904,223),0);
});
test('native inventory area remains clickable and outer allowance retains input ownership and cooldown gates',()=>{
 const inside=fixture();assert.equal(inside.click(893,180),1,'existing cell hit within ToysA');
 for(const gate of['held','other','cooldown','missing']){const f=fixture();if(gate==='held')f.world.global66a094={};if(gate==='other')f.world.global66a0a4={};if(gate==='cooldown')new DataView(f.heap.bytes(f.s.field3d0c.field0).buffer).setInt32(12*4,3,true);if(gate==='missing')f.heap.writePointer(f.s.field3cbc.field0,12*4,null);assert.equal(f.click(904,223),0,gate);}
});
