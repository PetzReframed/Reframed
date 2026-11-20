import test from 'node:test';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),python=fileURLToPath(new URL('../../.venv/Scripts/python.exe',import.meta.url));
const source=JSON.parse(execFileSync(python,['-c',String.raw`
import json,sys
from pathlib import Path
from tests.petz.check_browser_native_circus_stool_rider import instrument_physics,project_sequence,project_sequence_steps,queued_frames
s=Path('web/petz/native-alpo-physics.js').read_text()
def body(s):
 a=s.index('function releaseState(){');b=s.index('  function recoverOffscreen()',a)
 out={'release':s[a:b].strip()}
 for key,nextkey in [('mount','ledges'),('ledges','perspectiveShift'),('caseObstructed','normalize')]:
  a=s.index(key+':');b=s.index('\n   '+nextkey+':',a);out[key]=s[a+len(key)+1:b].strip().rstrip(',')
 return out
frames={'DroppedA':[[10,-3,16,5],[12,-2,20,8]],'RestingA':[[14,27,24,39]]}
rows=[]
for missing in [False,True]:
 groups=dict(frames)
 if missing:groups['DroppedA']=[]
 sequence=queued_frames({'groups':groups},'RestingA')
 for rect in [[100,200,120,220],[-13,-11,8,12]]:rows.append({'rect':rect,'groups':groups,'expected':project_sequence(rect,sequence),'steps':project_sequence_steps(rect,sequence)})
print(json.dumps({'before':body(s),'after':body(instrument_physics(s)),'vectors':rows}))
`],{cwd:root,encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'}}));
function run(which,opt={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=heap.hostServices.allocateNativePetConstruction(0x3c84),d=new DataView(actor.buffer),calls=[],s={flag3663:opt.flag??1,field3c1c:0,field3c10:1,field3b1c:0};d.setFloat64(0x3bd0,opt.speed??0,true);
 const rect={field0:498,field4:292,field8:520,fieldc:314},physical={},mountRect={},collision={field0:0,field4:0,field8:0,fieldc:0};if(opt.collision)Object.assign(collision,{field0:462,field4:315,field8:557,fieldc:390});if(opt.overlap)rect.fieldc=321;
 const ledges=[0,1].map(flag=>{const raw=heap.hostServices.allocateNativePetConstruction(48),v=createNativeHeapRecordViews(heap,raw),r=v.record(0,48);r.flag29=flag;r.fieldc=flag?482:467;r.field10=315;r.field14=flag?537:552;r.field18=327;return r;});
 const retained={field0:heap.hostServices.allocateNativePetConstruction(32),field4:0};ledges.forEach((r,i)=>heap.writePointer(retained.field0,i*16+12,r));
 const world={global66a820:{}},area=(_a,slot,_out,filter,includeAll)=>{calls.push(['area',slot,filter,includeAll]);retained.field4=opt.noLedges?0:2;},mountedRect=entry=>createNativeHeapRecordViews(heap,entry).record(12,16);
 const copy=(o,r)=>Object.assign(o,r),number=o=>d.getFloat64(o,true),setNumber=(o,x)=>d.setFloat64(o,x,true),v=slot=>{calls.push(['virtual',slot]);assert.equal(slot,0x28);return rect;},clearMount=()=>{s.field367c=null;},own={record:()=>mountRect};
 const error=opt.error==='native'?{nativeCode:7}:Error('host'),reference=(offset,body)=>{calls.push(['reference',offset]);if(opt.error)throw error;if(opt.secondOnly&&offset===0x1d0)Object.assign(collision,{field0:462,field4:315,field8:557,fieldc:390});return body({case:true});},overlap=(a,b)=>a.field0<b.field8&&a.field4<b.fieldc&&a.field8>b.field0&&a.fieldc>b.field4;
 const c={floor:opt.floor??344,force:0,mass:100,pi:Math.PI,caseMatches:()=>{calls.push(['caseMatches']);return false;}};
 globalThis.__stoolReleaseTrace={token:opt.wrong?0:heap.token(actor),releaseCount:0,rows:[]};
 const bindings={heap,actor,s,c,rect,physical,collision,copy,number,setNumber,v,clearMount,own,reference,overlap,area,world,retained,createNativeHeapRecordViews,mountedRect};
 for(const name of['mount','ledges','caseObstructed'])c[name]=Function(...Object.keys(bindings),`return (${source[which][name]});`)(...Object.values(bindings));
 const release=Function(...Object.keys(bindings),`return (${source[which].release});`)(...Object.values(bindings));let thrown=false;try{release();}catch(e){assert.equal(e,error);thrown=true;}
 const trace=globalThis.__stoolReleaseTrace;delete globalThis.__stoolReleaseTrace;return{calls,state:s.field3c10,mounted:ledges.includes(s.field367c),thrown,trace};
}
for(const [label,options]of Object.entries({clear:{},firstObstruction:{collision:true,overlap:true},secondObstruction:{secondOnly:true,overlap:true},flagOff:{flag:0},fast:{speed:15},belowHorizon:{floor:300},noLedges:{noLedges:true},nativeThrow:{error:'native'},hostThrow:{error:'host'},wrongActor:{wrong:true}}))test(`full release decision tree keeps original calls/results: ${label}`,()=>{const a=run('before',options),b=run('after',options);for(const key of['calls','state','mounted','thrown'])assert.deepEqual(b[key],a[key]);if(label==='clear'){assert.equal(b.mounted,true);assert.deepEqual(b.trace.rows.map(r=>r.kind),['release','obstruction','obstruction','ledges','mount']);assert.deepEqual(b.trace.rows.filter(r=>r.kind==='obstruction').map(r=>[r.offset,r.result]),[[0x1c0,false],[0x1d0,false]]);const list=b.trace.rows.find(r=>r.kind==='ledges');assert.equal(list.count,2);assert.deepEqual(list.candidates.map(r=>r.flag29),[0,1]);assert.ok(b.calls.some(x=>x[0]==='area'&&x[3]===1));}if(label==='firstObstruction')assert.deepEqual(b.trace.rows.map(r=>r.kind),['release','obstruction']);if(label==='secondObstruction')assert.deepEqual(b.trace.rows.map(r=>r.kind),['release','obstruction','obstruction']);if(label==='wrongActor')assert.deepEqual(b.trace.rows,[]);});

import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeToyPickup} from '../../web/petz/native-toy-pickup.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
test('current projection matches actual ToyPickup release queue and native playback, including missing DroppedA',()=>{
 for(const row of source.vectors){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,notifyNativeToyPickup(){}},alloc=world.allocateNativePetConstruction,film=createNativeTextureBitmapStorage(alloc(0x150)),stack=nativeStackStorage(alloc(0xa4));stack.words=alloc(64);film.field114=stack;film.field112=0;film.field118=1;film.fieldc=1;
  const available=Object.entries(row.groups).filter(([,frames])=>frames.length),shared={field84:alloc(available.length*4),field88:available.length};let first=0;
  for(const [i,[name,frames]]of available.entries()){const views=createNativeHeapRecordViews(heap,alloc(32));views.pointers.add(16);views.pointers.add(24);const sprite=views.record(0,32);sprite.field10=heap.registerStaticStorage(new TextEncoder().encode(name+'\0'));sprite.field14=first;sprite.field1c=frames.length;first+=frames.length;const data=alloc(frames.length*24),d=new DataView(data.buffer,data.byteOffset,data.length);frames.forEach((r,j)=>{d.setInt16(j*24,r[0],true);d.setInt16(j*24+2,r[1],true);d.setUint16(j*24+8,r[3]-r[1],true);d.setUint16(j*24+10,r[2]-r[0],true);});sprite.field18=data;heap.writePointer(shared.field84,i*4,sprite);}
  film.field148=shared;const actor=alloc(0x3c84);actor.execution={field0:{},flag3666:1,field3c24:film,field3c48:null};
  const events=[];createNativeToyPickup(world,(_a,_t,slot)=>{events.push(slot);if(slot===0x18c)return-1;assert.equal(slot,0x2a8);}).release(actor,0,0);
  assert.equal(film.field118,0,'actual release must reset before named groups');assert.deepEqual(events,[0x2a8,0x18c]);
  const api=createNativeFilmstripPlayback(world),r={field0:row.rect[0],field4:row.rect[1],field8:row.rect[2],fieldc:row.rect[3]};
  for(const expected of row.steps){assert.equal(api.step(film,r),true);assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc],expected);}
  assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc],row.expected);assert.equal(api.step(film,r),false);
 }
});
