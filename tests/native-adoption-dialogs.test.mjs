import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeAdoptionDialogs,initializeNativeAdoptionDialogGlobals,NATIVE_ADOPTION_DIALOGS} from '../web/native-adoption-dialogs.js';
import {createNativeAdoptionAdoptNow} from '../web/native-adoption-adopt-now.js';
import {initializeNativeErrorMessageGlobals} from '../web/native-error-message.js';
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
 const f=fixture();put(f.world.global658e10,'Scamp');put(f.world.global659104,'Alley Cat');put(f.world.global659424,'Owner');
 assert.equal(f.api.nameProcedure({hwnd:1},0x110,0,1),1);
 assert.deepEqual(f.events.filter(e=>e[0]!=='long'),[['sound',0x14],['event',0x33]]);
 assert.equal(f.controls.get(0x454),'Name Your Male Alley Cat');assert.equal(f.controls.get(0x450),'Now that you have decided to adopt this Alley Cat, what name would you like it to have?');
 assert.deepEqual([f.controls.get(0x44e),f.controls.get(0x44f)],['Scamp','Owner']);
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
 const f=fixture({names:['whiskers']}),{procedureAsync}=f.api.resolve(NATIVE_ADOPTION_DIALOGS.name);f.world.global658f24=-1;
 f.controls.set(0x44e,'Whiskers  ');f.controls.set(0x44f,'Te/st');
 assert.equal(await procedureAsync({hwnd:1},0x111,1,0),1);
 assert.equal(f.world.global6696c4,0x1d);assert.deepEqual(f.events.find(e=>e[0]==='focus'),['focus',0x44e]);assert.deepEqual(f.events.find(e=>e[0]==='send'),['send',0x44e,0xb1,0,-1]);
 assert.equal(f.controls.get(0x44e),'Whiskers');assert.equal(f.events.some(e=>e[0]==='close'),false);
 f.controls.set(0x44e,'Scamp');assert.equal(await procedureAsync({hwnd:1},0x111,1,0),1);
 assert.deepEqual(f.events.at(-1),['close',1]);assert.equal(ansi(f.world.global659424),'Test');assert.equal(ansi(f.world.global658e10),'Scamp');
 f.controls.set(0x44f,'   ');await procedureAsync({hwnd:1},0x111,1,0);assert.equal(f.world.global6696c4,0x1c);
});
test('pledge dialog composes the five padded lines, title and localized ordinal date, then loads bitmap 0x1ff',()=>{
 const f=fixture();put(f.world.global658e10,'Whiskers');put(f.world.global659104,'Alley Cat');put(f.world.global659424,'Tester');f.world.global659534={field4:'f4'};
 assert.equal(f.api.pledgeProcedure({hwnd:1},0x110,0,{picture:true}),1);
 const unpadded=['Every day that I, Tester, play with Petz 5:','    - I promise to give Whiskers, my Alley Cat, love and affection.','    - I promise to feed and play with Whiskers.','    - I promise to pet Whiskers and reward good behavior with treatz.','    - I understand that if neglected or abused, Whiskers will run away.'];
 const widest=Math.max(...unpadded.map(l=>l.length))*4,pad=Math.trunc((539-widest)/2)+1,spaces=Math.trunc(pad/4)+1;
 [1119,1120,1121,1122].forEach((id,i)=>assert.equal(f.controls.get(id),' '.repeat(spaces)+unpadded[i+1]));
 assert.equal(f.controls.get(1118),' '.repeat(spaces)+'Every day that I, Tester, play with Petz 5:');
 assert.equal(f.controls.get(1123),'Whiskers the Alley Cat');assert.equal(f.controls.get(1124),'Adopted this 22nd day of October, 2026.');
 assert.deepEqual(f.world.global6590f4,{bitmap:511});assert.deepEqual(f.world.global659538,{picture:true});
 f.api.pledgeProcedure({hwnd:1},0x111,1,0);assert.deepEqual(f.events.slice(-2),[['delete',{bitmap:511}],['close',1]]);assert.equal(f.world.global6590f4,null);
});
test('40fef0 refuses a second modal, otherwise yields the original naming dialog and cleans up on Cancel',()=>{
 const f=fixture(),adopt=createNativeAdoptionAdoptNow(f.world),options={field34:0};f.world.getPetLifecycleGlobals=()=>options;
 f.shell.field240=new Uint8Array(256);put(f.shell.field240,'Tester');
 const descriptor={field2:new Uint8Array(256),field330:new Uint8Array(256)};put(descriptor.field2,'Scamp');put(descriptor.field330,'Alley Cat');
 const info={field5bbb8:null,flag5bbb0:1,field5bbb4:{}};
 f.shell.field550=1;assert.deepEqual(adopt.name(descriptor,info,{value:0}).next(),{done:true,value:false});
 f.shell.field550=0;const task=adopt.name(descriptor,info,{value:0}),step=task.next();
 assert.deepEqual([step.value.kind,step.value.id,step.value.param,step.value.procedure],['dialog',0xa3,3,NATIVE_ADOPTION_DIALOGS.name]);
 assert.deepEqual([options.field34,f.shell.field550,f.world.global658f24],[1,1,-1]);
 assert.deepEqual([ansi(f.world.global658e10),ansi(f.world.global659104),ansi(f.world.global659424)],['Scamp','Alley Cat','Tester']);
 assert.deepEqual(task.next(0),{done:true,value:false});assert.equal(f.shell.field550,0);assert.deepEqual(f.events.at(-1),['fonts','f4']);assert.equal(f.world.global659534,null);
});
