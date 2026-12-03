// node tests/petz/bench_worker_motion_transfer.mjs [worker-motion-volume.json]
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {browserFrameTransfers,packBrowserWorkerMotionLayers} from '../../web/petz/browser-worker-bridge.js';

// The acknowledgment includes reconstruction of the typed-array views by the
// receiving isolate. Inspect payloads after acknowledging to exclude validation
// from the measurement. Only one frame is ever in flight.
if(!isMainThread){
 parentPort.on('message',({bitmap,motion})=>{
  parentPort.postMessage('received');
  const {patch,base}=motion;
  assert.equal(bitmap.byteLength,1);
  assert.equal(base.length,patch.width*patch.height*4);
  assert.equal(patch.owner.length,patch.width*patch.height);
  for(const [i,l] of patch.layers.entries()){
   for(const [k,plane] of [l.mask,l.color,l.under].entries()){
    assert.equal(plane.length,l.width*l.height*(k===0?1:3));
    assert.equal(plane[0],(i+k)&255);assert.equal(plane.at(-1),(i+k)&255);
   }
  }
  parentPort.postMessage('validated');
 });
}else{
 const path=process.argv[2];
 const synthetic={patch:[0,0,1020,718],layers:Array.from({length:260},(_,i)=>{
  const left=i*3,top=i%123;
  return{rect:[left,top,left+(i<255?1:90),top+(i<255?5:130)],z:i+1,dx:0,dy:-4};
 })};
 const geometries=path?JSON.parse(await readFile(path,'utf8')).patches.slice(0,24):[synthetic];
 assert.ok(geometries.length);
 function frame(geometry){
  const [x,y,right,bottom]=geometry.patch,width=right-x,height=bottom-y;
  const layers=geometry.layers.map(({rect,z,dx,dy},i)=>{
   const [left,top,r,b]=rect,w=r-left,h=b-top,n=w*h;
   return{z,dx,dy,left:left-x,top:top-y,width:w,height:h,moving:true,
    mask:new Uint8Array(n).fill(i&255),color:new Uint8Array(n*3).fill((i+1)&255),under:new Uint8Array(n*3).fill((i+2)&255)};
  });
  return{bitmap:new ArrayBuffer(1),motion:{base:new Uint8ClampedArray(4*width*height),
   patch:{x,y,width,height,owner:new Uint16Array(width*height),layers}}};
 }
 const worker=new Worker(new URL(import.meta.url));
 const results={individual:[],packed:[]};
 try{
  for(let i=-2;i<24;i++){
   const geometry=geometries[Math.max(0,i)%geometries.length];
   for(const mode of (i%2===0?['individual','packed']:['packed','individual'])){
    const msg=frame(geometry),{patch}=msg.motion;
    const delivered=once(worker,'message');
    const start=performance.now();
    if(mode==='packed')packBrowserWorkerMotionLayers(patch.layers,patch.owner);
    const transfer=browserFrameTransfers(msg.bitmap,msg.motion);
    worker.postMessage(msg,transfer);
    const posted=performance.now();
    assert.equal((await delivered)[0],'received');
    const acknowledged=performance.now();
    assert.equal((await once(worker,'message'))[0],'validated');
    if(i>=0)results[mode].push({transfers:transfer.length,postMs:posted-start,roundTripMs:acknowledged-start});
   }
  }
 }finally{await worker.terminate();}
 function summary(rows){
  const result={};
  for(const metric of ['transfers','postMs','roundTripMs']){
   const values=rows.map(row=>row[metric]).sort((a,b)=>a-b);
   result[metric]={p50:values[Math.ceil(values.length*0.5)-1],p95:values[Math.ceil(values.length*0.95)-1]};
  }
  return result;
 }
 console.log(JSON.stringify({geometry:path??'synthetic rainy 8-pet',samples:24,
  individual:summary(results.individual),packed:summary(results.packed)},null,2));
}
