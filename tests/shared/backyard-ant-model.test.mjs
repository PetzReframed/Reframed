import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createBackyardAntModel} from '../../web/shared/backyard-ant-model.js';

function fixture(){
 const model=emptyOddballzLnzModel();
 model.glueBall=6;model.keyBalls.head=24;model.keyBalls.butt=3;model.keyBalls.neck=36;model.keyBalls.nose=37;
 model.eyes=[-1,-1];model.irises=[-1,-1];model.fuzz.fill(0);model.extraFuzz.fill(0);model.omitted.fill(1);
 for(const i of [3,6,24,41])model.omitted[i]=0;
 model.colours.fill(85);model.coloursBackup.fill(85);model.outlineTypes.fill(-1);
 model.added=[{base:24,x:0,y:0,z:0,colour:85,outline:244,speckle:-1,fuzz:0,extraFuzz:0,outlineType:-1,size:1,area:0,group:1,texture:-1}];model.groupCount=2;
 const positions=new Int16Array(201);positions[3*3]=-100;positions[3*24]=100;positions[3*37]=160;
 positions[3*41]=-20;positions[3*41+1]=60;
 const second=positions.slice();second[3*41]=50;
 const palette=Array.from({length:768},(_,i)=>Math.floor(i/3)),index=Array.from({length:256},(_,i)=>i===255?244:i);
 const packet={format:'reframed-backyard-ant-model',version:1,source:'ZOTT/ANT',model,
  header:{balls:67,sizes:Array(67).fill(40)},frames:[positions,second].map(p=>({positions:p,bounds:[0,0,0,0,0,0],word:0,sizeChanges:[]})),
  walk:[0,1],carry:[1,0],palette,index,textures:[]};
 return JSON.parse(JSON.stringify(packet,(_key,value)=>ArrayBuffer.isView(value)?Array.from(value):value));
}
const visible=frame=>frame.rgba.some((value,i)=>i%4===3&&value>0);

test('four ants retain independent poses and presentation reads do not advance a gait',()=>{
 const packet=fixture(),before=JSON.stringify(packet),ants=createBackyardAntModel(packet);
 const first=ants.frame(0,{phase:0}),copy=first.rgba.slice();
 assert.ok(visible(first));
 assert.strictEqual(ants.frame(0,{phase:0}),first);
 const other=ants.frame(1,{phase:1,heading:Math.PI/2});
 assert.notStrictEqual(first.rgba,other.rgba);
 assert.deepEqual(first.rgba,copy);
 assert.strictEqual(ants.frame(0,{phase:0}),first);
 assert.equal(JSON.stringify(packet),before,'rendering does not mutate the shared converted resource');
});

test('authored leg positions animate on supplied ticks and stop while waiting',()=>{
 const ants=createBackyardAntModel(fixture()),first=ants.frame(0,{phase:0}),next=ants.frame(0,{phase:1});
 assert.notDeepEqual(first.rgba,next.rgba);
 assert.deepEqual(ants.frame(0,{phase:2}).rgba,first.rgba);
 assert.deepEqual(ants.frame(0,{phase:100,walking:false}).rgba,first.rgba);
 assert.deepEqual(ants.frame(0,{phase:0,carrying:true}).rgba,next.rgba);
});

test('mouth anchors turn with the model and ant owners are bounded to four',()=>{
 const ants=createBackyardAntModel(fixture());
 const right=ants.frame(0,{heading:0}),left=ants.frame(0,{heading:Math.PI});
 assert.ok(right.mouthX>right.anchorX);assert.ok(left.mouthX<left.anchorX);
 for(let i=0;i<4;i++)assert.ok(visible(ants.frame(i,{heading:i*Math.PI/2})));
 assert.throws(()=>ants.frame(4),/index from 0 to 3/);
 assert.throws(()=>ants.frame(0,{heading:NaN}),/Invalid backyard ant pose/);
});

const resource=new URL('../../resources/shared/backyard-ants/model.json',import.meta.url);
test('converted Zott model retains the canonical source and both moving authored gaits',
 {skip:existsSync(resource)?false:'The converted backyard ant model is not present in this source checkout.'},()=>{
 const packet=JSON.parse(readFileSync(resource,'utf8'));
 assert.equal(packet.source,'ZOTT/ANT');assert.equal(packet.model.breedName,'RedAnt');
 assert.deepEqual(packet.frames.map(frame=>frame.number),[...Array.from({length:15},(_,i)=>2452+i),...Array.from({length:9},(_,i)=>2321+i)]);
 const source=packet.sources.find(row=>row.path==='resources/oddballz/eggs/ZOTT/odd/lnz/ANT.lnz');
 const original=new URL('../../'+source.path,import.meta.url);
 if(existsSync(original))assert.equal(source.sha256,createHash('sha256').update(readFileSync(original)).digest('hex'));
 const ants=createBackyardAntModel(packet),first=ants.frame(0,{phase:0}),next=ants.frame(0,{phase:5});
 assert.ok(visible(first));assert.notDeepEqual(first.rgba,next.rgba);
 for(const carrying of [false,true])for(let phase=0;phase<(carrying?packet.carry.length:packet.walk.length);phase++)for(let i=0;i<8;i++){
  const heading=i*Math.PI/4,frame=ants.frame(i%4,{heading,phase,carrying});
  assert.ok(visible(frame));assert.ok(frame.width<40&&frame.height<40);
  assert.ok(Number.isFinite(frame.anchorX)&&Number.isFinite(frame.anchorY)&&Number.isFinite(frame.mouthX)&&Number.isFinite(frame.mouthY));
  const dx=frame.headX-frame.buttX,dy=frame.headY-frame.buttY;
  assert.ok((dx*Math.cos(heading)+dy*Math.sin(heading))/Math.hypot(dx,dy)>0.9,
   `the rendered head must lead the abdomen along screen heading ${i*45} degrees, phase ${phase}, carry ${carrying}`);
  const nx=frame.mouthX-frame.headX,ny=frame.mouthY-frame.headY;
  assert.ok(nx*Math.cos(heading)+ny*Math.sin(heading)>0,'the omitted nose remains ahead of the head as the food contact anchor');
  if(carrying&&(i===0||i===4)){
   // Black paint stays in palette ramp30..39. The eyes are the only bright
   // rendered pixels, so this also checks the raster against its pose anchors.
   let sum=0,x=0;
   for(let p=0;p<frame.rgba.length;p+=4){
    const brightness=(frame.rgba[p]+frame.rgba[p+1]+frame.rgba[p+2])/3;
    const weight=Math.max(0,brightness-100)*frame.rgba[p+3];sum+=weight;x+=(p/4%frame.width+0.5)*weight;
   }
   assert.ok(sum>0,'a horizontal carried ant retains its visible white eye');
   assert.ok((x/sum-frame.buttX)*Math.cos(heading)>(frame.headX-frame.buttX)*Math.cos(heading)*0.6,
    'the bright eye pixels remain beside the head, not at the abdomen');
  }
 }
});
