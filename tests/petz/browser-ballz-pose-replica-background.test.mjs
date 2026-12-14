import test from 'node:test';
import {BallzPoseMissing} from '../../web/petz/browser-ballz-pose-replica.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserBallzPoseDrawer} from '../../web/petz/browser-ballz-pose-drawer.js';
import {createNativeBallzDrawOrder} from '../../web/petz/native-ballz-draw-order.js';
import {allocateNativeAutomaticBytes,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';

// Keep the real replica heap, learn/restore, frame interpolation, mask and
// cleanup. Only the native drawing body is replaced; the largest bitmap is 96B.
const source=readFileSync(new URL('../../web/petz/browser-ballz-pose-replica.js',import.meta.url),'utf8');
const names=[],values=[];
for(const match of source.matchAll(/^import \{([^}]+)\} from '([^']+)';\r?$/gm)){
 if(match[1]==='createNativeBallzDrawing')continue;
 const module=await import(new URL(match[2],new URL('../../web/petz/browser-ballz-pose-replica.js',import.meta.url)));
 for(const name of match[1].split(',').map(name=>name.trim())){names.push(name);values.push(module[name]);}
}
const factory=new Function('createNativeBallzDrawing',...names,'Set','Uint8Array',
 source.replace(/^import .*;\r?$/gm,'').replace(/^export /gm,'')+'\nreturn createBrowserBallzPoseReplica;');
const colourBytes=colour=>[colour&255,colour>>8&255,colour>>16&255];

function fixture(width,height,topDown,SetType=Set,onLearn=null,ByteArray=Uint8Array,replicaOptions,imports=values){
 let draw=()=>{},active=null,next=4,constructed=0;
 const replica=factory(world=>{constructed++;return {draw:(...args)=>draw(world,...args)};},...imports,SetType,ByteArray)(replicaOptions);
 const added=[],saved=[],palette=new Uint8Array(1024),destination=new Uint8Array(32);
 new DataView(destination.buffer).setInt32(0xc,1,true);new DataView(destination.buffer).setInt32(0x10,2,true);
 function learn(id,kind,bytes){added.push(bytes);saved.push(bytes.slice());const chunk={added:[{id,kind,length:bytes.length,bytes}],named:[]};replica.learn(chunk);onLearn?.(chunk);return {node:id,offset:0,length:bytes.length};}
 const ballz=learn(1,'heap',new Uint8Array(4)),dest=learn(2,'heap',destination),shell=learn(3,'heap',new Uint8Array(4));
 const paletteRef=learn(20,'loose',palette.slice());
 palette.set([20,40,60],4);
 function bitmap(w,h,down){const stride=Math.ceil(w*3/4)*4,id=next++,bytes=new Uint8Array(stride*h).fill(0xa5);learn(id,'bits',bytes);return {width:w,height:h,stride,topDown:down,bits:id,bytes};}
 const first=bitmap(width,height,topDown);active=first;
 function job(){
  const {width,height,stride,topDown,bits}=active,pose={frame:new Uint8Array(0x550),points:new Uint8Array(10),state:new Uint8Array(0x134),count:1,bounds:{field0:-1,field4:-2,field8:width-1,fieldc:height-2},draws:[123]};
  return {ballz,destination:dest,shell,bitmap:{width,height,stride,topDown,bits},a:pose,b:pose,
   layout:Int32Array.of(20,0,0,palette.length),buffer:palette.slice().buffer,
   globals:{global662cd8:paletteRef,global663488:{node:bits,offset:0,length:active.bytes.length}}};
 }
 function render({paint=false,colour=0xfe01fe,padding=true}={}){
  const request=job(),before=Buffer.from(request.buffer),shape=active,pads=[];let calls=0;
  draw=world=>{
   calls++;const raw=world.global663488;
   for(let y=0;y<shape.height;y++)for(let x=shape.width*3;x<shape.stride;x++)pads.push(raw[y*shape.stride+x]);
   if(paint){const y=shape.topDown?0:shape.height-1;raw.set([20,40,60],y*shape.stride);assert.equal(world.nextRandom(),123);}
  };
  const result=replica.render(request,0.5);
  assert.equal(calls,1);assert.ok(result);assert.deepEqual([result.left,result.top,result.width,result.height],[-1,-2,shape.width,shape.height]);
  for(let i=0;i<result.mask.length;i++){
   assert.equal(result.mask[i],Number(paint&&i===0),`mask pixel ${i}`);
   assert.deepEqual([...result.pixels.subarray(i*3,i*3+3)],paint&&i===0?[20,40,60]:colourBytes(colour),`BGR pixel ${i}`);
  }
  if(padding)assert.ok(pads.every(value=>value===0xa5),'row padding is not background pixels');
  assert.equal(replica.blank(),true,'all initialized bitmaps are blank after draw');
  assert.deepEqual(Buffer.from(request.buffer),before,'job bytes unchanged');
  added.forEach((bytes,i)=>assert.deepEqual(bytes,saved[i],'learned source bytes unchanged'));
  return result;
 }
 return {replica,first,bitmap,palette,render,select:shape=>{active=shape;},setDraw:fn=>{draw=fn;},job,constructed:()=>constructed};
}

test('a worker reuses the room bitmap across pets with separate pointer tables and alternating palettes',()=>{
 const scratch={},seen=[];
 const pets=[0,1].map(i=>{
  const f=fixture(2,2,true,Set,null,Uint8Array,{clonedGlobals:true,scratch});
  const id=32+i,token=0x8000a000+i;
  f.replica.learn({added:[{kind:'bits',id,length:16}],named:[
   {token,node:id,offset:0,length:16},{token:token+2,node:id,offset:4,length:8},
  ]});
  const job=f.job();
  job.bitmap.bits=id;
  job.globals.global663488={node:id,offset:0,length:16};
  if(i)new Uint8Array(job.buffer).set(colourBytes(0xfe01fe));
  f.setDraw((world,_actor,ballz)=>{
   const raw=world.global663488,heap=nativeRuntimeMemoryFor(ballz);
   assert.equal(heap.resolvePointer(token),raw);
   const slice=heap.resolvePointer(token+2);
   assert.equal(slice.buffer,raw.buffer);
   assert.equal(slice.byteOffset,raw.byteOffset+4);
   assert.equal(slice.length,8);
   assert.throws(()=>heap.resolvePointer(0x8000a000+(1-i)),e=>e.kind==='token');
   seen.push(raw);
   raw.set([10+i,40,60],i*3);
  });
  return {...f,job};
 });
 for(const i of [0,1,0,1]){
  const {replica,job}=pets[i];
  // The second pet already moved the shared bitmap to the colour
  // the first pet now needs. Its old cleanup row must not be reused.
  if(seen.length===2)new Uint8Array(job.buffer).set(colourBytes(0xfe01fe));
  const output=replica.render(job,1,true);
  assert.deepEqual([...output.mask],i?[0,1,0,0]:[1,0,0,0]);
  assert.deepEqual([...output.pixels.slice(i*3,i*3+3)],[10+i,40,60]);
  assert.ok(replica.blank());
 }
 assert.equal(new Set(seen).size,1);
});

test('worker pose phases reuse native draw-order scratch across three draws',()=>{
 const f=fixture(2,1,true),job=f.job();
 const model={field878:-1,field3230:0,field874:2,field8a4:0,field8a0:1,field880:3,flag89e:0};
 const ballz={field150:4,field10c0:0,field184:model,field9a20:Int32Array.of(0,1,2,3)};
 const frame={field12c:100,field544:{points:[1,7,4,5].map(z=>[0,0,z])}};
 let sorter;
 f.setDraw(world=>{
  if(!sorter){
   for(const name of ['BallzDrawOrder','BallzLineDrawing','SurfaceLine','FilledCircle','ThinCircle','ThickCircle'])
    assert.equal(world['getNative'+name+'StackBytes'],allocateNativeAutomaticBytes);
   assert.equal(world.getNativeOtherStackBytes({},19).length,19);
   sorter=createNativeBallzDrawOrder(world);
  }
  ballz.field9a20.set([0,1,2,3]);sorter.sort(ballz,frame,0);
  assert.deepEqual([...ballz.field9a20],[1,3,2,0]);
 });
 const original=globalThis.Uint8Array;let allocations=0;
 try{
  globalThis.Uint8Array=new Proxy(original,{construct(target,args){
   if(args[0]===0x828)allocations++;
   return Reflect.construct(target,args);
  }});
  for(const phase of [1,1/3,2/3])f.replica.render(job,phase,true);
 }finally{globalThis.Uint8Array=original;}
 assert.equal(allocations,1);
});

test('worker-cloned pose globals avoid entry-pair arrays and still read learning updates on each draw',()=>{
 for(const clonedGlobals of [false,true]){
  const f=fixture(2,1,true,Set,null,Uint8Array,{clonedGlobals}),job=structuredClone(f.job());
  for(let i=0;i<8;i++)job.globals['global'+(0x660001+i).toString(16)]=i;
  const {globals}=job,old=Object.entries,counts=[],colours=[19,42,93],published=[];
  f.setDraw(world=>world.global663488.set([world.global660001,2,3],0));
  try{
   Object.entries=function(value){
    const entries=old(value);if(value===globals)counts.push(entries.length);
    return entries;
   };
   for(const [i,t] of [1/3,2/3,1].entries()){
    Object.assign(globals,{global660001:colours[i]});
    const pose=f.replica.render(job,t,true);
    published.push([[...pose.pixels.slice(0,3)],[...pose.mask]]);
   }
  }finally{Object.entries=old;}
  assert.deepEqual(published,colours.map(c=>[[c,2,3],[1,0]]));
  assert.equal(f.replica.blank(),true);
  assert.deepEqual(counts,clonedGlobals?[]:[10,10,10]);
 }
});

test('replica verification skips copied endpoint word writes across full and partial heap packets',()=>{
 const f=fixture(2,1,true),area={left:-1,top:-2,width:2,height:1},counts=[];
 f.setDraw(world=>world.global663488.set(world.global662cd8.subarray(4,7),0));
 for(const partial of [false,true]){
  const packet=f.job(),ink=partial?[91,92,93]:[20,40,60];
  if(partial){packet.layout=Int32Array.of(20,0,4,3);packet.buffer=Uint8Array.from(ink).buffer;}
  packet.a=structuredClone(packet.b);
  packet.verify={area,under:new Uint8Array(6),native:Uint8Array.of(...ink,0,0,0)};
  const job=structuredClone(packet,{transfer:[packet.buffer]});
  const write=DataView.prototype.setInt16;let words=0;
  try{
   DataView.prototype.setInt16=function(...args){
    if(this.byteLength===0x550||this.byteLength===5120)words++;
    return write.apply(this,args);
   };
   assert.equal(f.replica.verify(job),true);counts.push(words);
   f.replica.render(job,0.5,true);assert.equal(words-counts.at(-1),10,'six frame coordinates, one radius and three point coordinates');
  }finally{DataView.prototype.setInt16=write;}
  assert.equal(f.replica.blank(),true);
 }
 assert.deepEqual(counts,[0,0]);
});

test('a replica reuses its drawing helpers across phases, changed job globals and draw failures',()=>{
 const f=fixture(2,3,false);assert.equal(f.constructed(),0,'helpers stay lazy');
 f.render({paint:true});f.palette.set(colourBytes(0xfe01fe),0);f.render({colour:0xff0401});
 const failure=Error('missing next-job resource');f.setDraw(()=>{throw failure;});
 assert.throws(()=>f.replica.render(f.job(),0.5),error=>error===failure);
 assert.equal(f.replica.blank(),true);f.render({paint:true,colour:0xff0401});
 assert.equal(f.constructed(),1,'one helper graph serves every draw of this private world');
 const other=fixture(2,3,false);other.render();
 assert.equal(other.constructed(),1,'a second replica owns its own helpers');
 assert.equal(f.constructed(),1);
});

for(const topDown of [false,true])test('worker verification and learning avoid output planes until a pose is posted, '+(topDown?'top-down':'bottom-up'),()=>{
 const sizes=[],ByteArray=new Proxy(Uint8Array,{construct(type,args){
  if(args.length===1&&(args[0]===20||args[0]===60))sizes.push(args[0]);
  return Reflect.construct(type,args);
 }});
 const f=fixture(5,4,topDown,Set,null,ByteArray),queue=[],sent=[],page=[];
 const drawer=createBrowserBallzPoseDrawer({createReplica:()=>f.replica,now:()=>0,
  defer:fn=>queue.push(fn),toPage:m=>page.push(m),toGame:m=>sent.push(m.k)});
 const area={left:-1,top:-2,width:5,height:4},under=new Uint8Array(60).fill(17);
 const native=under.slice();native.set([20,40,60],57);
 let draws=0;
 f.setDraw(world=>{draws++;world.global663488.set([20,40,60],(topDown?3:0)*16+12);});
 function job(sequence,upTo,verify,phases=[]){
  drawer.receive({...f.job(),k:'job',pet:1,sequence,learned:{added:[],named:[],upTo:[upTo,0]},verify,phases});
  while(queue.length)queue.shift()();
 }
 sizes.length=0;
 job(1,1,{area,under,native},[0.5]); // same public job has a comparison and a published phase
 job(2,0,null); // an older allocation layout is used only to learn
 const wrong= native.slice();wrong[0]++; // the drawn corner still matches, untouched background differs
 job(3,1,{area,under,native:wrong},[0.5]);
 assert.deepEqual(sent,['verified','recycle','learned','recycle','mismatch','recycle']);
 assert.equal(draws,4);assert.equal(page.length,1);assert.equal(page[0].mask[19],1);
 assert.deepEqual([...page[0].pixels.subarray(57)],[20,40,60]);assert.ok(f.replica.blank());
 assert.deepEqual(sizes,[60,20],'only the phase sent to the page owns a BGR and mask plane');
});

for(const topDown of [true,false])for(const width of [2,4,5]){
 test(`pose replica background width ${width}, ${topDown?'top-down':'bottom-up'}`,()=>{
  const f=fixture(width,4,topDown);
  f.render();f.render({paint:true});f.render();
  f.palette.set(colourBytes(0xfe01fe),0);
  f.render({colour:0xff0401});f.render({paint:true,colour:0xff0401});
 });
}

for(const topDown of [true,false])test(`pose replica A/B/A bitmaps keep their own sentinel, ${topDown?'top-down':'bottom-up'}`,()=>{
 const f=fixture(4,4,topDown);f.render();
 const second=f.bitmap(8,2,!topDown);f.select(second);f.palette.set(colourBytes(0xfe01fe),0);f.render({colour:0xff0401});
 f.select(f.first);f.render({colour:0xff0401});f.render({paint:true,colour:0xff0401});
 f.select(second);f.render({colour:0xff0401});
});

test('pose replica recomputes background rows when a bits node receives another valid same-length DIB shape',()=>{
 const f=fixture(4,2,true);f.render();
 // Both legal DIB layouts occupy 24 bytes. The ordinary browser producer has
 // immutable bitmap handles; this also pins the replica's metadata boundary.
 f.select({...f.first,width:2,height:3,stride:8});f.render({padding:false});
});

test('owned worker poses restore live bytes twice using the same packet views',()=>{
 let watched,views=0;
 const ByteArray=new Proxy(Uint8Array,{construct(type,args){
  if(args[0]===watched&&args.length===3)views++;
  return Reflect.construct(type,args);
 }});
 const f=fixture(2,2,true,Set,null,ByteArray),job=f.job();
 watched=job.buffer;job.phases=[1/3,2/3];
 job.layout=Int32Array.of(20,0,0,4,20,4,4,4,20,8,8,4,20,12,12,4);
 f.setDraw(world=>{
  world.global663488.set(world.global662cd8.subarray(4,7));
  world.global662cd8.fill(77,0,16);
 });
 for(const [phase,value] of [[1/3,31],[2/3,51]]){
  new Uint8Array(watched).set([value,14,9],4);
  const output=f.replica.render(job,phase,true);
  assert.deepEqual([...output.pixels.subarray(0,3)],[value,14,9]);
  assert.deepEqual([...output.mask],[1,0,0,0]);
 }
 assert.equal(views,4,'one view per packed range across two phases');
 // A borrowed diagnostic packet may replace its buffer or rewrite its layout.
 // Each render must observe its current ranges, even after an owned draw.
 watched=job.buffer=job.buffer.slice(0);
 job.layout[5]=8;
 new Uint8Array(watched).set([83,29,41],8);
 assert.deepEqual([...f.replica.render(job,1/3).pixels.subarray(0,3)],[83,29,41]);
 assert.equal(views,8);
});

test('worker pose phases reuse the destination view and reread its restored origin',()=>{
 const f=fixture(4,4,true),job=f.job(),View=DataView;
 job.phases=[1/3,2/3];
 job.layout=Int32Array.of(2,0,12,4);
 const source=new DataView(job.buffer);
 let views=0;
 try{
  globalThis.DataView=new Proxy(View,{construct(type,args){
   if(args[2]===32)views++;
   return Reflect.construct(type,args);
  }});
  for(const [index,origin] of [1,1,0].entries()){
   source.setInt32(0,origin,true);
   const pose=f.replica.render(job,[1,1/3,2/3][index],true);
   assert.deepEqual([pose.left,pose.top,pose.width,pose.height],[-origin,-2,origin===1?4:3,4]);
  }
 }finally{globalThis.DataView=View;}
 assert.equal(views,1);
 assert.ok(f.replica.blank());
});

test('pose replica restores a padded background after a native draw throws',()=>{
 const f=fixture(2,4,false),failure=Error('native draw failed');
 f.setDraw(world=>{world.global663488.set([20,40,60],8);throw failure;});
 assert.throws(()=>f.replica.render(f.job(),0.5),error=>error===failure);
 assert.equal(f.replica.blank(),true);f.render();
});

test('worker pose cleanup skips learned blocks after balanced draws and resets leaked locks on failure',()=>{
 const f=fixture(2,3,true),job=f.job(),token=0x80300000,count=32;
 f.replica.learn({named:Array.from({length:count},(_,i)=>({token:token+i*4,block:2}))});
 let handle,second,leak=false,visited=0;
 const values=Map.prototype.values;
 try{
  Map.prototype.values=function(){
   if(handle&&this.has(handle)&&this.has(second))visited+=this.size;
   return values.call(this);
  };
  f.setDraw(world=>{
   const heap=nativeRuntimeMemoryFor(world.global663488);
   handle=heap.resolvePointer(token);second=heap.resolvePointer(token+4);
   world.globalLock(handle);world.globalLock(handle);world.globalLock(second);
   assert.equal(world.globalUnlock(handle),true);
   if(leak)throw Error('interrupted native draw');
   assert.equal(world.globalUnlock(second),false);assert.equal(world.globalUnlock(handle),false);
   assert.equal(world.globalUnlock(handle),false);
  });
  for(const phase of [1,1/3,2/3])f.replica.render(job,phase,true);
  assert.equal(visited,0);
  leak=true;assert.throws(()=>f.replica.render(job,1,true),/interrupted native draw/);
  assert.equal(visited,count);
  leak=false;f.replica.render(job,1,true);assert.equal(visited,count);assert.ok(f.replica.blank());
 }finally{Map.prototype.values=values;}
});

test('worker pose cleanup preserves padded rows and delegated writes on a packed bitmap',()=>{
 for(const width of [3,4]){
  const f=fixture(width,12,false),offsets=[];let raw;
  f.setDraw(world=>{
   raw=world.global663488;raw.fill(65);
   if(width===4)Object.defineProperty(raw,'set',{value(row,offset){offsets.push(offset);return Uint8Array.prototype.set.call(this,row,offset);}});
  });
  assert.ok(f.replica.render(f.job(),0.5,true));assert.ok(f.replica.blank());
  if(width===4)assert.deepEqual(offsets,Array.from({length:12},(_,i)=>(11-i)*12));
  else for(let y=0;y<12;y++)assert.deepEqual([...raw.subarray(y*12+9,(y+1)*12)],[65,65,65]);
 }
});

test('packed worker pose cleanup leaves both ends of a partial physical band untouched',()=>{
 for(const down of [true,false]){
  const f=fixture(4,120,down),job=f.job(),failure=Error('draw stopped');let raw;
  job.a.bounds=job.b.bounds={field0:0,field4:60,field8:1,fieldc:61};
  f.setDraw(world=>{raw=world.global663488;raw.fill(83);throw failure;});
  assert.throws(()=>f.replica.render(job,0.5,true),error=>error===failure);
  // World y=60..61, bitmap origin +2, whisker margin 48 and one neighbour.
  // Logical rows [13,112) form a 99-row band, requiring a short final copy.
  for(let y=0;y<120;y++){
   const logical=down?y:119-y,ink=logical>=13&&logical<112?colourBytes(0xfe01fe):[83,83,83];
   assert.deepEqual([...raw.subarray(y*12,(y+1)*12)],[...ink,...ink,...ink,...ink]);
  }
 }
});


test('packed worker pose initialization doubles a row and padded bitmaps preserve each padding byte',()=>{
 const proto=Uint8Array.prototype,set=proto.set,copy=proto.copyWithin;
 const descriptors=Object.getOwnPropertyDescriptors(proto),height=32,stride=192,bytes=stride*height;
 const writes=[];let initializing=false;
 proto.set=function(input,offset){
  if(initializing&&this.length===bytes)writes.push(input.length);
  return set.call(this,input,offset);
 };
 proto.copyWithin=function(to,from,end){
  if(initializing&&this.length===bytes)writes.push(end-from);
  return copy.call(this,to,from,end);
 };
 try{
  for(const width of [63,64])for(const down of [true,false]){
   const f=fixture(width,height,down);let sentinel,recoloured=false;
   f.setDraw(world=>{
    initializing=false;
    const raw=world.global663488;
    for(let y=0;y<height;y++){
     for(let i=0;i<width*3;i++)assert.equal(raw[y*stride+i],sentinel[i%3]);
     for(let i=width*3;i<stride;i++){
      assert.equal(raw[y*stride+i],recoloured?y+i:0xa5);
      raw[y*stride+i]=y+i;
     }
    }
    raw.set([20,40,60],down?0:(height-1)*stride);
   });
   for(const colour of [0xfe01fe,0xff0401]){
    if(colour!==0xfe01fe){f.palette.set(colourBytes(0xfe01fe),0);recoloured=true;}
    sentinel=colourBytes(colour);writes.length=0;initializing=true;
    const output=f.replica.render(f.job(),0.5,true);
    assert.deepEqual(writes,width===64?[192,192,384,768,1536,3072]:new Array(height).fill(width*3));
    assert.deepEqual([...output.pixels.subarray(0,3)],[20,40,60]);
    assert.equal(output.mask[0],1);assert.ok(f.replica.blank());
   }
  }
 }finally{
  for(const key of ['set','copyWithin'])if(descriptors[key])Object.defineProperty(proto,key,descriptors[key]);else delete proto[key];
 }
});

test('packed worker pose cleanup restores a 16-row band in five typed-array operations',()=>{
 const proto=Uint8Array.prototype,set=proto.set,copyWithin=proto.copyWithin;
 const setDescriptor=Object.getOwnPropertyDescriptor(proto,'set'),copyDescriptor=Object.getOwnPropertyDescriptor(proto,'copyWithin');
 let watched=null,operations=[];
 proto.set=function(...args){if(this===watched)operations.push('set');return Reflect.apply(set,this,args);};
 proto.copyWithin=function(...args){if(this===watched)operations.push('copyWithin');return Reflect.apply(copyWithin,this,args);};
 try{
  for(const down of [true,false]){
   const f=fixture(4,16,down);f.setDraw(world=>{
    const raw=world.global663488;raw.set([20,40,60],down?0:15*12);watched=raw;
   });
   const pose=f.replica.render(f.job(),0.5,true);watched=null;
   assert.deepEqual([...pose.pixels.subarray(0,3)],[20,40,60]);
   assert.deepEqual([...pose.mask],[1,...new Array(63).fill(0)]);
   assert.ok(f.replica.blank());
   assert.deepEqual(operations,['set','copyWithin','copyWithin','copyWithin','copyWithin']);operations=[];
  }
 }finally{
  if(setDescriptor)Object.defineProperty(proto,'set',setDescriptor);else delete proto.set;
  if(copyDescriptor)Object.defineProperty(proto,'copyWithin',copyDescriptor);else delete proto.copyWithin;
 }
});

test('worker pose builds an odd-width sentinel row from one BGR pixel',()=>{
 const proto=Uint8Array.prototype,copy=proto.copyWithin,prior=Object.getOwnPropertyDescriptor(proto,'copyWithin');
 const width=65,bytes=width*3,parts=[];
 proto.copyWithin=function(to,from,end){
  if(this.length===bytes)parts.push([to,from,end]);
  return copy.call(this,to,from,end);
 };
 try{
  const f=fixture(width,8,false);
  f.setDraw(()=>{});
  for(const colour of [0xfe01fe,0xff0401]){
   if(colour!==0xfe01fe)f.palette.set(colourBytes(0xfe01fe),0);
   parts.length=0;
   const pose=f.replica.render(f.job(),0.5,true);
   assert.deepEqual(parts,[[3,0,3],[6,0,6],[12,0,12],[24,0,24],[48,0,48],[96,0,96],[192,0,3]]);
   const expected=colourBytes(colour);
   assert.ok(pose.pixels.every((value,i)=>value===expected[i%3]));
   assert.ok(pose.mask.every(value=>value===0));assert.ok(f.replica.blank());
  }
 }finally{if(prior)Object.defineProperty(proto,'copyWithin',prior);else delete proto.copyWithin;}
});

// Delegate only this extracted module's Set: imported heap/interpolation code
// and the test runner retain their own intrinsics. No global mutation or timers.
function countedPaletteFixture(){
 let count=0;
 const SetType=new Proxy(Set,{construct(target,args){count++;return Reflect.construct(target,args);}});
 const f=fixture(2,3,false,SetType);count=0;
 return {f,count:()=>count};
}

test('replica background avoids a palette Set while its current sentinel remains unused',()=>{
 const {f,count}=countedPaletteFixture();
 f.render();f.render({paint:true});
 // Palette changes alone do not require a Set: the current sentinel is absent.
 f.palette.set(colourBytes(0x00123456),8);f.render();
 assert.equal(count(),0,'each phase checks the palette without constructing a colour Set');
});

test('worker pose extracts four BGR pixels per three DWORD transfers on clipped padded rows',()=>{
 for(const down of [false,true]){
  const imports=values.slice(),slot=names.indexOf('nativeByteDataView'),real=imports[slot];
  let reads=0,writes=0;
  imports[slot]=bytes=>{
   const view=real(bytes);
   if(bytes.length===192)return {getUint32(at,little){reads++;return view.getUint32(at,little);}};
   return view;
  };
  const f=fixture(21,3,down,Set,null,Uint8Array,{},imports),job=f.job();
  job.b.bounds=job.a.bounds={field0:0,field4:-2,field8:19,fieldc:1};
  const colours=[],mask=[];
  f.setDraw(world=>{
   const raw=world.global663488;
   for(let y=0;y<3;y++)for(let x=0;x<19;x++){
    const pixel=[254,1,254],paint=(x+y)%5!==0;
    if(paint)pixel[(x+y)%3]^=1;
    raw.set(pixel,(down?y:2-y)*64+(x+1)*3);
    colours.push(...pixel);mask.push(Number(paint));
   }
  });
  let pose;
  const set=DataView.prototype.setUint32;
  try{
   DataView.prototype.setUint32=function(...args){if(this.byteLength===171)writes++;return set.apply(this,args);};
   pose=f.replica.render(job,0.5,true);
  }finally{DataView.prototype.setUint32=set;}
  assert.deepEqual([...pose.pixels],colours);assert.deepEqual([...pose.mask],mask);
  assert.deepEqual([reads,writes],[36,36]);assert.ok(f.replica.blank());
 }
});

test('pose worker checks complete palette entries with one packed read and ignores their flag byte',()=>{
 const imports=values.slice(),slot=names.indexOf('nativeByteDataView'),real=imports[slot],views=[],reads=[];
 imports[slot]=bytes=>{
  const view=real(bytes);views.push(view);
  return {getUint32(at,little){reads.push(at);return view.getUint32(at,little);}};
 };
 const f=fixture(2,3,false,Set,null,Uint8Array,{},imports);
 for(let at=3;at<f.palette.length;at+=4)f.palette[at]=0xa5;
 f.render();assert.deepEqual(reads,Array.from({length:256},(_,i)=>i*4));reads.length=0;
 f.palette.set(colourBytes(0xfe01fe),8);f.render({colour:0xff0401});
 assert.deepEqual(reads,[0,4,8]);assert.equal(views[0],views[1]);
 // A final BGR triple without a flag byte still participates in the search.
 const job=f.job();job.globals.global662cd8={value:Uint8Array.of(0,0,0,0,...colourBytes(0xff0401))};
 f.setDraw(()=>{});const output=f.replica.render(job,0.5);
 assert.deepEqual([...output.pixels.subarray(0,3)],colourBytes(0x000604));
 assert.equal(views.length,2);
});

test('replica background retains exact collision search across palette changes and wraparound',()=>{
 const {f,count}=countedPaletteFixture();
 // Three consecutive candidates, including the 24-bit wrap, are occupied.
 f.palette.set(colourBytes(0xfe01fe),0);f.palette.set(colourBytes(0xff0401),8);f.palette.set(colourBytes(0x000604),12);
 f.render({paint:true,colour:0x010807});
 // The previous sentinel becomes occupied in the final complete palette entry.
 f.palette.set(colourBytes(0x010807),1020);f.render({colour:0x020a0a});
 assert.equal(count(),2,'a collision uses the existing full palette Set search');
});

test('a bounded pose packet replays its native checkpoint on a fresh replica',async()=>{
 const {createPosePacketRecorder,decodePosePacket}=await import('./pose-packet-fixture.mjs');
 const {replayPosePacket}=await import('./replay-ballz-pose.mjs');
 const recorder=createPosePacketRecorder(),pet=3,actor=40;
 recorder.select([actor,41]);
 const f=fixture(2,3,true,Set,chunk=>recorder.learn(pet,chunk)),job=f.job();
 const area={left:-1,top:-2,width:2,height:3};
 const under=new Uint8Array(18).fill(9),native=under.slice();native.set([20,40,60]);
 const pooled=new Uint8Array(job.buffer.byteLength+300);pooled.fill(211);pooled.set(new Uint8Array(job.buffer));
 Object.assign(job,{pet,sequence:73,captureActor:actor,buffer:pooled.buffer,verify:{area,under,native}});
 recorder.verified(job);
 const text=recorder.take(actor);recorder.forget(pet);
 assert.ok(text.length<16384);
 assert.equal(decodePosePacket(text).job.buffer.byteLength,1024,'exclude unused pooled bytes');
 pooled.fill(0);native.fill(0);
 const fresh=()=>factory(w=>({draw(){assert.equal(w.nextRandom(),123);w.global663488.set([20,40,60]);}}),...values,Set,Uint8Array)();
 const result=replayPosePacket(text,fresh,2);
 assert.deepEqual([result.actor,result.sequence,result.width,result.height,result.drawMilliseconds.length],[40,73,2,3,2]);
 const wrong=()=>factory(w=>({draw(){w.global663488.set([20,40,61]);}}),...values,Set,Uint8Array)();
 assert.throws(()=>replayPosePacket(text,wrong),/checkpoint mismatch/);
});

test('the native pose worker opts in when a cloned game-port job reaches its renderer',async t=>{
 const turns=[],page=[],game=[],chunks=[],f=fixture(2,1,true,Set,c=>chunks.push(...c.added));
 class ManualChannel{
  constructor(){this.port1={};this.port2={postMessage:()=>turns.push(()=>this.port1.onmessage())};}
 }
 const worker={postMessage:m=>page.push(m)},port={postMessage:m=>game.push(m)};
 for(const [key,value] of Object.entries({self:worker,MessageChannel:ManualChannel})){
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
 }
 await import('../../web/petz/browser-ballz-pose-worker.js?cloned-globals-port');
 assert.equal(page[0].k,'ready');worker.onmessage({data:{k:'port',port}});
 const packet=f.job();
 // The public worker still visits globals and the heap on an offscreen pose,
 // but this tiny packet does not need a full retail Ballz drawing receiver.
 packet.b.bounds={field0:100,field4:100,field8:102,fieldc:101};
 const job=structuredClone({...packet,k:'job',sequence:1,pet:3,phases:[0.5],learned:{added:chunks,named:[],upTo:[chunks.length,0]}});
 const entries=Object.entries;let enumerations=0;
 try{
  Object.entries=function(value){if(value===job.globals)enumerations++;return entries(value);};
  port.onmessage({data:job});while(turns.length)turns.shift()();
 }finally{Object.entries=entries;}
 assert.deepEqual(game.map(m=>m.k),['ready','recycle']);
 assert.equal(enumerations,0);
});

test('learning answers add and replace pose globals before retry and skip inherited entries',()=>{
 const f=fixture(2,1,true,Set,null,Uint8Array,{clonedGlobals:true}),queue=[],sent=[],seen=[],outputs=[];
 const drawer=createBrowserBallzPoseDrawer({createReplica:()=>f.replica,now:()=>0,defer:fn=>queue.push(fn),toPage:m=>outputs.push(m),toGame:m=>sent.push(m)});
 const job={...f.job(),k:'job',sequence:1,pet:1,phases:[0.5],learned:{added:[],named:[],upTo:[0,0]}};
 job.globals.global660001=11;
 Object.setPrototypeOf(job.globals,{global660005:55});
 f.setDraw(world=>{
  assert.equal(Object.hasOwn(world,'global660005'),false);
  if(!Object.hasOwn(world,'global660002'))throw new BallzPoseMissing('global','global660002');
  seen.push([world.global660001,world.global660002]);
  world.global663488.set([world.global660001,world.global660002,3],0);
 });
 drawer.receive(job);while(queue.length)queue.shift()();
 assert.deepEqual(sent,[{k:'need',pet:1,globals:['global660002']}]);
 drawer.receive({k:'answer',pet:1,added:[],named:[],upTo:[0,0],globals:{global660001:22,global660002:33}});
 assert.deepEqual(sent.map(m=>m.k),['need','learned','recycle']);assert.deepEqual(seen,[[22,33]]);
 // The next packet omits both scalar globals. The existing replica keeps
 // their learned world values; omission is not a wire-level deletion.
 drawer.receive({...f.job(),k:'job',sequence:2,pet:1,phases:[0.5],learned:{added:[],named:[],upTo:[0,0]}});while(queue.length)queue.shift()();
 assert.deepEqual(seen,[[22,33],[22,33]]);assert.equal(outputs.length,1);
 assert.deepEqual([...outputs[0].pixels.slice(0,3)],[22,33,3]);assert.deepEqual([...outputs[0].mask],[1,0]);
 assert.ok(f.replica.blank());
});

test('pose cleanup clips the neighbouring rows at either edge of an offset bitmap',()=>{
 for(const down of [true,false])for(const [top,first,last] of [[-2,0,50],[117,70,120]]){
  const f=fixture(4,120,down),job=f.job();let raw;
  job.a.bounds=job.b.bounds={field0:0,field4:top,field8:1,fieldc:top+1};
  f.setDraw(world=>{raw=world.global663488;raw.fill(83);});
  f.replica.render(job,0.5,true);
  for(let y=0;y<120;y++){
   const physical=down?y:119-y;
   assert.deepEqual([...raw.subarray(physical*12,physical*12+3)],
    y>=first&&y<last?colourBytes(0xfe01fe):[83,83,83]);
  }
 }
});

test('published pose verification clips the current endpoint when the old pose is outside the bitmap',()=>{
 const f=fixture(4,8,true),job=f.job();
 job.a={...job.a,bounds:{field0:-50,field4:-50,field8:-30,fieldc:-30}};
 job.b.bounds={field0:2,field4:4,field8:0,fieldc:1};
 const area={left:0,top:1,width:2,height:3},under=new Uint8Array(18);
 job.verify={area,under,native:under.slice()};
 assert.equal(f.replica.verify(job),true);
 assert.equal(f.replica.blank(),true);
 const intermediate=f.replica.render(job,0.5,true);
 assert.deepEqual([intermediate.left,intermediate.top,intermediate.width,intermediate.height],[-1,-2,3,6]);
});

test('pose draws allocate a fallback generator only after consuming their recorded random values',()=>{
 const index=names.indexOf('NativeRandom'),Original=values[index],imports=values.slice(),seeds=[];
 imports[index]=class extends Original{constructor(seed){super(seed);seeds.push(seed);}};
 const f=fixture(2,2,true,Set,null,Uint8Array,undefined,imports),job=f.job();
 job.b.draws=Float64Array.of(0,321);
 const reference=new Original(0x5eed1234),tail=[reference.next(),reference.next()];
 for(const count of [2,4,4,1]){
  const actual=[];
  f.setDraw(world=>{for(let i=0;i<count;i++)actual.push(world.nextRandom());});
  const before=seeds.length;
  f.replica.render(job,0.5,true);
  assert.deepEqual(actual,[0,321,...tail].slice(0,count));
  assert.deepEqual(seeds.slice(before),count>2?[0x5eed1234]:[]);
 }
});

test('completed and failed draws release the job random stream from the private world',()=>{
 const f=fixture(2,2,true),job=f.job();let active,reads=0;
 job.b.draws={get length(){reads++;return 2;},0:17,1:31};
 for(const fail of [false,true]){
  const failure=Error('draw failed');
  f.setDraw(world=>{active=world;assert.equal(world.nextRandom(),17);if(fail)throw failure;});
  if(fail)assert.throws(()=>f.replica.render(job,0.5),e=>e===failure);
  else f.replica.render(job,0.5);
  const end=reads;
  assert.throws(()=>active.nextRandom());
  assert.equal(reads,end,'the previous job is no longer reachable by the random callback');
 }
});
