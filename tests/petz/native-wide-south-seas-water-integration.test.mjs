import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeDownloadAreaFootstep} from '../../web/petz/native-download-area-footstep.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {createNativeMemoryLoading} from '../../web/petz/native-memory-loading.js';
import {nativeSouthSeasPropTables} from '../../web/petz/native-south-seas-props.js';
import {NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

function waveBytes(){
 const frames=Array.from({length:31},(_,frame)=>{
  if(frame===0||frame===30)return{left:0,top:768,width:0,height:0,encoding:5};
  const stream=[];
  for(let y=0;y<144;y++){
   stream.push(0,0,0,0,0,0,0xe0);
   for(let x=0;x<32;x++)stream.push(60+frame,100,180);
   stream.push(32,0,0,0,0,0,0,0,0,0);
  }
  return{left:0,top:624,width:1024,height:144,encoding:3,stream:Uint8Array.from(stream)};
 });
 return authoredNativeFilmstripGroups([['PropA',frames]]);
}

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768,field368:14});
 const core={},rez={container:'Petz 5 Rez.dll'},beach={container:'Area/Beach.env',sha256:NATIVE_BEACH_MODULE_SHA256},resource={bytes:waveBytes()},leases=[],finds=[];
 const state={failure:null,enabled:true,randomDraws:0};
 shell.field518=core;shell.field51c=heap.registerStaticStorage(new Uint8Array(4));heap.writePointer(shell.field51c,0,rez);shell.field520=1;
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,nextRandom:()=>{state.randomDraws++;return 0;},
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:{},restoredRoomSet:{'South Seas Island':{},Beach:{}},
  readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;},getNativeBitmapDibPalette:()=>new Uint8Array(1024),getLastError:()=>0,
  restoredRoomModule(name){assert.equal(name,'Beach');return state.failure==='missing-owner'?null:state.failure==='wrong-owner'?core:beach;},
  findResource(owner,name,type){finds.push([owner,name,type]);return owner===beach&&name.toUpperCase()==='BEACHWAVES'&&type.toUpperCase()==='SPR'&&state.failure!=='missing'?resource:null;},
  loadResource(owner,row){assert.equal(owner,beach);assert.equal(row,resource);if(state.failure==='load')return null;const handle={frees:0,locks:0};leases.push(handle);return handle;},
  lockResource(handle){handle.locks++;return state.failure==='lock'?null:state.failure==='malformed'?Uint8Array.of(0):resource.bytes;},
  freeResource(handle){assert.equal(handle.frees++,0,'every acquired resource lease is released once');}};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 heap.bytes(source.field94).fill(97);
 const canvas={width:1024,height:768},notifications=[];
 const wide=createNativeWideRoom({world,heap,canvas,resizeWindow(){},notify:(...args)=>notifications.push(args),enabled:()=>state.enabled});
 Object.assign(world,wide.hostServices);
 function select(name='SouthSeas',container='South Seas',bitmapName='SOUTHSEAS'){
  const bitmap={};world.rememberRoomBitmap(bitmap,new TextEncoder().encode(`\\Art\\Sprites\\Area\\${name}\\${bitmapName}.bmp\0`),'Area/'+container+'.env');
  world.selectRoomBitmap(bitmap,source);
 }
 select();
 const art=new Uint8Array(1920*1080*4),dry=Uint8Array.of(90,100,110,255);
 const night=new Uint8Array(1024),rain=new Uint8Array(1024);
 for(let at=0;at<1024;at+=4){night.set([15,35,65,255],at);rain.set([45,65,75,255],at);}
 for(let at=0;at<art.length;at+=4)art.set(dry,at);
 for(let y=0;y<600;y++)for(let x=448;x<1472;x++)art[(y*1920+x)*4+3]=0;
 function pixel(x,y){
  const surface=world.wideRoomBackground(),at=(1079-y)*surface.field1c+x*3;
  return [...heap.bytes(surface.field94).subarray(at,at+3)];
 }
 function update(){const dirty=[];world.updateWideRoomAnimation(rect=>dirty.push(rect));return dirty;}
 function startWave(){
  shell.field368=0;world.updateWideSouthSeasWaveTiming(world.global66a820);
  shell.field368=120;world.updateWideSouthSeasWaveTiming(world.global66a820);
  shell.field368=134;update();
 }
 return{heap,world,shell,wide,canvas,notifications,art,night,rain,pixel,update,startWave,select,state,beach,leases,finds};
}

test('South Seas finds Beach waves in their area module outside the shell resource DLL list',()=>{
 const f=fixture(),owner={value:null},resource={value:null};
 createNativeMemoryLoading(f.world).findResource('\\Art\\Sprites\\Area\\Beach\\BeachWaves.spr',owner,resource,null);
 assert.equal(resource.value,null,'the native global lookup cannot search area modules');
 assert.equal(f.finds.some(([module])=>module===f.beach),false);
 f.finds.length=0;
 assert.equal(f.wide.install('p4-southseas',f.art),true);
 f.startWave();
 assert.deepEqual(f.finds,[[f.beach,'BEACHWAVES','SPR']]);
 assert.deepEqual(f.canvas,{width:1920,height:1080});
 assert.ok(f.world.wideSouthSeasWaveGeometry());
 assert.deepEqual(f.leases.map(({locks,frees})=>[locks,frees]),[[1,1]]);
 f.wide.dispose();assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('missing or unusable native Beach waves leave the installed background intact and release acquired resources',()=>{
 const f=fixture();f.select('Beach','Beach','BEACH');
 assert.equal(f.wide.install('p4-beach',f.art),true);
 const old=f.world.wideRoomBackground(),oldPixel=f.pixel(735,1000);
 f.select();
 for(const failure of ['missing','missing-owner','wrong-owner','wrong-hash','load','lock','malformed']){
  f.state.failure=failure;
  f.beach.sha256=failure==='wrong-hash'?'0'.repeat(64):NATIVE_BEACH_MODULE_SHA256;
  assert.equal(f.wide.install('p4-southseas',f.art),false,failure);
  assert.equal(f.world.wideRoomBackground(),old);
  assert.deepEqual(f.pixel(735,1000),oldPixel);
  assert.equal(f.world.wideSouthSeasWaveGeometry(),null);assert.equal(f.world.wideSouthSeasWaveModule(),null);
  assert.deepEqual(f.update(),[]);
 }
 assert.deepEqual(f.leases.map(({locks,frees})=>[locks,frees]),[[1,1],[1,1]]);
 assert.ok(f.finds.some(([owner,name,type])=>owner===f.beach&&name==='BEACHWAVES'&&type==='SPR'));
 f.wide.dispose();assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('wide South Seas paw prints and step sounds use the wave under the paw instead of the Classic waterline',()=>{
 const f=fixture(),{world,heap}=f,steps=createNativeDownloadAreaFootstep(world);
 const area=world.global66a820,raw=heap.registerStaticStorage(new Uint8Array(0xd00));
 heap.bindView(area,raw);
 const data=new DataView(raw.buffer,raw.byteOffset);
 for(const surface of [1,11,12])data.setInt32(0xc2c+surface*4,surface,true);
 let material,sound,print;
 world.invokeNativeDownloadAreaFootstepVirtual=(_area,_table,slot,_point,id)=>{
  if(slot===0xb4)return material;
  assert.equal(slot,0x12c);sound=id;
 };
 world.constructNativeFootprint4e8140=allocation=>allocation;
 world.allocateNativeFootprintId4ac930=()=>4001;
 world.initializeNativeFootprint4e8220=(_actor,_id,_point,name)=>{print=String.fromCharCode(name[0],name[1]);};
 world.addNativeFootprint4cdf00=(_manager,actor)=>world.freeNativePetConstruction(actor);
 function step(surface,x=735,y=1000){
  material=surface;sound=print=null;
  const draws=f.state.randomDraws;
  steps.play(area,{field0:x-448,field4:y},0,0,0);
  assert.equal(f.state.randomDraws,draws+1);
  return [print,sound];
 }
 area.field9b8=heap.registerStaticStorage(new Uint8Array(14));
 assert.deepEqual(step(12),['S1',110],'the wide shore starts dry while loading');
 const rain=heap.bytes(area.field9b8);
 rain[12]=1;world.updateRestoredWideRoomLighting(area);
 assert.equal(f.wide.install('p4-southseasr',f.art,undefined,f.rain),true);
 rain[12]=0;world.updateRestoredWideRoomLighting(area);
 assert.equal(world.holdWideRoomFrame(),true);
 assert.deepEqual(step(12),['S1',110],'dry sand while the rain clears');
 assert.equal(f.wide.install('p4-southseas',f.art),true);
 assert.deepEqual(step(12),['S1',110],'dry sand before the first wave');
 f.startWave();
 assert.deepEqual(step(11),['W1',120],'water over a sand cell');
 rain[12]=1;world.updateRestoredWideRoomLighting(area);
 assert.deepEqual(step(11),['W1',120],'water under the paw while rain lighting loads');
 assert.deepEqual(step(12,0),['S1',110],'dry beside the same wave while lighting loads');
 assert.equal(f.wide.install('p4-southseasr',f.art,undefined,f.rain),true);
 assert.deepEqual(step(12,735,650),['S1',110],'above the crest');
 assert.deepEqual(step(12,0),['S1',110],'beside the active wash');
 assert.deepEqual(step(1),['D1',10],'other materials are unchanged');
 f.shell.field368=151;f.update();
 assert.deepEqual(step(12),['S1',110],'sand after retreat');
 f.shell.field368=340;world.updateWideSouthSeasWaveTiming(area);
 f.shell.field368=354;f.update();
 assert.deepEqual(step(11),['W1',120]);
 world.nativeSceneOptions={wavesDisabled:()=>true};
 world.updateWideSouthSeasWaveTiming(area);f.update();
 assert.deepEqual(step(12),['S1',110],'disabled waves leave dry sand');
 f.wide.end();
 assert.deepEqual(step(12),['W1',120],'Classic keeps the authored surface');
 f.wide.dispose();assert.equal(heap.stackDiagnostics().frames,0);
});

test('native South Seas waves prime backgrounds, replace lighting and restore dry shore between cycles',()=>{
 const f=fixture(),wash={field0:-448,field4:560,field8:1472,fieldc:1080};
 assert.equal(f.notifications.at(-1)[0],'p4-southseas');
 assert.equal(f.wide.install('p4-southseas',f.art),true);
 assert.deepEqual(f.canvas,{width:1920,height:1080});
 assert.deepEqual(f.pixel(700,550),[97,97,97],'the protected native center stays in the dry portion');
 assert.deepEqual(f.pixel(735,1000),[110,100,90],'installation waits for the first scheduled wave');
 f.startWave();
 const day=f.pixel(735,1000);
 assert.notDeepEqual(day,[110,100,90],'direct photo background reads see the active wave before publication');
 assert.equal(f.world.wideSouthSeasWaveModule(),f.beach);assert.ok(f.world.wideSouthSeasWaveGeometry());
 assert.equal(f.world.global668e30.flag10,1);
 assert.deepEqual(f.update(),[],'installation has already painted the current tick');
 f.shell.field368=135;assert.deepEqual(f.update(),[wash],'adjacent authored frames interpolate at the original update rate');
 f.shell.field368=136;assert.deepEqual(f.update(),[wash]);
 assert.deepEqual(f.update(),[],'a second presentation of the same tick adds no damage');
 const heldWave=f.pixel(735,1000);
 f.shell.field4fc=3;f.world.updateRestoredWideRoomLighting(f.world.global66a820);
 assert.equal(f.notifications.at(-1)[0],'p4-southseasn');assert.equal(f.world.holdWideRoomFrame(),true);
 f.shell.field368=151;assert.deepEqual(f.update(),[]);
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null);assert.equal(f.world.wideSouthSeasWaveModule(),null);
 assert.deepEqual(f.pixel(735,1000),heldWave,'pending lighting leaves the installed wave frozen');
 f.shell.field368=134;
 f.world.global668e30.flag10=0;
 assert.equal(f.wide.install('p4-southseasn',f.art,undefined,f.night),true);
 assert.equal(f.world.holdWideRoomFrame(),false);assert.equal(f.world.global668e30.flag10,1);
 const paw={field0:735-448,field4:1000};
 assert.equal(f.world.wideSouthSeasWaterAt(f.world.global66a820,paw),true);
 assert.equal(f.world.wideSouthSeasWaterAt({},paw),undefined);
 const night=f.pixel(735,1000);
 assert.notDeepEqual(night,day,'night relighting is composed before installation returns');
 assert.deepEqual(f.update(),[]);
 f.shell.field4fc=0;f.world.global66a820.field9b8=f.heap.registerStaticStorage(new Uint8Array(14));
 f.heap.bytes(f.world.global66a820.field9b8)[12]=1;f.world.updateRestoredWideRoomLighting(f.world.global66a820);
 assert.equal(f.notifications.at(-1)[0],'p4-southseasr');assert.deepEqual(f.update(),[]);
 f.world.global668e30.flag10=0;
 assert.equal(f.wide.install('p4-southseasr',f.art,undefined,f.rain),true);
 assert.equal(f.world.wideSouthSeasWaterAt(f.world.global66a820,paw),true);
 const rain=f.pixel(735,1000);assert.notDeepEqual(rain,night,'rain replaces the previous lighting at the same tick');
 assert.equal(f.world.global668e30.flag10,1);assert.deepEqual(f.update(),[]);
 assert.deepEqual(f.leases.map(({locks,frees})=>[locks,frees]),[[1,1]],'lighting reuses the acquired native source without a live resource lease');
 f.shell.field368=151;assert.deepEqual(f.update(),[wash]);assert.deepEqual(f.update(),[]);
 assert.deepEqual(f.pixel(735,1000),[110,100,90],'the complete wave exit restores dry shore');
 assert.deepEqual(f.pixel(700,650),[110,100,90],'the authored dry underlay replaces the native image');
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null);
 f.shell.field368=340;f.world.updateWideSouthSeasWaveTiming(f.world.global66a820);
 f.shell.field368=354;assert.deepEqual(f.update(),[wash]);
 assert.deepEqual(f.pixel(735,1000),rain,'the next native cycle reaches the shore again');
 const area=f.world.global66a820;f.world.global66a820={};
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null);assert.equal(f.world.wideSouthSeasWaveModule(),null);assert.deepEqual(f.update(),[]);
 f.world.global66a820=area;f.state.enabled=false;
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null);assert.equal(f.world.wideSouthSeasWaveModule(),null);assert.deepEqual(f.update(),[]);
 f.state.enabled=true;
 f.world.leaveWideRoom();assert.equal(f.world.holdWideRoomFrame(),true);
 f.shell.field368=371;assert.deepEqual(f.update(),[],'a room transition does not advance the old foreground');
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null);assert.equal(f.world.wideSouthSeasWaveModule(),null);
 assert.deepEqual(f.pixel(735,1000),rain);
 f.wide.end();assert.equal(f.world.wideRoomBackground(),null);assert.equal(f.world.wideRoomActive(),false);
 assert.deepEqual(f.canvas,{width:1024,height:768});assert.deepEqual(f.update(),[]);
 assert.equal(f.world.holdWideRoomFrame(),false);
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null);assert.equal(f.world.wideSouthSeasWaveModule(),null);
 assert.deepEqual(f.leases.map(({locks,frees})=>[locks,frees]),[[1,1]],'teardown does not release a resource twice');
 f.wide.dispose();assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('South Seas dry pauses survive relighting and only simulation updates schedule the next wave',()=>{
 const f=fixture();
 assert.equal(f.wide.install('p4-southseas',f.art),true);f.startWave();
 assert.equal(f.state.randomDraws,3);
 f.shell.field368=151;f.update();
 for(let tick=152;tick<340;tick++){
  f.shell.field368=tick;f.world.updateWideSouthSeasWaveTiming(f.world.global66a820);
  assert.equal(f.world.wideSouthSeasWaveGeometry(),null);
  assert.deepEqual(f.update(),[],'the entire pause stays dry without repainting');
  if(tick===200){
   f.shell.field4fc=3;f.world.updateRestoredWideRoomLighting(f.world.global66a820);
   assert.equal(f.wide.install('p4-southseasn',f.art,undefined,f.night),true);
  }
 }
 assert.equal(f.state.randomDraws,3,'lighting and dry ticks do not redraw the delay');
 assert.deepEqual(f.pixel(735,1000),[110,100,90]);
 f.shell.field368=340;
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null);
 assert.deepEqual(f.update(),[],'rendering at the deadline cannot start a wave');
 assert.equal(f.state.randomDraws,3);
 f.world.updateWideSouthSeasWaveTiming(f.world.global66a820);
 f.world.updateWideSouthSeasWaveTiming(f.world.global66a820);
 assert.equal(f.state.randomDraws,5,'only the first simulation update draws the next delay');
 f.shell.field368=341;assert.ok(f.world.wideSouthSeasWaveGeometry());f.update();
 assert.notDeepEqual(f.pixel(735,1000),[110,100,90]);
 f.world.leaveWideRoom();f.select();
 assert.equal(f.wide.install('p4-southseas',f.art),true);
 assert.equal(f.world.wideSouthSeasWaveGeometry(),null,'returning starts with dry sand and a new countdown');
 f.shell.field368=400;f.world.updateWideSouthSeasWaveTiming(f.world.global66a820);
 assert.equal(f.state.randomDraws,6);
 f.state.enabled=false;f.shell.field368=600;
 f.world.updateWideSouthSeasWaveTiming(f.world.global66a820);
 assert.equal(f.state.randomDraws,6,'Classic mode cannot schedule a widescreen wave');
 f.wide.dispose();assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('South Seas ship colours follow the installed backdrop while preserving native masks and daytime art',()=>{
 const f=fixture(),field18=new Uint8Array(24),descriptor=new DataView(field18.buffer);
 descriptor.setInt16(0,209,true);descriptor.setInt16(2,20,true);
 descriptor.setUint16(8,1,true);descriptor.setUint16(10,3,true);descriptor.setUint32(20,1,true);
 const field8=Uint8Array.of(8,0,0,0,129,2,7,8),source=field8.slice(),bounds=field18.slice();
 const film={fieldc:1,field112:50,field148:{field84:[{field14:50,field1c:1,field18,field8}],field88:1}};
 const table=nativeSouthSeasPropTables({container:'Area/South Seas.env',sha256:NATIVE_SOUTH_SEAS_MODULE_SHA256}).ship;
 const actor={execution:{field0:table}},shade=()=>f.world.shadeWideRoomFixture(actor,film,50);
 assert.equal(f.wide.install('p4-southseas',f.art),true);assert.equal(shade(),film);
 f.shell.field4fc=3;f.world.updateRestoredWideRoomLighting(f.world.global66a820);
 assert.equal(f.wide.install('p4-southseasn',f.art),false,'night installation requires the matching palette');
 assert.equal(shade(),film,'pending lighting retains the installed daytime colours');
 for(const [key,palette,color]of[['p4-southseasn',f.night,[65,35,15]],['p4-southseasr',f.rain,[75,65,45]]]){
  if(key.endsWith('r')){
   f.shell.field4fc=0;f.world.global66a820.field9b8=f.heap.registerStaticStorage(new Uint8Array(14));
   f.heap.bytes(f.world.global66a820.field9b8)[12]=1;f.world.updateRestoredWideRoomLighting(f.world.global66a820);
  }
  assert.equal(f.wide.install(key,f.art,undefined,palette),true);
  const shaded=shade(),frame=shaded.field148.field84[0];
  assert.deepEqual(frame.field8,Uint8Array.of(12,0,0,0,129,2,...color,...color));
  assert.deepEqual(frame.field18.subarray(0,12),bounds.subarray(0,12));
  assert.equal(shade(),shaded,'repeated draws reuse the current shaded frame');
  assert.equal(f.world.shadeWideRoomFixture({execution:{field0:{}}},film,50),film,'unrelated sprites are unchanged');
 }
 assert.deepEqual(field8,source);assert.deepEqual(field18,bounds);assert.equal(film.field112,50);
 f.wide.end();assert.equal(shade(),film,'normal restored mode keeps its actual daytime backdrop and ship');
 f.world.restoredRoomSet={};f.select();
 assert.equal(f.notifications.at(-1)[0],'southseas','stock rooms announce their own widescreen backdrop');
 assert.equal(f.world.wideRoomActive(),false);assert.deepEqual(f.canvas,{width:1024,height:768});
 assert.equal(shade(),film,'the Petz 5 room keeps its original ship colours');
 f.wide.dispose();assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('wave presentation receives private consecutive background endpoints without advancing contact time',()=>{
 const f=fixture(),destination={},packets=[];
 f.world.nativeFrameMotion={background:(...args)=>packets.push(args)};
 assert.equal(f.wide.install('p4-southseas',f.art),true);
 f.startWave();
 const old=f.pixel(735,1000),at=((1000-560)*1920+735)*3;
 f.world.updateWideRoomAnimation(()=>{},destination);
 assert.equal(packets.length,0,'a newly installed backdrop primes presentation without blending across the replacement');
 f.shell.field368=135;
 f.world.updateWideRoomAnimation(()=>{},destination);
 assert.equal(packets.length,1);
 const [surface,rect,previous,current]=packets[0];
 assert.equal(surface,destination);
 assert.deepEqual(rect,{field0:-448,field4:560,field8:1472,fieldc:1080});
 assert.equal(previous.length,1920*520*3);assert.equal(current.length,previous.length);
 assert.deepEqual([...previous.subarray(at,at+3)],old);
 assert.deepEqual([...current.subarray(at,at+3)],f.pixel(735,1000));
 assert.equal(f.shell.field368,135,'sampling adds no simulation updates');
 const saved=current.slice(at,at+3);
 f.shell.field368=136;f.world.updateWideRoomAnimation(()=>{},destination);
 assert.equal(packets.length,2);assert.deepEqual(current.subarray(at,at+3),saved,'later paints cannot mutate a published endpoint');
 previous.fill(0);assert.notDeepEqual(f.pixel(735,1000),[0,0,0],'presentation copies never alias the native surface');
 f.world.updateWideRoomAnimation(()=>{},destination);assert.equal(packets.length,2,'duplicate publication has no new animation');
 f.shell.field368=140;f.world.updateWideRoomAnimation(()=>{},destination);assert.equal(packets.length,2,'skipped ticks do not interpolate across a discontinuity');
 f.shell.field368=141;f.world.updateWideRoomAnimation(()=>{},null);assert.equal(packets.length,2,'a fade or unavailable final surface uses the native endpoint');
 f.shell.field368=142;f.world.updateWideRoomAnimation(()=>{},destination);assert.equal(packets.length,2,'the first unshaded frame cannot interpolate from a faded endpoint');
 f.shell.field368=143;f.world.updateWideRoomAnimation(()=>{},destination);assert.equal(packets.length,3,'normal presentation resumes after two eligible endpoints');
 f.world.nativeFrameMotion.background=null;
 f.shell.field368=144;f.world.updateWideRoomAnimation(()=>{},destination);assert.equal(packets.length,3,'20 FPS needs no presentation copies');
 f.wide.dispose();assert.equal(f.heap.stackDiagnostics().frames,0);
});
