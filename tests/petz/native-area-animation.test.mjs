import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaAnimation} from '../../web/petz/native-area-animation.js';

function fixture(mode=1,hour=12,minute=50){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),owner=heap.hostServices.allocateNativePetConstruction(36);owner.fill(0xa5);
 const shell={field4fc:-1},world={global6658d0:{},getShlGlobals:()=>shell,getLocalTime(bytes){const d=new DataView(bytes.buffer,bytes.byteOffset,16);d.setUint16(0,2026,true);d.setUint16(8,hour,true);d.setUint16(10,minute,true);},readNativeAreaHelpOption(registry,name,out,size,type,flags){assert.equal(registry,world.global6658d0);assert.equal(name,'Day-Night Mode');assert.deepEqual([out[0],size,type,flags],[-1,4,3,0]);out[0]=mode;}};
 return {owner,d:new DataView(owner.buffer,owner.byteOffset,36),world,shell,api:createNativeAreaAnimation(world),clock:(h,m)=>{hour=h;minute=m;}};
}
test('constructor preserves untouched storage and implements all registry modes and hour boundaries',()=>{
 for(const mode of [-1,0,1,2,3,4])for(const hour of [5,6,17,18]){
  const f=fixture(mode,hour);f.api.construct(f.owner);const effective=mode>=0&&mode<=3?mode:1;
  assert.equal(f.shell.field4fc,effective);assert.equal(f.d.getInt32(16,true),[4,2,1,5][effective]);assert.equal(f.owner[20],effective===3||effective===2&&(hour<6||hour>=18)?1:0);
  assert.ok(f.owner.slice(0,16).every(x=>x===0xa5));assert.ok(f.owner.slice(21,24).every(x=>x===0xa5));assert.equal(f.d.getInt32(32,true),10);assert.equal(f.d.getInt32(24,true),0);assert.equal(f.d.getInt32(28,true),0);
 }
});
test('twenty-minute mode toggles only on exact minute and wraps mode-change deadlines',()=>{
 const f=fixture(1,12,50);f.api.construct(f.owner);f.api.update(f.owner);assert.equal(f.owner[20],0);
 f.clock(13,10);f.api.update(f.owner);assert.equal(f.owner[20],1);assert.equal(f.d.getInt32(32,true),30);assert.equal(f.d.getUint16(8,true),13);
 f.api.update(f.owner);assert.equal(f.owner[20],1);
 f.shell.field4fc=0;f.api.update(f.owner);assert.equal(f.owner[20],0);
 f.shell.field4fc=1;f.clock(13,50);f.api.update(f.owner);assert.equal(f.d.getInt32(32,true),10);assert.equal(f.owner[20],0);
});
test('real-clock changes stamp SYSTEMTIME only on day/night transitions and update captures clock callback',()=>{
 const f=fixture(2,17,0);f.api.construct(f.owner);f.api.update(f.owner);assert.equal(f.d.getUint32(0,true),0xa5a5a5a5);
 f.clock(18,0);f.api.update(f.owner);assert.equal(f.d.getUint16(8,true),18);assert.equal(f.owner[20],1);
 f.clock(20,0);f.api.update(f.owner);assert.equal(f.d.getUint16(8,true),18);
 const original=f.world.getLocalTime;let calls=0;f.world.getShlGlobals=()=>{if(++calls===2)f.world.getLocalTime=()=>{throw Error('replacement must not run');};return f.shell;};
 f.clock(6,0);f.api.update(f.owner);assert.equal(f.owner[20],0);assert.equal(f.d.getUint16(8,true),6);assert.notEqual(f.world.getLocalTime,original);
});

test('switching into Compressed Time at every minute preserves the current phase and toggles at the next twenty-minute deadline',()=>{
 for(const mode of [0,2,3])for(let minute=0;minute<60;minute++){
  const f=fixture(mode,12,minute);f.api.construct(f.owner);const before=f.owner[20];
  f.shell.field4fc=1;f.api.update(f.owner);
  const deadline=(minute+20)%60,hour=12+Math.floor((minute+20)/60);
  assert.equal(f.d.getInt32(32,true),deadline,JSON.stringify({mode,minute}));assert.equal(f.owner[20],before);
  f.clock(deadline===0?hour-1:hour,(deadline+59)%60);f.api.update(f.owner);assert.equal(f.owner[20],before);
  f.clock(hour,deadline);f.api.update(f.owner);assert.equal(f.owner[20],1-before);assert.equal(f.d.getUint16(8,true),hour);assert.equal(f.d.getUint16(10,true),deadline);
  assert.equal(f.d.getInt32(32,true),(deadline+20)%60);f.api.update(f.owner);assert.equal(f.owner[20],1-before,'one toggle at the matched minute');
 }
});

test('room override uses native lighting modes without modifying General Options or the clock',()=>{
 const f=fixture(2,12,50),area={},other={};let mode=3;f.world.nativeRoomTimeMode=a=>a===area?mode:null;
 f.api.construct(f.owner,area);assert.equal(f.shell.field4fc,2);assert.equal(f.owner[20],1);
 mode=0;f.api.update(f.owner,area);assert.equal(f.owner[20],0);assert.equal(f.shell.field4fc,2);
 mode=1;f.api.update(f.owner,area);assert.equal(f.d.getInt32(32,true),10);f.clock(13,10);f.api.update(f.owner,area);assert.equal(f.owner[20],1);
 mode=null;f.api.update(f.owner,area);assert.equal(f.owner[20],0,'default resumes real time');
 mode=3;f.api.update(f.owner,other);assert.equal(f.owner[20],0,'another room retains General Options');assert.equal(f.shell.field4fc,2);
});
