import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {captureHatchMoment,measureHatchMaterials} from './oddballz-hatch-materials.mjs';

test('hatch replay records unchanged updates and both simulation steps of a catch-up frame',()=>{
 const document={},window={},stage={id:'oddballz-playpen',dataset:{}};
 let callback,time=32;
 class MutationObserver{
  constructor(fn){callback=fn;}
  observe(target,options){
   assert.equal(target,document);assert.ok(options.subtree&&options.attributes);
   assert.deepEqual([...options.attributeFilter],['data-updates']);
  }
 }
 const script=readFileSync(new URL('./oddballz-hatch-clock.mjs',import.meta.url),'utf8');
 runInNewContext(script,{window,document,MutationObserver,performance:{now:()=>time}});
 const publish=update=>{stage.dataset.updates=String(update);callback([{target:stage}]);};
 publish(0);time=64;publish(1);time=120;publish(3);
 time=160;publish(3); // repainting the same stage must preserve its simulation timestamp
 callback([{target:{id:'other',dataset:{updates:'4'}}}]);
 assert.deepEqual([...window.hatchUpdateTimes],[32,64,120,120]);
 assert.throws(()=>publish(6),/Missing Oddballz playpen clock update 6 after 3/);
 assert.equal(window.hatchUpdateTimes.length,4);
});

test('Dynaroo material controls isolate disjoint bindings across visible and hidden slots',()=>{
 const suede={name:'art\\suede10.bmp'},polka={name:'POLKA12.BMP'},hidden={name:'PURP.bmp'};
 const materials=Object.freeze([suede,polka,suede,hidden,null]);
 // Four screen samples see three balls. The fourth bound ball is occluded.
 const visible=[0,1,2,2];
 const changes=measureHatchMaterials(materials,['SUEDE10','POLKA12','PURP','POLKA15'],masked=>{
  masked.forEach((owner,i)=>assert.ok(owner===null||owner===materials[i]));
  return visible.filter(i=>masked[i]!==materials[i]).length;
 });
 assert.deepEqual(changes,{texturePixels:4,materialPixels:{SUEDE10:3,POLKA12:1,PURP:0,POLKA15:0}});
});

test('hatch evidence preserves the clipped stage pixels and their own update and frame',async()=>{
 const pixels=Uint8ClampedArray.from({length:2800*4},(_,i)=>i%251);
 const canvas={width:70,height:50,dataset:{creature:'-8,10,90,70',updates:'21',frame:'185'},
  getContext(){return {getImageData(x,y,w,h){
   assert.deepEqual([x,y,w,h],[0,10,70,40]);
   return {data:pixels};
  }};}
 };
 const pending=captureHatchMoment(canvas,true);
 Object.assign(canvas.dataset,{updates:'22',frame:'186'});
 const {rgba,...moment}=await pending;
 assert.deepEqual(moment,{stage:[70,50],rect:'-8,10,90,70',crop:[0,10,70,40],update:21,frame:185,
  hash:createHash('sha256').update(pixels).digest('hex')});
 assert.deepEqual(Buffer.from(rgba,'base64'),Buffer.from(pixels));
 const next=await captureHatchMoment(canvas,false);
 assert.equal(next.update,22);
 assert.equal(next.frame,186);
 assert.equal(next.hash,moment.hash);
 assert.equal(Object.hasOwn(next,'rgba'),false);
 for(const rect of ['70,0,72,12','0,0,?,2','0,0,7']){
  canvas.dataset.creature=rect;
  await assert.rejects(captureHatchMoment(canvas,true),/Invalid public creature bounds/);
 }
});
