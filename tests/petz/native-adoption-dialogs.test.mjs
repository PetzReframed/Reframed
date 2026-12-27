import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionDialogs,initializeNativeAdoptionDialogGlobals,NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
import {createNativeAdoptionAdoptNow} from '../../web/petz/native-adoption-adopt-now.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {clearNativeRehomingOwner,createNativeAdoptionVisit,NATIVE_REHOMING_CONFIRM} from '../../web/petz/native-adoption-rehome.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {ADOPTION_NAMES} from './test-pets.js';
// The names typed for the new pet are the roles adopted and secondAdopted (tests/petz/test-pets.js).
const PET=ADOPTION_NAMES.adopted,SECOND=ADOPTION_NAMES.secondAdopted;
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const put=(b,s)=>{for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);b[s.length]=0;};
const STRINGS={0x1be4:'Female',0x1be5:'Male',0x158b:'Petz 5',0x1589:'Please enter a name.',0x15fb:''};
function fixture({names=[]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const controls=new Map([[0x454,'Name Your %s %s'],[0x450,'Now that you have decided to adopt this %s, what name would you like it to have?'],[0x44e,''],[0x44f,''],
  [1118,'%sEvery day that I, %s, play with Petz 5:'],[1119,'%s    - I promise to give %s, my %s, love and affection.'],[1120,'%s    - I promise to feed and play with %s.'],[1121,'%s    - I promise to pet %s and reward good behavior with treatz.'],[1122,'%s    - I understand that if neglected or abused, %s will run away.'],[1123,'%s the %s'],[1124,'Adopted this %d%s day of %s, %d.']]);
 const procs=new Map(),longs=new Map();
 const rows=heap.hostServices.allocateNativePetConstruction(Math.max(names.length,1)*0x430);names.forEach((n,i)=>put(heap.bytes(rows,i*0x430+2,256),n));
 const shell={field518:{module:true},field540:{hwnd:'main'},field550:0,flag2b:0,field278:2,field240:0};
 const world={...heap.hostServices,nativeRuntimeMemory:heap,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeApplicationGlobals:()=>null,
  global66aa00:rows,global66aa04:names.length,global66a338:{cursor:true},global66acf8:{empty:true},global6587e0:{queue:true},global6626a8:null,
  getNativeErrorMessageStackBytes:n=>new Uint8Array(n),
  loadStringA:(_m,id,out,n)=>{const s=STRINGS[id]??`#${id}`;put(out,s.slice(0,n-1));return s.length;},
  getDlgItem:(_h,id)=>({id}),setWindowLongA:(h,index,value)=>{const key=`${h.id}/${index}`,old=longs.get(key)??(index===-4?'default':0);longs.set(key,value);events.push(['long',h.id,index]);return old;},getWindowLongA:(h,index)=>longs.get(`${h.id}/${index}`)??(index===-4?'default':0),
  getDlgItemTextA:(_h,id,out,n)=>{put(out,(controls.get(id)??'').slice(0,n-1));return 0;},
  setDlgItemTextA:(_h,id,text)=>{controls.set(id,ansi(text));return 1;},setFocus:h=>events.push(['focus',h.id]),sendMessageA:(h,m,w,l)=>events.push(['send',h.id,m,w,l]),messageBeep:t=>events.push(['beep',t]),
  callWindowProcA:(proc,h,m,w)=>events.push(['default',proc,h.id,m,w]),playNativeAdoptionDialogSound:(_c,e)=>events.push(['sound',e]),notifyNativeAdoptionDialogEvent4cefd0:(e)=>events.push(['event',e]),
  closeNativeIntroDialog401ef0:(_h,r)=>events.push(['close',r]),beginPaint:()=>'dc',endPaint:()=>1,
  getWindowRect:(h,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);d.setInt32(0,0,true);d.setInt32(8,h?.id===0x45e?539:561,true);return 1;},
  getLocalTime:out=>{const d=new DataView(out.buffer,out.byteOffset,16);d.setUint16(0,2026,true);d.setUint16(2,10,true);d.setUint16(6,22,true);return 1;},
  translateNativeAdoptionPledgeLabel47b0a0:(_s,t)=>events.push(['translate',ansi(t)]),  loadNativeAdoptionPledgeBitmap43d350:()=>({bitmap:511}),deleteObject:b=>events.push(['delete',b]),
  nativeAdoptionDialogGdi:{createFonts:()=>({field0:'f0',field4:'f4'}),destroyFonts:f=>events.push(['fonts',f.field4]),textWidth:(_h,_f,text)=>text.length*4,drawBitmap:()=>1,drawText:()=>1},
  resolveNativeMessageBox:intent=>{events.push(['box',ansi(intent.message)]);return Promise.resolve(1);}};
 initializeNativeErrorMessageGlobals(world,heap);initializeNativeAdoptionDialogGlobals(world,heap);
 return{heap,world,shell,events,controls,longs,api:createNativeAdoptionDialogs(world)};
}
test('naming dialog initializes the original texts, edit filters and the 0x33 event in 40ea70 order',()=>{
 const f=fixture();put(f.world.global658e10,SECOND);put(f.world.global659104,'Alley Cat');put(f.world.global659424,'Owner');
 assert.equal(f.api.nameProcedure({hwnd:1},0x110,0,1),1);
 assert.deepEqual(f.events.filter(e=>e[0]!=='long'),[['sound',0x14],['event',0x33]]);
 assert.equal(f.controls.get(0x454),'Name Your Male Alley Cat');assert.equal(f.controls.get(0x450),'Now that you have decided to adopt this Alley Cat, what name would you like it to have?');
 assert.deepEqual([f.controls.get(0x44e),f.controls.get(0x44f)],[SECOND,'Owner']);
 assert.equal(f.longs.get(`${0x44e}/-4`),NATIVE_ADOPTION_DIALOGS.edit);assert.equal(f.longs.get(`${0x44f}/-21`),'default');
 f.controls.set(0x454,'Name Your %s %s');f.api.nameProcedure({hwnd:1},0x110,0,3);assert.equal(f.controls.get(0x454).startsWith('Name Your Female'),true);
});
test('edit filter beeps on filename characters, ampersand and NUL and forwards everything else to the saved procedure',()=>{
 const f=fixture(),edit={id:0x44e};f.longs.set(`${0x44e}/-21`,'default');
 for(const c of ['/','\\',':','*','?','<','>','|','"','&'])assert.equal(f.api.editProcedure(edit,0x102,c.charCodeAt(0),0),1);
 assert.equal(f.api.editProcedure(edit,0x102,0,0),1);assert.equal(f.events.filter(e=>e[0]==='beep').length,11);
 f.api.editProcedure(edit,0x102,0x61,0);f.api.editProcedure(edit,0x100,0x2f,0);
 assert.deepEqual(f.events.filter(e=>e[0]==='default'),[['default','default',0x44e,0x102,0x61],['default','default',0x44e,0x100,0x2f]]);
});
test('OK trims the pet name, rejects a case-insensitive duplicate with message 0x1d, then accepts and strips the owner name',async()=>{
 const f=fixture({names:[PET.toLowerCase()]}),{procedureAsync}=f.api.resolve(NATIVE_ADOPTION_DIALOGS.name);f.world.global658f24=-1;
 f.controls.set(0x44e,`${PET}  `);f.controls.set(0x44f,'Te/st');
 assert.equal(await procedureAsync({hwnd:1},0x111,1,0),1);
 assert.equal(f.world.global6696c4,0x1d);assert.deepEqual(f.events.find(e=>e[0]==='focus'),['focus',0x44e]);assert.deepEqual(f.events.find(e=>e[0]==='send'),['send',0x44e,0xb1,0,-1]);
 assert.equal(f.controls.get(0x44e),`${PET}`);assert.equal(f.events.some(e=>e[0]==='close'),false);
 f.controls.set(0x44e,SECOND);assert.equal(await procedureAsync({hwnd:1},0x111,1,0),1);
 assert.deepEqual(f.events.at(-1),['close',1]);assert.equal(ansi(f.world.global659424),'Test');assert.equal(ansi(f.world.global658e10),SECOND);
 f.controls.set(0x44f,'   ');await procedureAsync({hwnd:1},0x111,1,0);assert.equal(f.world.global6696c4,0x1c);
});
test('a disabled pet still reserves its save name',async()=>{
 const f=fixture({names:[]}),{procedureAsync}=f.api.resolve(NATIVE_ADOPTION_DIALOGS.name);f.world.global658f24=-1;
 f.world.nativeContentSwitch={petOff:file=>file===PET+'.pet'};
 f.controls.set(0x44e,PET);f.controls.set(0x44f,'Test');
 await procedureAsync({hwnd:1},0x111,1,0);
 assert.equal(f.world.global6696c4,0x1d);assert.equal(f.events.some(e=>e[0]==='close'),false);
});
test('name dialog keeps adoption and Rename open until the name fits the native save path',async()=>{
 const {t}=createBrowserI18n();
 for(const index of [-1,0]){
  const f=fixture({names:index<0?[]:[PET]}),dialog={};
  const prompts=[],{procedureAsync}=f.api.resolve(NATIVE_ADOPTION_DIALOGS.name);
  f.world.global658f24=index;
  f.world.getNativePetNameTooLongMessage=max=>t('petName.tooLong',{max});
  f.world.resolveNativeMessageBox=async intent=>{prompts.push(intent);return 1;};
  f.controls.set(0x44f,'Tester');
  f.controls.set(0x44e,'x'.repeat(235)+'  ');
  assert.equal(await procedureAsync(dialog,0x111,1,0),1);
  assert.equal(prompts.length,1);
  assert.match(prompts[0].message,/at most 234 characters/);
  assert.deepEqual(f.events.filter(event=>['focus','send','close'].includes(event[0])),[
   ['focus',0x44e],['send',0x44e,0xb1,0,-1],
  ]);
  assert.equal(f.controls.get(0x44e),'x'.repeat(235));
  f.controls.set(0x44e,'y'.repeat(234)+'  ');
  assert.equal(await procedureAsync(dialog,0x111,1,0),1);
  assert.deepEqual(f.events.at(-1),['close',1]);
  assert.equal(ansi(f.world.global658e10),'y'.repeat(234));
 }
});
test('pledge dialog composes the five padded lines, title and localized ordinal date, then loads bitmap 0x1ff',()=>{
 const f=fixture();put(f.world.global658e10,`${PET}`);put(f.world.global659104,'Alley Cat');put(f.world.global659424,'Tester');f.world.global659534={field4:'f4'};
 assert.equal(f.api.pledgeProcedure({hwnd:1},0x110,0,{picture:true}),1);
 const unpadded=['Every day that I, Tester, play with Petz 5:',`    - I promise to give ${PET}, my Alley Cat, love and affection.`,`    - I promise to feed and play with ${PET}.`,`    - I promise to pet ${PET} and reward good behavior with treatz.`,`    - I understand that if neglected or abused, ${PET} will run away.`];
 const widest=Math.max(...unpadded.map(l=>l.length))*4,pad=Math.trunc((539-widest)/2)+1,spaces=Math.trunc(pad/4)+1;
 [1119,1120,1121,1122].forEach((id,i)=>assert.equal(f.controls.get(id),' '.repeat(spaces)+unpadded[i+1]));
 assert.equal(f.controls.get(1118),' '.repeat(spaces)+'Every day that I, Tester, play with Petz 5:');
 assert.equal(f.controls.get(1123),`${PET} the Alley Cat`);assert.equal(f.controls.get(1124),'Adopted this 22nd day of October, 2026.');
 assert.deepEqual(f.world.global6590f4,{bitmap:511});assert.deepEqual(f.world.global659538,{picture:true});
 const draws=[];f.world.nativeAdoptionDialogGdi.drawBitmap=(bitmap,_hwnd,_dc,...args)=>draws.push([bitmap,...args]);
 f.api.pledgeProcedure({hwnd:1},0xf,0,0);
 assert.deepEqual(draws,[[{bitmap:511},0x4b5,0,0],[{picture:true},0x465,0,0,'over']]);
 f.api.pledgeProcedure({hwnd:1},0x111,1,0);assert.deepEqual(f.events.slice(-2),[['delete',{bitmap:511}],['close',1]]);assert.equal(f.world.global6590f4,null);
});
test('40fef0 refuses a second modal, otherwise yields the original naming dialog and cleans up on Cancel',()=>{
 const f=fixture(),adopt=createNativeAdoptionAdoptNow(f.world),options={field34:0};f.world.getPetLifecycleGlobals=()=>options;
 f.shell.field240=new Uint8Array(256);put(f.shell.field240,'Tester');
 const descriptor={field2:new Uint8Array(256),field330:new Uint8Array(256)};put(descriptor.field2,SECOND);put(descriptor.field330,'Alley Cat');
 const info={field5bbb8:null,flag5bbb0:1,field5bbb4:{}};
 f.shell.field550=1;assert.deepEqual(adopt.name(descriptor,info,{value:0}).next(),{done:true,value:false});
 f.shell.field550=0;const task=adopt.name(descriptor,info,{value:0}),step=task.next();
 assert.deepEqual([step.value.kind,step.value.id,step.value.param,step.value.procedure],['dialog',0xa3,3,NATIVE_ADOPTION_DIALOGS.name]);
 assert.deepEqual([options.field34,f.shell.field550,f.world.global658f24],[1,1,-1]);
 assert.deepEqual([ansi(f.world.global658e10),ansi(f.world.global659104),ansi(f.world.global659424)],[SECOND,'Alley Cat','Tester']);
 assert.deepEqual(task.next(0),{done:true,value:false});assert.equal(f.shell.field550,0);assert.deepEqual(f.events.at(-1),['fonts','f4']);assert.equal(f.world.global659534,null);
});
function visitorFixture(){
 const f=fixture(),pet={execution:{flag3e0c:0,field3d50:{field14:[]}},stateMachine:{field4:0}},slot={fieldc:pet};
 f.world.global66aacc={execution:{field3ce4:slot}};
 f.shell.field550=0;
 return{...f,pet,slot,visit:createNativeAdoptionVisit(f.world,slot,pet,PET,1)};
}
test('a visitor lost during naming is declined before touching its identity or playing the jingle',()=>{
 const f=visitorFixture(),descriptor={field2:new Uint8Array(256),field330:new Uint8Array(256)};
 f.world.getPetLifecycleGlobals=()=>({field34:0});
 f.shell.field240=new Uint8Array(256);put(descriptor.field2,PET);
 const played={value:0},task=createNativeAdoptionAdoptNow(f.world).name(descriptor,{field5bbb8:null,flag5bbb0:0},played,f.visit);
 assert.equal(task.next().value.id,0xa3);
 f.slot.fieldc=null;
 assert.deepEqual(task.next(1),{done:true,value:false});
 assert.equal(played.value,0);assert.equal(f.shell.field550,0);assert.equal(f.visit.status().outcome,'home');
});
test('a departing visitor cannot start a claim confirmation after the pledge',()=>{
 for(const leave of [
  f=>{f.pet.stateMachine.field4=13;},f=>{f.pet.execution.flag3e0c=1;},
  f=>{f.pet.execution.field3d50.field14.push({field4:25});},f=>{f.slot.fieldc={};},
  f=>{const previous=f.world.global66aacc;f.world.global66aacc=null;f.visit.status();f.world.global66aacc=previous;}
 ]){
  const f=visitorFixture();assert.equal(f.visit.canAdopt(),true);leave(f);
  assert.deepEqual(f.visit.adoptTask(assert.fail).next(),{done:true,value:false});
 }
});
test('the visit stays open through confirmation and writing, and only a durable save completes it',()=>{
 for(const saved of [true,false]){
  const {visit}=visitorFixture(),task=visit.adoptTask(function*(){return yield {kind:'write'};});
  assert.equal(task.next().value.procedure,NATIVE_REHOMING_CONFIRM);
  assert.equal(visit.sendHome(),false);
  for(let i=0;i<25;i++)visit.tick();
  assert.equal(visit.status().seconds,0);
  assert.equal(task.next(1).value.kind,'write');
  assert.equal(visit.status().outcome,null);assert.equal(visit.sendHome(),false);
  assert.deepEqual(task.next(saved),{done:true,value:true});
  assert.equal(visit.status().outcome,saved?'adopted':'save-failed');
  assert.equal(visit.canAdopt(),false);
 }
});
test('losing the slot or throwing after server acceptance reports a failed save',()=>{
 const {visit,slot}=visitorFixture(),task=visit.adoptTask(assert.fail);
 assert.equal(task.next().value.procedure,NATIVE_REHOMING_CONFIRM);
 slot.fieldc=null;
 assert.equal(visit.status().outcome,null);
 assert.deepEqual(task.next(1),{done:true,value:false});
 assert.equal(visit.status().outcome,'save-failed');
 const second=visitorFixture().visit,error=Error('save interrupted'),failed=second.adoptTask(function*(){throw error;});
 failed.next();assert.throws(()=>failed.next(1),error);
 assert.equal(second.status().outcome,'save-failed');
});
test('a visiting pet can be given a unique name after a collision, and cancelling an edit keeps its original name',async()=>{
 const f=fixture({names:[PET.toLowerCase()]}),adopt=createNativeAdoptionAdoptNow(f.world),dialog={};
 const descriptor={field2:new Uint8Array(256),field330:new Uint8Array(256)};
 put(descriptor.field2,PET);put(descriptor.field330,'Calico');
 const info={field5bbb8:null,flag5bbb0:0,field5bbb4:{}},options={field34:0};
 f.world.getPetLifecycleGlobals=()=>options;
 f.world.nativeAdoptionRehome={isVisitor:()=>true};
 f.shell.field240=new Uint8Array(256);put(f.shell.field240,'Tester');
 const {procedureAsync}=f.api.resolve(NATIVE_ADOPTION_DIALOGS.name);
 function open(){
  const task=adopt.name(descriptor,info,{value:0}),step=task.next();
  assert.equal(step.value.id,0xa3);f.api.nameProcedure(dialog,0x110,0,step.value.param);
  assert.equal(f.controls.get(0x44e),PET);
  return task;
 }
 const first=open();
 await procedureAsync(dialog,0x111,1,0);
 assert.equal(f.world.global6696c4,0x1d);
 assert.ok(!f.events.some(([op])=>op==='close'));
 f.controls.set(0x44e,SECOND);
 await procedureAsync(dialog,0x111,2,0);
 assert.deepEqual(first.next(0),{done:true,value:false});
 assert.equal(ansi(descriptor.field2),PET);
 const retry=open();f.controls.set(0x44e,SECOND);
 await procedureAsync(dialog,0x111,1,0);
 assert.deepEqual(f.events.at(-1),['close',1]);assert.equal(ansi(f.world.global658e10),SECOND);
 retry.return();
});
test('port (rehoming): the naming dialog of a visiting pet offers the name this player entered last, never the owner text of the pet file',()=>{
 const f=fixture(),adopt=createNativeAdoptionAdoptNow(f.world),identity=createNativePetIdentityInfo(f.world),options={field34:0};f.world.getPetLifecycleGlobals=()=>options;
 const descriptor={field2:new Uint8Array(256),field330:new Uint8Array(256)};put(descriptor.field2,ADOPTION_NAMES.thirdAdopted);put(descriptor.field330,'Great Dane');
 const text=value=>{const b=new Uint8Array(value.length+1);put(b,value);return b;};
 // A PetzInfo as the pet-file loader leaves it: a TextInfo for the owner, holding the file's owner text (none: length 0).
 const loaded=owner=>{const record=identity.constructText(f.world.allocateNativePetConstruction(12));if(owner!==null)identity.adoptText(record,text(owner),-1);return{field5bbb8:record,flag5bbb0:0,field5bbb4:{}};};
 // "Your Name" (659424) as 40fef0 has it when dialog 163 opens; the dialog is then cancelled.
 const offered=info=>{const task=adopt.name(descriptor,info,{value:0}),step=task.next();assert.equal(step.value.id,0xa3);const shown=ansi(f.world.global659424);assert.deepEqual(task.next(0),{done:true,value:false});return shown;};
 f.shell.field240=new Uint8Array(256);put(f.shell.field240,'unknown'); // string 0x1c02, the Shell's name until the player enters one
 assert.equal(offered(loaded(null)),'unknown','an adoption pet has no owner: the name kept by the Shell is offered');
 const stored=loaded('Adoption Center');assert.equal(offered(stored),'Adoption Center','40fef0 itself offers the owner text of the PetzInfo it is given');
 clearNativeRehomingOwner(f.world,stored);assert.deepEqual([stored.field5bbb8.field4,stored.field5bbb8.field8],[null,0],'the visitor comes out with no owner, as an adoption pet');
 assert.equal(offered(stored),'unknown','a player who never entered a name is offered what any adoption offers');
 put(f.shell.field240,'Tester');const other=loaded('Previous Owner');clearNativeRehomingOwner(f.world,other);
 assert.equal(offered(other),'Tester','the name this player entered last');assert.equal(ansi(f.shell.field240),'Tester','the remembered name is not touched');
 const empty=loaded(null);clearNativeRehomingOwner(f.world,empty);assert.equal(offered(empty),'Tester');
 for(const none of [{field5bbb8:null},{},null])assert.doesNotThrow(()=>clearNativeRehomingOwner(f.world,none));
});
function alertFixture(count,{height=900,large=0,pictures}={}){
 const names=Array.from({length:count},(_,i)=>i===1?'Bartholomew Jr':`Pet${i}`),f=fixture({names}),calls=[];
 Object.assign(f.shell,{field2a0:0,field2a8:height});
 const registry=f.heap.hostServices.allocateNativePetConstruction(count*16);
 for(let i=0;i<count;i++){
  const info=f.heap.hostServices.allocateNativePetConstruction(0x1408);f.heap.writePointer(registry,i*16+12,info);
  if(pictures?.[i]!==null){const picture=f.heap.hostServices.allocateNativePetConstruction(4);f.heap.writePointer(picture,0,{bitmap:i});f.heap.writePointer(info,0x1404,picture);}
 }
 Object.assign(f.world,{global66aa10:registry,global659534:{field0:'f0',field4:'f4',flag8:0,flag9:large},
  getWindowRect:(h,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);if(h?.id===0x47e){d.setInt32(0,100,true);d.setInt32(8,148,true);}else if(h?.id){d.setInt32(0,h.id,true);d.setInt32(4,500,true);}else{d.setInt32(0,10,true);d.setInt32(4,20,true);d.setInt32(8,510,true);d.setInt32(12,620,true);}return 1;},
  screenToClient:(_h,p)=>{const d=new DataView(p.buffer,p.byteOffset,8);d.setInt32(4,d.getInt32(4,true)-100,true);return 1;},
  mapDialogRect:(_h,r)=>{const d=new DataView(r.buffer,r.byteOffset,16);d.setInt32(12,d.getInt32(12,true)*2,true);return 1;},
  setWindowPos:(h,...a)=>{calls.push(['pos',h?.id??'dialog',...a]);return 1;},showWindow:(h,c)=>{calls.push(['show',h.id,c]);return 1;}});
 f.world.nativeAdoptionDialogGdi.drawBitmap=(b,_h,dc,id,x,y)=>{calls.push(['draw',b.bitmap,dc,id,x,y]);return 1;};
 f.controls.set(0x488,'you already have %d Petz right now.');
 return{...f,calls};
}
test('Petz Care Alert 40f1f0 fits names, closes empty rows, formats the count and draws each portrait',()=>{
 const f=alertFixture(3),h={hwnd:9};
 assert.equal(f.api.alertProcedure(h,0x30,{font:'dialog'},0),0);assert.deepEqual(f.world.global658f3c,{font:'dialog'});
 assert.equal(f.api.alertProcedure(h,0x110,0,0),1);
 assert.deepEqual(f.events.filter(e=>e[0]==='sound'),[['sound',0x13]]);
 assert.equal(f.world.global658f8c,3);assert.equal(f.world.global658cec,3);
 // Width 48, "..." costs 12 (textWidth is 4 per character): 14 characters become 9 plus "...".
 assert.deepEqual([0x47e,0x47f,0x480].map(id=>f.controls.get(id)),['Pet0','Bartholom...','Pet2']);
 const moved=f.calls.filter(c=>c[0]==='pos'&&c[1]!=='dialog');
 assert.deepEqual(moved.map(c=>c[1]),[0x48b,1,2,0x48e,0x48f,0x489,0x48a,0x48c,0x48d]);
 assert.ok(moved.every(c=>c[3]===c[1]&&c[4]===500-100-2*0x43*2&&c[7]===0x15));
 const hidden=f.calls.filter(c=>c[0]==='show').map(c=>c[1]);
 assert.deepEqual(hidden,[0x477,0x481,0x478,0x482,0x479,0x483,0x47a,0x484,0x47b,0x485,0x47c,0x486,0x48b,0x48a,0x48f]);
 assert.deepEqual(f.calls.find(c=>c[1]==='dialog'),['pos','dialog',0,0,0,500,600-0x43*4,0x16]);
 assert.equal(f.controls.get(0x488),'you already have 3 Petz right now.');
 f.calls.length=0;assert.equal(f.api.alertProcedure(h,0xf,0,0),1);
 assert.deepEqual(f.calls,[['draw',0,'dc',0x474,0,0],['draw',1,'dc',0x475,0,0],['draw',2,'dc',0x476,0,0]]);
 for(const [message,wp,result] of [[0x111,1,1],[0x111,2,0],[0x10,0,0]]){f.events.length=0;assert.equal(f.api.alertProcedure(h,message,wp,0),1);assert.deepEqual(f.events,[['close',result]]);}
 f.events.length=0;assert.equal(f.api.alertProcedure(h,0x111,0x47e,0),0);assert.deepEqual(f.events,[]);
 assert.equal(f.api.resolve(NATIVE_ADOPTION_DIALOGS.alert).procedure,f.api.alertProcedure);
});
test('Petz Care Alert limits portraits by screen height and large fonts and uses string 0x1bcd past the limit',()=>{
 const f=alertFixture(10,{height:0x243,large:1,pictures:{1:null}}),h={hwnd:9};
 f.api.alertProcedure(h,0x110,0,0);
 assert.equal(f.world.global658cec,3);assert.equal(f.controls.get(0x488),'#7117');
 assert.deepEqual(f.calls.filter(c=>c[0]==='show').slice(-2).map(c=>c[1]),[0x489,0x48e]);
 assert.equal(f.calls.some(c=>c[0]==='show'&&c[1]===0x48b),false);
 f.calls.length=0;f.api.alertProcedure(h,0xf,0,0);assert.deepEqual(f.calls.map(c=>c[3]),[0x474,0x476]);
 const g=alertFixture(10,{height:0x2ed});g.api.alertProcedure(h,0x110,0,0);assert.equal(g.world.global658cec,9);
 assert.equal(g.calls.some(c=>c[0]==='pos'),false);
});
test('Petz Care Alert keeps every cell when fewer than three are empty (40f060 divides by three)',()=>{
 const f=alertFixture(7),h={hwnd:9};f.api.alertProcedure(h,0x110,0,0);
 assert.equal(f.world.global658cec,7);assert.equal(f.calls.some(c=>c[0]==='pos'),false);
 assert.deepEqual(f.calls.filter(c=>c[0]==='show').map(c=>c[1]),[0x48b,0x48a,0x48f]);
});
