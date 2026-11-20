//1018:1580 with real shared/table/queue owners and explicit synchronous
//platform services. All files/samples below are tiny in-memory test resources.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSoundSharedState,createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
const header=()=>({loop:0,pan:0,pitch:100,volume:100,id:0,filenameFlag:0});
const sample=()=>({field10:22000,field38:22000,fieldfc:23});
function fixture(){
 const calls=[],shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 Object.assign(shared,{field0d92:0,field0d94:0,field6a74:1});
 const shell={field214:1,field216:0,field432:1,field2da:1,field2d8:0,field444:0,field982:1,field54e:'DIR\\',field870:1234};
 const f={calls,shared,shell,time:100,mode:0,ready:1,playing:0,loadStatus:0,startOK:true};
 const platform={
  readMode(){calls.push('mode');return f.mode;},readShell(){calls.push('shell');return shell;},
  hmiDriverReady(){calls.push('ready');return f.ready;},
  hmiInitialize(...args){calls.push(['initialize',...args]);return 0;},hmiLastError(){calls.push('hmiError');return 0x320004;},
  hmiDriverHandle(){calls.push('driver');return 7;},samplesPlaying(driver){assert.equal(driver,7);calls.push('playing');return f.playing;},
  getCallbackCount(index){calls.push(['callbacks',index]);return 0;},
  incrementCallbackCount(index){calls.push(['increment',index]);},decrementCallbackCount(index){calls.push(['decrement',index]);},
  sampleCallback(){},freeSample(value){calls.push(['freeSample',value]);},
  loadSample(path,row,mode){calls.push(['load',path,mode]);row.sample=sample();return f.loadStatus;},
  sampleMemorySize(handle){assert.equal(handle,23);calls.push('sampleSize');return 64;},
  startSample(row,value,driver){assert.equal(driver,7);assert.equal(row.sample===value,true);calls.push('start');if(f.startOK)row.field0=17;},
  openFile(path,mode,size){calls.push(['open',path,mode]);size.value=22000;return 11;},
  closeFile(handle){calls.push(['close',handle]);},readFile(handle,pointer,size){calls.push(['read',handle,pointer,size]);return size;},
  globalHandle(pointer){calls.push(['handle',pointer]);return pointer;},unlockGlobal(handle){calls.push(['unlock',handle]);},
  freeGlobal(handle){calls.push(['freeGlobal',handle]);},allocateGlobal(flags,size){calls.push(['allocate',flags,size]);return {size};},
  lockGlobal(handle){calls.push(['lock',handle]);return new Uint8Array(2);},playWave(pointer,flags){calls.push(['wave',pointer,flags]);return 1;}
 };
 const owner=createOddballzSoundOwner(shared,{platform,readTicks(){calls.push('ticks');return f.onTicks?f.onTicks():f.time;},
  play(){assert.fail('1580 is not the raw queue play substitute');},onOverflow(){assert.fail('no raw queue insertion');},random:{next(){assert.fail('admission consumes no RNG');}}});
 owner.setup(new TextEncoder().encode('Sounds root path=SOUNDS\nsound.wav\nvoice.v1\n\n'),'ROOT');
 return Object.assign(f,{owner,platform,request:header(),admit(request=f.request,context=shell){return owner.admit(request,context);}});
}
const names=calls=>calls.map(x=>Array.isArray(x)?x[0]:x);
const hit=f=>{const row=f.shared.cache[0];row.id=0;row.sample=sample();return row;};

test('table-null and shell enable gates run after the initial clock and before request reads',()=>{
 for(const reason of ['table','disabled','suppressed']){
  const f=fixture();if(reason==='table')f.owner.table=null;else f.shell[reason==='disabled'?'field214':'field216']=reason==='disabled'?0:1;
  const request=new Proxy({}, {get(){assert.fail('request must remain unread');}});
  assert.equal(f.admit(request),4);assert.deepEqual(f.calls,['ticks']);assert.equal(f.owner.secondaryId,-1);
 }
});

test('live mode gates preserve conditional call order and return native disabled status',()=>{
 for(const [field,mode,reads]of [['field432',0,1],['field2da',1,1],['field2d8',1,1]]){
  const f=fixture();f.shell[field]=field==='field2d8'?1:0;f.mode=mode;
  assert.equal(f.admit(),4);assert.equal(f.calls.filter(x=>x==='mode').length,reads);
  assert.equal(names(f.calls).includes('ready'),false);
 }
});

test('invalid indexed IDs fail before expiration or HMI operations and leave owner IDs unchanged',()=>{
 for(const id of [-1,2]){const f=fixture();f.request.id=id;f.owner.primaryId=6;f.owner.epoch=7;
  assert.equal(f.admit(),4);assert.equal(f.owner.primaryId,6);assert.equal(f.owner.epoch,7);assert.equal(names(f.calls).includes('ready'),false);
 }
});

test('voice classification uses the second-last path byte and expiration precedes its busy status',()=>{
 const f=fixture();f.request.id=1;f.owner.primaryId=8;f.owner.primaryDeadline=100;
 assert.equal(f.admit(),6);assert.equal(f.owner.primaryId,8);assert.equal(names(f.calls).includes('ready'),false);
 f.time=101;assert.equal(f.admit(),0);assert.equal(f.owner.primaryId,1);assert.equal(f.owner.secondaryId,-1);
});

test('HMI cache hit reuses the exact sample and writes source sample fields before start',()=>{
 const f=fixture(),row=hit(f),original=row.sample;
 f.platform.startSample=(r,s,driver)=>{
  assert.equal(r===row,true);assert.equal(s===original,true);assert.equal(driver,7);
  assert.deepEqual([s.field48,s.field30,s.field34,s.field40,s.field20],[32768,32767,0,1,0]);
  assert.equal(s.callback===f.platform.sampleCallback,true);assert.equal(f.owner.secondaryId,0);
  assert.equal(f.shared.field6a5c,1);assert.equal(row.field2,0);r.field0=17;
 };
 assert.equal(f.admit(),0);assert.equal(row.sample===original,true);assert.equal(row.fieldc,0);assert.equal(f.shared.field6a5e,1);
 assert.equal(row.field4,3200);assert.equal(f.owner.secondaryDeadline,1043);assert.equal(f.owner.primaryId,-1);
 for(const name of ['load','freeSample','sampleSize','open','allocate'])assert.equal(names(f.calls).includes(name),false,name);
});

test('new HMI sample uses first oldest idle row and publishes size and ID after successful loading',()=>{
 const f=fixture(),row=f.shared.cache[0];f.shared.cache[1].fieldc=5;
 assert.equal(f.admit(),0);assert.deepEqual(f.calls.find(x=>Array.isArray(x)&&x[0]==='load'),['load','ROOT\\SOUNDS\\sound.wav',1]);
 assert.equal(row.id,0);assert.equal(row.field12,64);assert.equal(row.field0,17);assert.equal(f.shared.field6a5c,1);
 assert.equal(f.shared.cache[1].sample,null);assert.equal(f.shared.cache.length,40);
});

test('HMI retirement uses initial captured ticks, strict unsigned deadlines and WORD active count',()=>{
 const f=fixture(),rows=f.shared.cache;
 Object.assign(rows[0],{field0:10,field2:0});Object.assign(rows[1],{field0:11,field2:1,field4:99});
 Object.assign(rows[2],{field0:12,field2:1,field4:100});Object.assign(rows[3],{field0:13,field2:1,field4:0xffffffff});
 f.shared.field6a5c=4;f.playing=7;
 assert.equal(f.admit(),5);assert.equal(rows[0].field2,1);assert.equal(rows[0].field4,2100);
 assert.equal(rows[1].field0,-1);assert.equal(rows[1].fieldc,0);assert.equal(f.shared.field6a5e,1);assert.equal(f.shared.field6a5c,3);
 assert.equal(rows[2].field0,12);assert.equal(rows[3].field0,13);assert.equal(names(f.calls).includes('load'),false);
});

test('HMI sample and active-count limits stop before cache selection with native status5',()=>{
 for(const [playing,active]of [[7,0],[0,26]]){const f=fixture();f.playing=playing;f.shared.field6a5c=active;
  assert.equal(f.admit(),5);assert.equal(names(f.calls).includes('load'),false);assert.equal(f.owner.secondaryId,-1);
 }
});

test('LRU comparison is unsigned, strict and leaves all-FFFFFFFF entries unselectable',()=>{
 const f=fixture();for(const row of f.shared.cache)row.fieldc=0xffffffff;
 assert.equal(f.admit(),5);assert.equal(names(f.calls).includes('load'),false);
 f.shared.cache[3].fieldc=0xfffffffe;f.shared.field6a5e=0xffffffff;
 assert.equal(f.admit(),0);assert.equal(f.shared.cache[3].fieldc,0xffffffff);assert.equal(f.shared.field6a5e,0);
});

test('load failure retains native free and clear prefix and returns its exact signed status',()=>{
 const f=fixture(),row=f.shared.cache[0],old=sample();row.sample=old;row.id=9;row.field18=65;row.filename='A';
 f.loadStatus=3;
 assert.equal(f.admit(),3);assert.equal(f.calls.find(x=>Array.isArray(x)&&x[0]==='freeSample')[1]===old,true);
 assert.equal(row.sample,null);assert.equal(row.id,-1);assert.equal(row.field18,0);assert.equal(row.fieldc,0);
 assert.equal(f.shared.field6a5c,0);assert.equal(names(f.calls).includes('start'),false);
});

test('a successful load with no sample returns4 before size or owner channel publication',()=>{
 const f=fixture();f.platform.loadSample=()=>0;
 assert.equal(f.admit(),4);assert.equal(f.owner.secondaryId,-1);assert.equal(names(f.calls).includes('sampleSize'),false);
});

test('loop clamp mutates caller header only after sample constants and before start',()=>{
 const f=fixture(),row=hit(f);f.request.loop=200;f.request.pan=123;f.request.pitch=456;f.request.volume=789;
 assert.equal(f.admit(),0);assert.equal(f.request.loop,100);assert.equal(row.sample.field34,100);
 assert.deepEqual([f.request.pan,f.request.pitch,f.request.volume],[123,456,789]);
 assert.equal(row.field4,113200);assert.equal(f.owner.secondaryDeadline,101043);
});

test('failed HMI start marks the selected row on both cache-hit and new-load paths',()=>{
 //Original1ded uses SI=40 after a new-load LRU scan. The selected-row fix
 //uses local_12, as the surrounding callback and sample operations already do.
 for(const cached of [false,true]){const f=fixture();if(cached)hit(f);f.startOK=false;
  assert.equal(f.admit(),5);assert.equal(f.shared.cache.length,40);assert.equal(f.shared.cache[0].field2,1);
  assert.equal(f.shared.cache[0].field0,-1);assert.equal(f.shared.field6a5c,1,'retain native preceding count increment');
  assert.equal(f.owner.secondaryId,0);assert.equal(f.owner.secondaryDeadline,0);
  assert.deepEqual(f.calls.filter(x=>Array.isArray(x)&&['increment','decrement'].includes(x[0])),[['increment',0],['decrement',0]]);
 }
});

test('failed new-load start marks a nonzero chosen cache row rather than row0 or resource ID',()=>{
 const f=fixture();f.startOK=false;
 Object.assign(f.shared.cache[0],{field0:5,field2:0});
 f.platform.getCallbackCount=()=>1;
 for(let i=1;i<40;i++)f.shared.cache[i].fieldc=10;
 f.shared.cache[3].fieldc=0;
 assert.equal(f.admit(),5);assert.equal(f.shared.cache[3].id,0);assert.equal(f.shared.cache[3].field2,1);
 assert.equal(f.shared.cache[0].field2,0);assert.equal(f.shared.cache.length,40);
 assert.deepEqual(f.calls.filter(x=>Array.isArray(x)&&['increment','decrement'].includes(x[0])),[['increment',3],['decrement',3]]);
});

test('expiry and two final clocks remain separate, with loop captured before each deadline clock',()=>{
 const f=fixture(),row=hit(f);f.owner.secondaryId=9;f.owner.secondaryDeadline=1;f.request.loop=1;
 let reads=0;f.onTicks=()=>{reads++;if(reads===3)f.request.loop=2;return reads*100;};
 assert.equal(f.admit(),0);assert.equal(reads,4);assert.equal(row.sample.field34,1);
 assert.equal(row.field4,4500,'first deadline captured loop1 before clock3 changed it');
 assert.equal(f.owner.secondaryDeadline,3343,'second deadline rereads loop2 before clock4');
});

test('filename mode validates byte0 alias and uses case-sensitive basename cache identity',()=>{
 const f=fixture(),row=f.shared.cache[2];Object.assign(row,{sample:sample(),filename:'B.WAV',field18:66});
 Object.assign(f.request,{filenameFlag:115,filename:'sub\\B.WAV',id:99});
 assert.equal(f.admit(),0);assert.equal(row.field0,17);assert.equal(f.owner.secondaryId,99);
 assert.equal(names(f.calls).includes('load'),false);
 const g=fixture();Object.assign(g.request,{filenameFlag:65,filename:'B.WAV'});
 assert.throws(()=>g.admit(),error=>error.name==='Error'&&/filename/i.test(error.message));
 assert.equal(names(g.calls).includes('ready'),false);
});

test('Wave admission frees and replaces only the current ring slot before playing and advancing',()=>{
 const f=fixture();f.shared.field6a74=0;const old=new Uint8Array([7]);f.shared.channels[0]=old;f.shared.channels[1]=new Uint8Array([8]);
 assert.equal(f.admit(),0);assert.equal(f.shared.field6a72,1);assert.notEqual(f.shared.channels[0],old);assert.deepEqual([...f.shared.channels[1]],[8]);
 const order=names(f.calls);assert.deepEqual(order.filter(x=>['handle','unlock','freeGlobal','allocate','lock','read','close','wave'].includes(x)),['handle','unlock','handle','freeGlobal','allocate','lock','read','close','wave','close']);
 assert.equal(f.calls.find(x=>Array.isArray(x)&&x[0]==='allocate')[1],2);
 assert.equal(f.calls.find(x=>Array.isArray(x)&&x[0]==='wave')[2],7);
 assert.equal(f.owner.secondaryId,0);assert.equal(f.owner.secondaryDeadline,850);
});

test('Wave open failure still publishes native owner ID and independently computes duration',()=>{
 const f=fixture();f.shared.field6a74=0;let opens=0;
 f.platform.openFile=(path,mode,size)=>{opens++;size.value=22000;return opens===1?-1:11;};
 assert.equal(f.admit(),0);assert.equal(opens,2);assert.equal(f.shared.field6a72,0);assert.equal(f.owner.secondaryId,0);assert.equal(f.owner.secondaryDeadline,850);
 assert.equal(names(f.calls).includes('wave'),false);
});

test('Wave duration preserves DWORD subtraction underflow and captured tick addition',()=>{
 const f=fixture();f.shared.field6a74=0;f.time=0xfffffff0;
 f.platform.openFile=(path,mode,size)=>{size.value=22;return 11;};
 assert.equal(f.admit(),0);assert.equal(f.owner.secondaryDeadline,0xfffffef7);
});

test('lazy HMI reopening uses live shell window, native attempt count and known retry error',()=>{
 const f=fixture();f.shell.field444=1;f.ready=0;f.shared.field6a74=0;
 f.platform.hmiInitialize=(...args)=>{assert.deepEqual(args,[1,-1,1234,0]);f.ready=1;return 0;};
 assert.equal(f.admit(),0);assert.equal(f.shared.field0d94,1);assert.equal(f.shared.field6a74,1);assert.equal(f.shared.field0d92,0);
 const g=fixture();g.shell.field444=1;g.ready=0;g.shared.field0d94=20;g.shared.field6a74=0;g.platform.hmiInitialize=()=>9;
 assert.equal(g.admit(),0);assert.equal(g.shared.field0d94,21);assert.equal(g.shared.field0d92,1);assert.equal(names(g.calls).includes('wave'),true);
});

test('synchronous service failure retains exact preceding cache and request publication',()=>{
 const f=fixture(),row=hit(f),failure=Error('start failed');f.platform.startSample=()=>{throw failure;};
 assert.throws(()=>f.admit(),error=>error===failure);
 assert.equal(f.owner.secondaryId,0);assert.equal(f.shared.field6a5c,1);assert.equal(row.field2,0);assert.equal(row.field4,0);
 const g=fixture();hit(g);g.platform.startSample=async()=>{};
 assert.throws(()=>g.admit(),error=>error.name==='Error'&&/synchronous/i.test(error.message));assert.equal(g.owner.secondaryDeadline,0);
});

test('disabled admission does not require hardware/services while enabled use rejects absent dependencies',()=>{
 const f=fixture();delete f.shared.field0d92;f.owner.table=null;
 assert.equal(f.admit(),4);
 const g=fixture();delete g.shared.field0d92;
 assert.throws(()=>g.admit(),error=>error.name==='Error'&&/hardware|0d92/i.test(error.message));
 const h=fixture();delete h.platform.startSample;hit(h);
 assert.throws(()=>h.admit(),error=>error.name==='Error'&&/startSample/i.test(error.message));assert.equal(h.owner.secondaryId,0);
});
